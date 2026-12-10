import type { ProductStatus } from '@sagrada-familia/contracts';
import { findCategoryBySlug, findSubCategoryBySlug, type AdminCategory } from '@/data/categories';

export { PRODUCT_STATUS_META, STOCK_STATUS_META, formatCurrencyCents, formatDateTime, formatRelativeTimespan, formatShortDate, formatStockLabel, formatTime, getDiscountPercentageCents, getPixPriceCents, getProductStatusMeta, getStockStatus, getStockStatusMeta, type ProductStatusMeta, type StockStatusMeta } from '@/lib/products';
export { PRODUCT_LOW_STOCK_THRESHOLD as LOW_STOCK_THRESHOLD, PRODUCT_PIX_DISCOUNT_RATE as PIX_DISCOUNT_RATE, type ProductStatus, type ProductStockStatus as StockStatus } from '@sagrada-familia/contracts';

export interface ProductCategoryAssignment {
  categorySlug: string;
  subCategorySlugs: string[];
  isPrimary: boolean;
  /** When defined, this subcategory is the main SEO/breadcrumb node (Category › Subcategory). When undefined, the parent category itself is main. */
  primarySubCategorySlug?: string;
}

export interface ProductAttributeAssignment {
  attributeId: string;
  valueIds: string[];
}

export interface ProductImageItem {
  id: string;
  url: string;
  alt: string;
  backgroundRemoved: boolean;
  /** null = shared product gallery; string = extra image shown first for that specific variant */
  variantId: string | null;
}

export interface ProductVariant {
  id: string;
  /** attributeId -> valueId */
  optionValueIds: Record<string, string>;
  optionSummary: string;
  /** null = inherits `${ parent.name } - ${ optionSummary }` */
  nameOverride: string | null;
  sku: string;
  priceCentsOverride: number | null;
  compareAtPriceCentsOverride?: number | null;
  stock: number | null;
  isActive: boolean;
}

export interface AdminProduct {
  id: string;
  name: string;
  slug: string;
  status: ProductStatus;
  /** Present only when hasVariants === false; undefined when hasVariants === true */
  sku?: string;
  shortDescription: string;
  longDescriptionHtml: string;
  seoTitle?: string;
  seoDescription?: string;
  /** Stored in integer cents (e.g. 18990 === R$ 189,90). Acts as inherited default price when hasVariants === true */
  priceCents: number;
  compareAtPriceCents?: number;
  /** Editable when hasVariants === false (null = untracked); auto-sum of active variants or null when untracked if hasVariants === true */
  stock: number | null;
  images: ProductImageItem[];
  categories: ProductCategoryAssignment[];
  tagIds: string[];
  filterAttributes: ProductAttributeAssignment[];
  hasVariants: boolean;
  variantAttributes: ProductAttributeAssignment[];
  variants: ProductVariant[];
  createdAt: string;
  updatedAt: string;
}

export const cloneProductCollections = <T extends Pick<AdminProduct, 'images' | 'categories' | 'tagIds' | 'filterAttributes' | 'variantAttributes' | 'variants'>>(
  source: T
): Pick<AdminProduct, 'images' | 'categories' | 'tagIds' | 'filterAttributes' | 'variantAttributes' | 'variants'> => ( {
  images: source.images.map( ( img ) => ( { ...img } ) ),
  categories: source.categories.map( ( cat ) => ( {
    ...cat,
    subCategorySlugs: [ ...cat.subCategorySlugs ]
  } ) ),
  tagIds: [ ...source.tagIds ],
  filterAttributes: source.filterAttributes.map( ( attr ) => ( {
    ...attr,
    valueIds: [ ...attr.valueIds ]
  } ) ),
  variantAttributes: source.variantAttributes.map( ( attr ) => ( {
    ...attr,
    valueIds: [ ...attr.valueIds ]
  } ) ),
  variants: source.variants.map( ( variant ) => ( {
    ...variant,
    optionValueIds: { ...variant.optionValueIds }
  } ) )
} );

export const getPrimaryCategoryAssignment = ( product: Pick<AdminProduct, 'categories'> ): ProductCategoryAssignment | undefined => {
  return product.categories.find( ( item ) => item.isPrimary ) ?? product.categories[ 0 ];
};

export const getPrimaryCategoryLabels = (
  product: Pick<AdminProduct, 'categories'>,
  categoriesList: AdminCategory[] = []
): {
  categorySlug: string;
  categoryLabel: string;
  subCategorySlug: string;
  subCategoryLabel: string;
  primaryDisplayLabel: string;
  extraCategoryCount: number;
  allCategoryLabels: string[];
} => {
  const primary = getPrimaryCategoryAssignment( product );
  const category = primary ? findCategoryBySlug( categoriesList, primary.categorySlug ) : undefined;
  const primarySubSlug = primary?.primarySubCategorySlug ?? '';
  const subCategory = primary && primarySubSlug ? findSubCategoryBySlug( categoriesList, primary.categorySlug, primarySubSlug ) : undefined;

  const fallbackSubLabels = primary && !subCategory && primary.subCategorySlugs.length > 0
    ? primary.subCategorySlugs.map( ( slug ) => findSubCategoryBySlug( categoriesList, primary.categorySlug, slug )?.name ?? slug )
    : [];

  const categoryLabel = category?.name ?? ( primary?.categorySlug || 'Sem categoria' );
  const subCategoryLabel = subCategory?.name
    ?? ( fallbackSubLabels.length > 0 ? fallbackSubLabels.join( ', ' ) : ( primary ? 'Categoria pai (principal)' : 'Sem subcategoria' ) );
  const primaryDisplayLabel = subCategory ? `${ categoryLabel } › ${ subCategory.name }` : categoryLabel;

  const allCategoryLabels = product.categories.map( ( assignment ) => {
    const catLabel = findCategoryBySlug( categoriesList, assignment.categorySlug )?.name ?? assignment.categorySlug;
    if ( assignment.subCategorySlugs.length === 0 ) {
      return catLabel;
    }

    const subLabels = assignment.subCategorySlugs.map( ( subSlug ) => (
      findSubCategoryBySlug( categoriesList, assignment.categorySlug, subSlug )?.name ?? subSlug
    ) );
    return `${ catLabel } (${ subLabels.join( ', ' ) })`;
  } );

  return {
    categorySlug: primary?.categorySlug ?? '',
    categoryLabel,
    subCategorySlug: primarySubSlug,
    subCategoryLabel,
    primaryDisplayLabel,
    extraCategoryCount: Math.max( 0, product.categories.length - 1 ),
    allCategoryLabels
  };
};

export const getCoverImageUrl = ( product: Pick<AdminProduct, 'images'> ): string => {
  const sharedCover = product.images.find( ( img ) => img.variantId === null );
  return sharedCover?.url ?? product.images[ 0 ]?.url ?? '';
};

export const getVariantDisplayName = ( productName: string, variant: Pick<ProductVariant, 'nameOverride' | 'optionSummary'> ): string => {
  const custom = variant.nameOverride?.trim();
  if ( custom ) {
    return custom;
  }

  const baseName = productName.trim() || 'Produto sem nome';
  return variant.optionSummary ? `${ baseName } - ${ variant.optionSummary }` : baseName;
};

export const getVariantGalleryImages = ( images: ProductImageItem[], variantId: string ): ProductImageItem[] => {
  const variantExtras = images.filter( ( img ) => img.variantId === variantId );
  const sharedImages = images.filter( ( img ) => img.variantId === null );
  return [ ...variantExtras, ...sharedImages ];
};

export const getEffectiveProductStock = ( product: Pick<AdminProduct, 'hasVariants' | 'variants' | 'stock'> ): number | null => {
  if ( !product.hasVariants || product.variants.length === 0 ) {
    return product.stock === null ? null : Math.max( 0, Math.round( product.stock ) );
  }

  if ( product.variants.every( ( variant ) => variant.stock === null ) ) {
    return null;
  }

  return product.variants.reduce( ( total, variant ) => {
    return total + ( variant.isActive ? Math.max( 0, Math.round( variant.stock ?? 0 ) ) : 0 );
  }, 0 );
};

export const getEffectivePriceRangeCents = ( product: {
  hasVariants: boolean;
  variants: ProductVariant[];
  priceCents: number | null;
} ): {
  minCents: number;
  maxCents: number;
  hasRange: boolean;
} => {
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
    .map( ( item ) => item.priceCentsOverride )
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
};

export const resolveLowestVariantPricing = ( variants: ProductVariant[] ): {
  priceCents: number;
  compareAtPriceCents?: number;
} => {
  const activePool = variants.filter( ( variant ) => variant.isActive );
  const pool = activePool.length > 0 ? activePool : variants;
  const priced = pool
    .filter( ( variant ) => variant.priceCentsOverride !== null && variant.priceCentsOverride > 0 )
    .sort( ( a, b ) => ( a.priceCentsOverride ?? 0 ) - ( b.priceCentsOverride ?? 0 ) );

  const lowest = priced[ 0 ];
  if ( !lowest || lowest.priceCentsOverride === null ) {
    return { priceCents: 0, compareAtPriceCents: undefined };
  }

  const compareAtPriceCents = lowest.compareAtPriceCentsOverride != null && lowest.compareAtPriceCentsOverride > lowest.priceCentsOverride
    ? lowest.compareAtPriceCentsOverride
    : undefined;

  return {
    priceCents: lowest.priceCentsOverride,
    compareAtPriceCents
  };
};

export const getProductAllSkus = ( product: Pick<AdminProduct, 'hasVariants' | 'sku' | 'variants'> ): string[] => {
  if ( !product.hasVariants ) {
    return product.sku ? [ product.sku ] : [];
  }

  return product.variants
    .map( ( variant ) => variant.sku )
    .filter( ( sku ) => sku.trim().length > 0 );
};
