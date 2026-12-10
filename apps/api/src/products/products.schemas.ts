import { normalizeBasicSearchText, PRODUCT_BULK_PRICE_MODES, PRODUCT_BULK_PROMOTION_MODES, PRODUCT_BULK_STOCK_MODES, PRODUCT_LONG_DESCRIPTION_MAX_LENGTH, PRODUCT_MAX_PRICE_CENTS, PRODUCT_NAME_MAX_LENGTH, PRODUCT_SEO_DESCRIPTION_MAX_LENGTH, PRODUCT_SEO_TITLE_MAX_LENGTH, PRODUCT_SHORT_DESCRIPTION_MAX_LENGTH, PRODUCT_SLUG_MAX_LENGTH, PRODUCT_SLUG_REGEX, PRODUCT_SORT_COLUMNS, PRODUCT_SORT_DIRECTIONS, PRODUCT_STATUSES, PRODUCT_STOCK_STATUSES, PRODUCT_VARIANT_NAME_MAX_LENGTH } from '@sagrada-familia/contracts';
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

export const checkAvailabilityQuerySchema = z.object( {
  slug: z.string().trim().toLowerCase().max( PRODUCT_SLUG_MAX_LENGTH ).optional(),
  excludeProductId: positiveIntIdSchema.optional()
} );

export type CheckAvailabilityQueryInput = z.infer<typeof checkAvailabilityQuerySchema>;

const createOptionalNullableTextSchema = ( maxLength: number ) => (
  z
    .string()
    .trim()
    .max( maxLength )
    .nullish()
    .transform( ( value ) => ( value && value.length > 0 ? value : null ) )
);

const productCategoryInputSchema = z.object( {
  categoryId: z.number().int().positive(),
  isPrimary: z.boolean(),
  subCategoryIds: positiveIntArraySchema.transform( ( ids ) => Array.from( new Set( ids ) ) ),
  primarySubCategoryId: z.number().int().positive().nullable()
} );

const productAttributeValueInputSchema = z.object( {
  attributeId: z.number().int().positive(),
  textValue: z.string().nullable().optional(),
  textValues: z.array( z.string() ).optional(),
  numericValue: z.number().finite().nullable().optional(),
  booleanValue: z.boolean().nullable().optional()
} );

const productVariantInputSchema = z.object( {
  id: z.number().int().positive().optional(),
  name: z
    .string()
    .trim()
    .max( PRODUCT_VARIANT_NAME_MAX_LENGTH )
    .nullable()
    .transform( ( value ) => ( value && value.length > 0 ? value : null ) ),
  priceCents: z.number().int().min( 0 ).max( PRODUCT_MAX_PRICE_CENTS ),
  compareAtPriceCents: z.number().int().min( 1 ).max( PRODUCT_MAX_PRICE_CENTS ).nullable(),
  stock: z.number().int().min( 0 ).nullable(),
  isActive: z.boolean(),
  attributeId: z.number().int().positive(),
  optionValue: z.string().trim().min( 1, 'Variant option value is required' )
} );

export const saveProductSchema = z
  .object( {
    name: z.string().trim().min( 1, 'Product name is required' ).max( PRODUCT_NAME_MAX_LENGTH ),
    slug: z
      .string()
      .trim()
      .toLowerCase()
      .nullish()
      .transform( ( value ) => ( value && value.length > 0 ? value : null ) ),
    status: z.enum( PRODUCT_STATUSES ),
    shortDescription: z.string().trim().max( PRODUCT_SHORT_DESCRIPTION_MAX_LENGTH ).default( '' ),
    longDescriptionHtml: z.string().max( PRODUCT_LONG_DESCRIPTION_MAX_LENGTH ).default( '' ),
    seoTitle: createOptionalNullableTextSchema( PRODUCT_SEO_TITLE_MAX_LENGTH ),
    seoDescription: createOptionalNullableTextSchema( PRODUCT_SEO_DESCRIPTION_MAX_LENGTH ),
    priceCents: z.number().int().min( 0 ).max( PRODUCT_MAX_PRICE_CENTS ),
    compareAtPriceCents: z.number().int().min( 1 ).max( PRODUCT_MAX_PRICE_CENTS ).nullable(),
    stock: z.number().int().min( 0 ).nullable(),
    hasVariants: z.boolean(),
    categories: z.array( productCategoryInputSchema ),
    tagIds: positiveIntArraySchema.transform( ( ids ) => Array.from( new Set( ids ) ) ),
    attributeValues: z.array( productAttributeValueInputSchema ),
    variants: z.array( productVariantInputSchema )
  } )
  .transform( ( data ) => ( {
    ...data,
    variants: data.hasVariants ? data.variants : []
  } ) )
  .superRefine( ( data, ctx ) => {
    if ( data.slug !== null ) {
      if ( data.slug.length > PRODUCT_SLUG_MAX_LENGTH ) {
        ctx.addIssue( { code: 'custom', path: [ 'slug' ], message: `Slug must be at most ${ PRODUCT_SLUG_MAX_LENGTH } characters` } );
      } else if ( !PRODUCT_SLUG_REGEX.test( data.slug ) ) {
        ctx.addIssue( { code: 'custom', path: [ 'slug' ], message: 'Slug must contain only lowercase letters, numbers, and hyphens' } );
      }
    } else if ( data.status === 'active' ) {
      ctx.addIssue( { code: 'custom', path: [ 'slug' ], message: 'Slug is required to publish a product' } );
    }

    const seenCategoryIds = new Set<number>();
    let primaryCount = 0;

    for ( const [ index, cat ] of data.categories.entries() ) {
      if ( seenCategoryIds.has( cat.categoryId ) ) {
        ctx.addIssue( { code: 'custom', path: [ 'categories', index, 'categoryId' ], message: 'Duplicate category assignment' } );
      }
      seenCategoryIds.add( cat.categoryId );

      if ( cat.isPrimary ) {
        primaryCount += 1;
        if ( cat.subCategoryIds.length > 0 ) {
          if ( cat.primarySubCategoryId === null || !cat.subCategoryIds.includes( cat.primarySubCategoryId ) ) {
            ctx.addIssue( { code: 'custom', path: [ 'categories', index, 'primarySubCategoryId' ], message: 'Primary subcategory must be one of the selected subcategories' } );
          }
        } else if ( cat.primarySubCategoryId !== null ) {
          ctx.addIssue( { code: 'custom', path: [ 'categories', index, 'primarySubCategoryId' ], message: 'Primary subcategory cannot be set when no subcategories are selected' } );
        }
      } else if ( cat.primarySubCategoryId !== null ) {
        ctx.addIssue( { code: 'custom', path: [ 'categories', index, 'primarySubCategoryId' ], message: 'Only the primary category may define a primary subcategory' } );
      }
    }

    if ( data.categories.length > 0 && primaryCount !== 1 ) {
      ctx.addIssue( { code: 'custom', path: [ 'categories' ], message: 'Exactly one category must be marked as primary' } );
    }

    if ( data.status === 'active' && data.categories.length === 0 ) {
      ctx.addIssue( { code: 'custom', path: [ 'categories' ], message: 'At least one primary category is required to publish' } );
    }

    const seenAttrIds = new Set<number>();
    for ( const [ index, attr ] of data.attributeValues.entries() ) {
      if ( seenAttrIds.has( attr.attributeId ) ) {
        ctx.addIssue( { code: 'custom', path: [ 'attributeValues', index, 'attributeId' ], message: 'Duplicate attribute assignment' } );
      }
      seenAttrIds.add( attr.attributeId );
    }

    if ( !data.hasVariants ) {
      if ( data.status === 'active' && data.priceCents < 1 ) {
        ctx.addIssue( { code: 'custom', path: [ 'priceCents' ], message: 'Selling price must be greater than zero' } );
      }

      if ( data.priceCents > 0 && data.compareAtPriceCents !== null && data.compareAtPriceCents <= data.priceCents ) {
        ctx.addIssue( { code: 'custom', path: [ 'compareAtPriceCents' ], message: 'Compare-at price must be greater than selling price' } );
      }
      return;
    }

    const variantAttrIds = new Set( data.variants.map( ( v ) => v.attributeId ) );
    if ( variantAttrIds.size > 1 ) {
      ctx.addIssue( { code: 'custom', path: [ 'variants' ], message: 'Only a single variation attribute is supported per product' } );
    }

    const seenOptionValues = new Set<string>();
    const seenVariantIds = new Set<number>();

    for ( const [ index, variant ] of data.variants.entries() ) {
      if ( variant.id !== undefined ) {
        if ( seenVariantIds.has( variant.id ) ) {
          ctx.addIssue( { code: 'custom', path: [ 'variants', index, 'id' ], message: `Duplicate variant id: ${ variant.id }` } );
        }
        seenVariantIds.add( variant.id );
      }

      const normalizedOption = normalizeBasicSearchText( variant.optionValue );
      if ( seenOptionValues.has( normalizedOption ) ) {
        ctx.addIssue( { code: 'custom', path: [ 'variants', index, 'optionValue' ], message: `Duplicate variation option: ${ variant.optionValue }` } );
      }
      seenOptionValues.add( normalizedOption );

      if ( variant.priceCents > 0 && variant.compareAtPriceCents !== null && variant.compareAtPriceCents <= variant.priceCents ) {
        ctx.addIssue( { code: 'custom', path: [ 'variants', index, 'compareAtPriceCents' ], message: 'Compare-at price must be greater than selling price' } );
      }
    }

    if ( data.status === 'active' ) {
      const activeVariants = data.variants.filter( ( v ) => v.isActive );
      if ( activeVariants.length === 0 ) {
        ctx.addIssue( { code: 'custom', path: [ 'variants' ], message: 'At least one active variant is required to publish' } );
      } else {
        for ( const [ index, variant ] of data.variants.entries() ) {
          if ( variant.isActive && variant.priceCents < 1 ) {
            ctx.addIssue( { code: 'custom', path: [ 'variants', index, 'priceCents' ], message: 'Active variants must have a price greater than zero' } );
          }
        }
      }
    }
  } );
