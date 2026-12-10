// Validation and domain constants shared by the API (Zod schemas) and admin UI.
export const PRODUCT_STATUSES = [ 'active', 'draft', 'archived' ] as const;
export type ProductStatus = ( typeof PRODUCT_STATUSES )[ number ];

export const PRODUCT_STOCK_STATUSES = [ 'in_stock', 'low_stock', 'out_of_stock', 'untracked' ] as const;
export type ProductStockStatus = ( typeof PRODUCT_STOCK_STATUSES )[ number ];

export const PRODUCT_SORT_COLUMNS = [ 'name', 'price', 'promotion', 'stock', 'status', 'createdAt', 'updatedAt' ] as const;
export type ProductSortColumn = ( typeof PRODUCT_SORT_COLUMNS )[ number ];

export const PRODUCT_SORT_DIRECTIONS = [ 'asc', 'desc' ] as const;
export type ProductSortDirection = ( typeof PRODUCT_SORT_DIRECTIONS )[ number ];

export const PRODUCT_BULK_PRICE_MODES = [ 'set', 'increase-percent', 'decrease-percent', 'increase-fixed', 'decrease-fixed' ] as const;
export type ProductBulkPriceMode = ( typeof PRODUCT_BULK_PRICE_MODES )[ number ];

export const PRODUCT_BULK_PROMOTION_MODES = [ 'apply-percent', 'remove' ] as const;
export type ProductBulkPromotionMode = ( typeof PRODUCT_BULK_PROMOTION_MODES )[ number ];

export const PRODUCT_BULK_STOCK_MODES = [ 'set', 'add', 'subtract', 'out-of-stock', 'untracked' ] as const;
export type ProductBulkStockMode = ( typeof PRODUCT_BULK_STOCK_MODES )[ number ];

export const PRODUCT_LOW_STOCK_THRESHOLD = 5;
export const PRODUCT_PIX_DISCOUNT_RATE = 0.05;
export const PRODUCT_MAX_PRICE_CENTS = 2_147_483_647;
export const PRODUCT_NAME_MAX_LENGTH = 120;
export const PRODUCT_SKU_MAX_LENGTH = 64;

// List Response DTOs
export interface ProductListSubCategorySummaryDto {
  id: number;
  name: string;
  slug: string;
  isPrimary: boolean;
}

export interface ProductListCategorySummaryDto {
  categoryId: number;
  categoryName: string;
  categorySlug: string;
  isPrimary: boolean;
  subCategories: ProductListSubCategorySummaryDto[];
}

export interface ProductListVariantSummaryDto {
  id: number;
  sku: string;
  name: string | null;
  optionSummary: string;
  priceCents: number;
  compareAtPriceCents: number | null;
  stock: number | null;
  isActive: boolean;
}

export interface ProductListItemDto {
  id: number;
  name: string;
  slug: string;
  status: ProductStatus;
  sku: string | null;
  priceCents: number;
  compareAtPriceCents: number | null;
  minPriceCents: number;
  maxPriceCents: number;
  hasPriceRange: boolean;
  discountPercent: number | null;
  stock: number | null;
  hasVariants: boolean;
  variantCount: number;
  coverImageUrl: string | null;
  categories: ProductListCategorySummaryDto[];
  variants: ProductListVariantSummaryDto[];
  createdAt: string;
  updatedAt: string;
}

export interface ProductListStatusCountsDto {
  all: number;
  active: number;
  draft: number;
  archived: number;
}

export interface ProductListKpiDto {
  total: number;
  activeCount: number;
  onSale: number;
  averageDiscount: number;
  lowStock: number;
  outOfStock: number;
}

export interface ProductListResponseDto {
  items: ProductListItemDto[];
  total: number;
  page: number;
  pageSize: number;
  statusCounts: ProductListStatusCountsDto;
  kpi: ProductListKpiDto;
}

export interface BulkProductsMutationResultDto {
  affectedCount: number;
}

// Filter & Query Params
export interface ProductListFilterParams {
  search?: string;
  status?: ProductStatus;
  categoryIds?: number[];
  subCategoryIds?: number[];
  stockStatuses?: ProductStockStatus[];
  onlyOnSale?: boolean;
}

export interface ProductListQueryParams extends ProductListFilterParams {
  sortBy?: ProductSortColumn;
  sortDirection?: ProductSortDirection;
  page?: number;
  pageSize?: number;
}

// Selection & Mutation Requests
export type ProductBulkSelection =
  | { mode: 'ids'; ids: number[] }
  | { mode: 'filtered'; filters: ProductListFilterParams; excludedIds?: number[] };

export interface QuickUpdateProductRequest {
  name: string;
  sku?: string | null;
  categoryId: number;
  subCategoryId: number | null;
  priceCents?: number;
  compareAtPriceCents?: number | null;
  stock?: number | null;
  status: ProductStatus;
}

export interface UpdateProductStatusRequest {
  status: ProductStatus;
}

export interface BulkUpdateProductStatusRequest {
  selection: ProductBulkSelection;
  status: ProductStatus;
}

export interface BulkUpdateProductPriceRequest {
  selection: ProductBulkSelection;
  mode: ProductBulkPriceMode;
  value: number;
}

export interface BulkUpdateProductPromotionRequest {
  selection: ProductBulkSelection;
  mode: ProductBulkPromotionMode;
  discountPercent?: number;
}

export interface BulkUpdateProductStockRequest {
  selection: ProductBulkSelection;
  mode: ProductBulkStockMode;
  value?: number;
}

export interface BulkUpdateProductCategoryRequest {
  selection: ProductBulkSelection;
  categoryId: number;
  subCategoryId: number | null;
}

export interface BulkDeleteProductsRequest {
  selection: ProductBulkSelection;
}

function clampCents( value: number ): number {
  return Math.max( 1, Math.round( value ) );
}

export function getDiscountPercentageCents(
  priceCents: number,
  compareAtPriceCents?: number | null
): number | null {
  if (
    compareAtPriceCents === undefined
    || compareAtPriceCents === null
    || compareAtPriceCents <= priceCents
    || priceCents <= 0
  ) {
    return null;
  }

  return Math.round( ( ( compareAtPriceCents - priceCents ) / compareAtPriceCents ) * 100 );
}

export function getStockStatus( stock: number | null ): ProductStockStatus {
  if ( stock === null ) {
    return 'untracked';
  }

  if ( stock <= 0 ) {
    return 'out_of_stock';
  }

  if ( stock <= PRODUCT_LOW_STOCK_THRESHOLD ) {
    return 'low_stock';
  }

  return 'in_stock';
}

export function calculateNextPriceCents(
  currentPriceCents: number,
  mode: ProductBulkPriceMode,
  value: number
): number {
  const safeValue = Number.isFinite( value ) ? Math.max( 0, value ) : 0;

  switch ( mode ) {
    case 'set':
      return clampCents( safeValue );
    case 'increase-percent':
      return clampCents( currentPriceCents * ( 1 + safeValue / 100 ) );
    case 'decrease-percent':
      return clampCents( currentPriceCents * ( 1 - safeValue / 100 ) );
    case 'increase-fixed':
      return clampCents( currentPriceCents + safeValue );
    case 'decrease-fixed':
      return clampCents( currentPriceCents - safeValue );
  }
}

export function calculateNextPromotionPricing(
  currentPriceCents: number,
  compareAtPriceCents: number | null | undefined,
  mode: ProductBulkPromotionMode,
  discountPercent = 10
): { priceCents: number; compareAtPriceCents: number | null } {
  const baseCents = compareAtPriceCents !== undefined
    && compareAtPriceCents !== null
    && compareAtPriceCents > currentPriceCents
    ? compareAtPriceCents
    : currentPriceCents;

  if ( mode === 'remove' ) {
    return { priceCents: baseCents, compareAtPriceCents: null };
  }

  const clampedPercent = Math.min( 90, Math.max( 1, Math.round( discountPercent ) ) );
  const nextPriceCents = clampCents( baseCents * ( 1 - clampedPercent / 100 ) );

  return {
    priceCents: nextPriceCents,
    compareAtPriceCents: baseCents > nextPriceCents ? baseCents : null
  };
}

export function calculateNextStock(
  currentStock: number | null,
  mode: ProductBulkStockMode,
  value = 0
): number | null {
  const safeInt = Number.isFinite( value ) ? Math.max( 0, Math.round( value ) ) : 0;
  const baseStock = currentStock ?? 0;

  switch ( mode ) {
    case 'set':
      return safeInt;
    case 'add':
      return baseStock + safeInt;
    case 'subtract':
      return Math.max( 0, baseStock - safeInt );
    case 'out-of-stock':
      return 0;
    case 'untracked':
      return null;
  }
}
