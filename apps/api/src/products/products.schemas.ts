import { PRODUCT_BULK_PRICE_MODES, PRODUCT_BULK_PROMOTION_MODES, PRODUCT_BULK_STOCK_MODES, PRODUCT_MAX_PRICE_CENTS, PRODUCT_NAME_MAX_LENGTH, PRODUCT_SKU_MAX_LENGTH, PRODUCT_SORT_COLUMNS, PRODUCT_SORT_DIRECTIONS, PRODUCT_STATUSES, PRODUCT_STOCK_STATUSES } from '@sagrada-familia/contracts';
import { z } from 'zod';

export const positiveIntIdSchema = z.coerce.number().int().positive();

function parseQueryList( value: unknown ): string[] | undefined {
  if ( value === undefined || value === null || value === '' ) {
    return undefined;
  }

  const rawItems = Array.isArray( value ) ? value : [ value ];
  const tokens = rawItems
    .flatMap( ( item ) => ( typeof item === 'string' ? item.split( ',' ) : [ String( item ) ] ) )
    .map( ( item ) => item.trim() )
    .filter( ( item ) => item.length > 0 );

  return tokens.length > 0 ? tokens : undefined;
}

const queryIntArraySchema = z.preprocess(
  parseQueryList,
  z.array( z.coerce.number().int().positive() ).optional()
);

const queryStockStatusesSchema = z.preprocess(
  parseQueryList,
  z.array( z.enum( PRODUCT_STOCK_STATUSES ) ).optional()
);

export const productListQuerySchema = z.object( {
  search: z.string().trim().max( 160 ).optional(),
  status: z.enum( PRODUCT_STATUSES ).optional(),
  categoryIds: queryIntArraySchema,
  subCategoryIds: queryIntArraySchema,
  stockStatuses: queryStockStatusesSchema,
  onlyOnSale: z.stringbool().optional(),
  sortBy: z.enum( PRODUCT_SORT_COLUMNS ).default( 'updatedAt' ),
  sortDirection: z.enum( PRODUCT_SORT_DIRECTIONS ).default( 'desc' ),
  page: z.coerce.number().int().min( 1 ).default( 1 ),
  pageSize: z.coerce.number().int().min( 1 ).max( 100 ).default( 10 )
} );

export type ProductListQueryInput = z.infer<typeof productListQuerySchema>;

export const quickUpdateProductSchema = z
  .object( {
    name: z.string().trim().min( 1 ).max( PRODUCT_NAME_MAX_LENGTH ),
    sku: z
      .string()
      .trim()
      .max( PRODUCT_SKU_MAX_LENGTH )
      .nullish()
      .transform( ( value ) => ( value && value.length > 0 ? value : null ) ),
    categoryId: z.number().int().positive(),
    subCategoryId: z.number().int().positive().nullable(),
    priceCents: z.number().int().min( 1 ).max( PRODUCT_MAX_PRICE_CENTS ).optional(),
    compareAtPriceCents: z.number().int().min( 1 ).max( PRODUCT_MAX_PRICE_CENTS ).nullable().optional(),
    stock: z.number().int().min( 0 ).nullable().optional(),
    status: z.enum( PRODUCT_STATUSES )
  } )
  .refine(
    ( value ) => {
      if ( value.priceCents !== undefined && value.compareAtPriceCents !== undefined && value.compareAtPriceCents !== null ) {
        return value.compareAtPriceCents > value.priceCents;
      }
      return true;
    },
    {
      message: 'Compare-at price must be greater than selling price',
      path: [ 'compareAtPriceCents' ]
    }
  );

export const updateProductStatusSchema = z.object( {
  status: z.enum( PRODUCT_STATUSES )
} );

const positiveIntArraySchema = z.array( z.number().int().positive() );

export const productFilterSchema = z.strictObject( {
  search: z.string().trim().max( 160 ).optional(),
  status: z.enum( PRODUCT_STATUSES ).optional(),
  categoryIds: positiveIntArraySchema.optional(),
  subCategoryIds: positiveIntArraySchema.optional(),
  stockStatuses: z.array( z.enum( PRODUCT_STOCK_STATUSES ) ).optional(),
  onlyOnSale: z.boolean().optional()
} );

export const productBulkSelectionSchema = z.discriminatedUnion( 'mode', [
  z.object( {
    mode: z.literal( 'ids' ),
    ids: positiveIntArraySchema.min( 1 )
  } ),
  z.object( {
    mode: z.literal( 'filtered' ),
    filters: productFilterSchema,
    excludedIds: positiveIntArraySchema.optional()
  } )
] );

export const bulkUpdateProductStatusSchema = z.object( {
  selection: productBulkSelectionSchema,
  status: z.enum( PRODUCT_STATUSES )
} );

export const bulkUpdateProductPriceSchema = z
  .object( {
    selection: productBulkSelectionSchema,
    mode: z.enum( PRODUCT_BULK_PRICE_MODES ),
    value: z.number().finite().positive()
  } )
  .refine(
    ( data ) => {
      if ( data.mode === 'decrease-percent' ) {
        return data.value < 100;
      }
      if ( data.mode === 'increase-percent' ) {
        return data.value <= 10_000;
      }
      if ( data.mode === 'set' || data.mode === 'increase-fixed' || data.mode === 'decrease-fixed' ) {
        return Number.isInteger( data.value ) && data.value <= PRODUCT_MAX_PRICE_CENTS;
      }
      return true;
    },
    {
      message: 'Invalid price adjustment value for the selected mode',
      path: [ 'value' ]
    }
  );

export const bulkUpdateProductPromotionSchema = z
  .object( {
    selection: productBulkSelectionSchema,
    mode: z.enum( PRODUCT_BULK_PROMOTION_MODES ),
    discountPercent: z.number().int().min( 1 ).max( 90 ).optional()
  } )
  .refine(
    ( data ) => data.mode === 'remove' || data.discountPercent !== undefined,
    {
      message: 'Discount percentage is required when applying promotion',
      path: [ 'discountPercent' ]
    }
  );

export const bulkUpdateProductStockSchema = z
  .object( {
    selection: productBulkSelectionSchema,
    mode: z.enum( PRODUCT_BULK_STOCK_MODES ),
    value: z.number().int().min( 0 ).optional()
  } )
  .refine(
    ( data ) => data.mode === 'out-of-stock' || data.mode === 'untracked' || data.value !== undefined,
    {
      message: 'Stock value is required for this adjustment mode',
      path: [ 'value' ]
    }
  );

export const bulkUpdateProductCategorySchema = z.object( {
  selection: productBulkSelectionSchema,
  categoryId: z.number().int().positive(),
  subCategoryId: z.number().int().positive().nullable()
} );

export const bulkDeleteProductsSchema = z.object( {
  selection: productBulkSelectionSchema
} );
