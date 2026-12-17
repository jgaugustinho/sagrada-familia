import { slugifyText } from './search.js';

// Validation and domain constants shared by the API (Zod schemas) and admin UI.
export const PRODUCT_STATUSES = [ 'active', 'draft', 'archived' ] as const;
export type ProductStatus = ( typeof PRODUCT_STATUSES )[ number ];

export const PRODUCT_STOCK_STATUSES = [ 'in_stock', 'low_stock', 'out_of_stock', 'untracked' ] as const;
export type ProductStockStatus = ( typeof PRODUCT_STOCK_STATUSES )[ number ];

export const PRODUCT_SORT_COLUMNS = [ 'name', 'price', 'promotion', 'stock', 'status', 'createdAt', 'updatedAt', 'updatedBy' ] as const;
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
export const PRODUCT_SLUG_MAX_LENGTH = 120;
export const PRODUCT_SLUG_REGEX = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
export const PRODUCT_SHORT_DESCRIPTION_MAX_LENGTH = 500;
export const PRODUCT_LONG_DESCRIPTION_MAX_LENGTH = 50_000;
export const PRODUCT_SEO_TITLE_MAX_LENGTH = 160;
export const PRODUCT_SEO_DESCRIPTION_MAX_LENGTH = 320;
// Longer short descriptions are accepted, but get cut off in product cards.
export const PRODUCT_SHORT_DESCRIPTION_RECOMMENDED_LENGTH = 240;
export const PRODUCT_VARIANT_NAME_MAX_LENGTH = 120;
export const PRODUCT_SKU_MAX_LENGTH = 64;
export const PRODUCT_IMAGE_BREAKPOINTS = [ 200, 480, 900, 1400 ] as const;
export const PRODUCT_IMAGE_MAX_WIDTH = 1400;
export const PRODUCT_IMAGE_MIN_WIDTH = 200;
// Smallest usable photo: anything below this looks blurry on the product page.
export const PRODUCT_IMAGE_MIN_SOURCE_PX = 600;
export const PRODUCT_IMAGE_DEFAULT_WIDTH = 900;
export const PRODUCT_IMAGE_FILE_SLUG_MAX_LENGTH = 90;
export const PRODUCT_IMAGE_FALLBACK_FILE_SLUG = 'imagem';
export const PRODUCT_IMAGE_ALT_MAX_LENGTH = 200;
export const PRODUCT_IMAGE_MAX_FILE_SIZE_BYTES = 15 * 1024 * 1024;
export const PRODUCT_IMAGE_MAX_SHARED_COUNT = 20;
export const PRODUCT_IMAGE_MAX_PER_VARIANT_COUNT = 10;
export const PRODUCT_IMAGE_ACCEPTED_MIME_TYPES = [ 'image/jpeg', 'image/png', 'image/webp', 'image/avif' ] as const;

export function formatSimpleProductSku( productId: number ): string {
  return `SF-${ String( productId ).padStart( 4, '0' ) }`;
}

export function formatVariantProductSku( productId: number, variantSeq: number ): string {
  return `${ formatSimpleProductSku( productId ) }-${ String( variantSeq ).padStart( 2, '0' ) }`;
}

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
  updatedByName: string;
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

// Product Detail & Editor DTOs
export interface ProductImageVariantDto {
  width: number;
  url: string;
}

export interface UploadedProductImageDto {
  url: string;
  fileSlug: string;
  storagePrefix: string;
  originalKey: string | null;
  widths: number[];
  variants: ProductImageVariantDto[];
}

export interface ProductDetailImageDto {
  id: number;
  url: string;
  alt: string;
  fileSlug: string;
  isFileSlugManual: boolean;
  isAltManual: boolean;
  storagePrefix: string;
  widths: number[];
  variants: ProductImageVariantDto[];
  position: number;
  variantId: number | null;
}

export interface ProductCategoryAssignmentDto {
  categoryId: number;
  isPrimary: boolean;
  subCategoryIds: number[];
  primarySubCategoryId: number | null;
}

export interface ProductDetailAttributeValueDto {
  attributeId: number;
  textValue: string | null;
  textValues: string[];
  numericValue: number | null;
  booleanValue: boolean | null;
}

export interface ProductDetailVariantAttributeValueDto {
  attributeId: number;
  textValue: string | null;
  numericValue: number | null;
  booleanValue: boolean | null;
}

export interface ProductDetailVariantDto {
  id: number;
  sku: string;
  name: string | null;
  optionSummary: string;
  priceCents: number;
  compareAtPriceCents: number | null;
  stock: number | null;
  isActive: boolean;
  attributeValues: ProductDetailVariantAttributeValueDto[];
}

export interface ProductDetailDto {
  id: number;
  name: string;
  slug: string;
  status: ProductStatus;
  sku: string | null;
  shortDescription: string;
  longDescriptionHtml: string;
  seoTitle: string | null;
  seoDescription: string | null;
  priceCents: number;
  compareAtPriceCents: number | null;
  stock: number | null;
  hasVariants: boolean;
  lastVariantSeq: number;
  images: ProductDetailImageDto[];
  categories: ProductCategoryAssignmentDto[];
  tagIds: number[];
  attributeValues: ProductDetailAttributeValueDto[];
  variants: ProductDetailVariantDto[];
  createdAt: string;
  updatedAt: string;
}

export interface ProductAvailabilityQueryParams {
  slug?: string;
  excludeProductId?: number;
}

export interface ProductAvailabilityResponseDto {
  slugAvailable?: boolean;
}

export interface ProductAttributeValueInput {
  attributeId: number;
  textValue?: string | null;
  textValues?: string[];
  numericValue?: number | null;
  booleanValue?: boolean | null;
}

export interface ProductImageInput {
  id?: number;
  variantId?: number | null;
  variantClientKey?: string | null;
  storagePrefix: string;
  originalKey?: string;
  fileSlug: string;
  isFileSlugManual: boolean;
  alt: string;
  isAltManual: boolean;
  widths: number[];
}

export interface ProductVariantInput {
  id?: number;
  clientKey?: string;
  name: string | null;
  priceCents: number;
  compareAtPriceCents: number | null;
  stock: number | null;
  isActive: boolean;
  attributeId: number;
  optionValue: string;
}

export interface SaveProductRequest {
  name: string;
  slug: string | null;
  status: ProductStatus;
  shortDescription: string;
  longDescriptionHtml: string;
  seoTitle: string | null;
  seoDescription: string | null;
  priceCents: number;
  compareAtPriceCents: number | null;
  stock: number | null;
  hasVariants: boolean;
  categories: ProductCategoryAssignmentDto[];
  tagIds: number[];
  attributeValues: ProductAttributeValueInput[];
  variants: ProductVariantInput[];
  images?: ProductImageInput[];
}

export type CreateProductRequest = SaveProductRequest;
export type UpdateProductRequest = SaveProductRequest;

export function normalizeImageFileSlug( raw: string ): string {
  const slug = slugifyText( raw )
    .slice( 0, PRODUCT_IMAGE_FILE_SLUG_MAX_LENGTH )
    .replace( /-+$/g, '' );

  return slug || PRODUCT_IMAGE_FALLBACK_FILE_SLUG;
}

export function computeProductImageWidths( sourceWidth: number ): number[] {
  const largestWidth = Math.min( PRODUCT_IMAGE_MAX_WIDTH, sourceWidth );
  const smallerBreakpoints = PRODUCT_IMAGE_BREAKPOINTS.filter( breakpoint => breakpoint < largestWidth );

  return [ ...new Set( [ ...smallerBreakpoints, largestWidth ] ) ].sort( ( a, b ) => a - b );
}

export function buildProductImageSrcSet( variants: readonly ProductImageVariantDto[] ): string {
  return variants.map( variant => `${ variant.url } ${ variant.width }w` ).join( ', ' );
}

export function pickDefaultProductImageUrl( variants: readonly ProductImageVariantDto[] ): string {
  const preferred = variants.find( variant => variant.width === PRODUCT_IMAGE_DEFAULT_WIDTH );
  const largest = variants.reduce<ProductImageVariantDto | undefined>(
    ( current, variant ) => ( !current || variant.width > current.width ? variant : current ),
    undefined
  );

  return ( preferred ?? largest )?.url ?? '';
}

export function pickThumbnailProductImageUrl( variants: readonly ProductImageVariantDto[] ): string {
  const smallest = variants.reduce<ProductImageVariantDto | undefined>(
    ( current, variant ) => ( !current || variant.width < current.width ? variant : current ),
    undefined
  );

  return smallest?.url ?? '';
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

export function computeEffectiveProductStock(
  hasVariants: boolean,
  variants: readonly { stock: number | null; isActive: boolean }[],
  fallbackStock: number | null
): number | null {
  if ( !hasVariants || variants.length === 0 ) {
    return fallbackStock === null ? null : Math.max( 0, Math.round( fallbackStock ) );
  }

  const activeVariants = variants.filter( ( variant ) => variant.isActive );
  if ( activeVariants.length === 0 ) {
    return variants.every( ( variant ) => variant.stock === null ) ? null : 0;
  }

  if ( activeVariants.every( ( variant ) => variant.stock === null ) ) {
    return null;
  }

  return activeVariants.reduce( ( total, variant ) => {
    return total + Math.max( 0, Math.round( variant.stock ?? 0 ) );
  }, 0 );
}

export function getEffectivePriceRangeCents( product: {
  hasVariants: boolean;
  variants: readonly { priceCents: number | null; isActive: boolean }[];
  priceCents: number | null;
} ): { minCents: number; maxCents: number; hasRange: boolean } {
  if ( !product.hasVariants ) {
    const simplePrice = product.priceCents ?? 0;
    return {
      minCents: simplePrice,
      maxCents: simplePrice,
      hasRange: false
    };
  }

  const activeVariants = product.variants.filter( ( item ) => item.isActive );
  const pool = activeVariants.length > 0 ? activeVariants : product.variants;
  const validPrices = pool
    .map( ( item ) => item.priceCents )
    .filter( ( price ): price is number => price !== null && price > 0 );

  if ( validPrices.length === 0 ) {
    const fallbackPrice = product.priceCents ?? 0;
    return {
      minCents: fallbackPrice,
      maxCents: fallbackPrice,
      hasRange: false
    };
  }

  const minCents = Math.min( ...validPrices );
  const maxCents = Math.max( ...validPrices );

  return {
    minCents,
    maxCents,
    hasRange: minCents !== maxCents
  };
}
