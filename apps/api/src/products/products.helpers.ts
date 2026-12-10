import { getDiscountPercentageCents, getStockStatus, matchesCatalogSearch, type ProductListCategorySummaryDto, type ProductListFilterParams, type ProductListItemDto, type ProductListKpiDto, type ProductListVariantSummaryDto, type ProductSortColumn, type ProductSortDirection, type ProductStatus } from '@sagrada-familia/contracts';

export interface LoadedVariantAttributeRow {
  variantId: number;
  textValue: string | null;
  numericValue: number | null;
  booleanValue: boolean | null;
  attribute: {
    id: number;
    name: string;
    unit: string | null;
  } | null;
}

interface LoadedProductVariantRow {
  id: number;
  productId: number;
  sku: string;
  name: string | null;
  priceCents: number;
  compareAtPriceCents: number | null;
  stock: number | null;
  isActive: boolean;
  attributeValues: LoadedVariantAttributeRow[];
}

interface LoadedProductImageRow {
  url: string;
  variantId: number | null;
}

interface LoadedProductCategoryRow {
  categoryId: number;
  isPrimary: boolean;
  category: {
    id: number;
    name: string;
    slug: string;
  } | null;
}

interface LoadedProductSubCategoryRow {
  subCategoryId: number;
  isPrimary: boolean;
  subCategory: {
    id: number;
    categoryId: number;
    name: string;
    slug: string;
  } | null;
}

interface LoadedProductTagRow {
  tag: {
    name: string;
    aliases: readonly string[];
  } | null;
}

export interface LoadedProductListRecord {
  id: number;
  name: string;
  slug: string;
  status: ProductStatus;
  sku: string | null;
  priceCents: number;
  compareAtPriceCents: number | null;
  stock: number | null;
  hasVariants: boolean;
  createdAt: Date;
  updatedAt: Date;
  variants: LoadedProductVariantRow[];
  images: LoadedProductImageRow[];
  categories: LoadedProductCategoryRow[];
  subCategories: LoadedProductSubCategoryRow[];
  tags: LoadedProductTagRow[];
}

const STATUS_SORT_ORDER: Record<ProductStatus, number> = {
  active: 0,
  draft: 1,
  archived: 2
};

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

export function resolveLowestVariantPricing(
  variants: readonly { priceCents: number; compareAtPriceCents: number | null; isActive: boolean }[],
  fallbackPriceCents = 0
): { priceCents: number; compareAtPriceCents: number | null } {
  const activePool = variants.filter( ( variant ) => variant.isActive );
  const pool = activePool.length > 0 ? activePool : variants;
  const priced = pool
    .filter( ( variant ) => variant.priceCents > 0 )
    .sort( ( a, b ) => a.priceCents - b.priceCents );

  const lowest = priced[ 0 ];
  if ( !lowest ) {
    return { priceCents: fallbackPriceCents, compareAtPriceCents: null };
  }

  const compareAtPriceCents = lowest.compareAtPriceCents !== null && lowest.compareAtPriceCents > lowest.priceCents
    ? lowest.compareAtPriceCents
    : null;

  return {
    priceCents: lowest.priceCents,
    compareAtPriceCents
  };
}

function getEffectivePriceRangeCents( record: Pick<LoadedProductListRecord, 'hasVariants' | 'variants' | 'priceCents'> ): {
  minCents: number;
  maxCents: number;
  hasRange: boolean;
} {
  if ( !record.hasVariants ) {
    return {
      minCents: record.priceCents,
      maxCents: record.priceCents,
      hasRange: false
    };
  }

  const activeVariants = record.variants.filter( ( item ) => item.isActive );
  const pool = activeVariants.length > 0 ? activeVariants : record.variants;
  const validPrices = pool
    .map( ( item ) => item.priceCents )
    .filter( ( price ) => price > 0 );

  if ( validPrices.length === 0 ) {
    return {
      minCents: record.priceCents,
      maxCents: record.priceCents,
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

function formatVariantOptionSummary( variant: Pick<LoadedProductVariantRow, 'name' | 'sku' | 'attributeValues'> ): string {
  const parts: string[] = [];

  for ( const av of variant.attributeValues ) {
    if ( av.textValue !== null && av.textValue.trim().length > 0 ) {
      parts.push( av.textValue.trim() );
      continue;
    }

    if ( av.numericValue !== null ) {
      const unit = av.attribute?.unit?.trim();
      parts.push( unit ? `${ av.numericValue } ${ unit }` : String( av.numericValue ) );
      continue;
    }

    if ( av.booleanValue !== null ) {
      const label = av.attribute?.name?.trim();
      const boolText = av.booleanValue ? 'Sim' : 'Não';
      parts.push( label ? `${ label }: ${ boolText }` : boolText );
    }
  }

  if ( parts.length > 0 ) {
    return parts.join( ' / ' );
  }

  return variant.name?.trim() || variant.sku;
}

function resolveCoverImageUrl( images: readonly LoadedProductImageRow[] ): string | null {
  const sharedCover = images.find( ( img ) => img.variantId === null );
  return sharedCover?.url ?? images[ 0 ]?.url ?? null;
}

export function filterProductRecords(
  records: readonly LoadedProductListRecord[],
  filters: ProductListFilterParams,
  selectedSubParentIds: ReadonlySet<number>,
  includeStatus: boolean
): LoadedProductListRecord[] {
  const search = filters.search?.trim() ?? '';
  const categoryIds = filters.categoryIds ?? [];
  const subCategoryIds = filters.subCategoryIds ?? [];
  const hasCategoryFilters = categoryIds.length > 0 || subCategoryIds.length > 0;
  const subSet = hasCategoryFilters ? new Set( subCategoryIds ) : null;
  const catSet = hasCategoryFilters ? new Set( categoryIds ) : null;
  const stockStatuses = filters.stockStatuses ?? [];

  return records.filter( ( record ) => {
    if ( includeStatus && filters.status && record.status !== filters.status ) {
      return false;
    }

    if ( search ) {
      const searchTokens: string[] = [
        record.name,
        record.slug
      ];

      if ( !record.hasVariants && record.sku ) {
        searchTokens.push( record.sku );
      } else if ( record.hasVariants ) {
        for ( const variant of record.variants ) {
          searchTokens.push( variant.sku );
        }
      }

      for ( const cat of record.categories ) {
        if ( cat.category ) {
          searchTokens.push( cat.category.name );
        }
      }

      for ( const sub of record.subCategories ) {
        if ( sub.subCategory ) {
          searchTokens.push( sub.subCategory.name );
        }
      }

      for ( const tag of record.tags ) {
        if ( tag.tag ) {
          searchTokens.push( tag.tag.name, ...tag.tag.aliases );
        }
      }

      if ( !searchTokens.some( ( token ) => matchesCatalogSearch( token, search ) ) ) {
        return false;
      }
    }

    if ( catSet && subSet ) {
      const matchesSub = record.subCategories.some( ( item ) => subSet.has( item.subCategoryId ) );
      const matchesWholeCategory = record.categories.some( ( item ) => (
        catSet.has( item.categoryId ) && !selectedSubParentIds.has( item.categoryId )
      ) );

      if ( !matchesSub && !matchesWholeCategory ) {
        return false;
      }
    }

    if ( stockStatuses.length > 0 ) {
      const effectiveStock = computeEffectiveProductStock( record.hasVariants, record.variants, record.stock );
      if ( !stockStatuses.includes( getStockStatus( effectiveStock ) ) ) {
        return false;
      }
    }

    if ( filters.onlyOnSale ) {
      if ( getDiscountPercentageCents( record.priceCents, record.compareAtPriceCents ) === null ) {
        return false;
      }
    }

    return true;
  } );
}

export function sortProductRecords(
  records: LoadedProductListRecord[],
  sortBy: ProductSortColumn,
  sortDirection: ProductSortDirection
): LoadedProductListRecord[] {
  const list = [ ...records ];
  const direction = sortDirection === 'asc' ? 1 : -1;

  const compareNameThenId = ( a: LoadedProductListRecord, b: LoadedProductListRecord ): number => {
    return a.name.localeCompare( b.name, 'pt-BR' ) || a.id - b.id;
  };

  list.sort( ( a, b ) => {
    switch ( sortBy ) {
      case 'name':
        return ( a.name.localeCompare( b.name, 'pt-BR' ) * direction ) || ( a.id - b.id );
      case 'price': {
        const priceA = getEffectivePriceRangeCents( a ).minCents;
        const priceB = getEffectivePriceRangeCents( b ).minCents;
        const diff = ( priceA - priceB ) * direction;
        return diff !== 0 ? diff : compareNameThenId( a, b );
      }
      case 'promotion': {
        const discountA = getDiscountPercentageCents( a.priceCents, a.compareAtPriceCents ) ?? -1;
        const discountB = getDiscountPercentageCents( b.priceCents, b.compareAtPriceCents ) ?? -1;
        const diff = ( discountA - discountB ) * direction;
        return diff !== 0 ? diff : compareNameThenId( a, b );
      }
      case 'stock': {
        const stockA = computeEffectiveProductStock( a.hasVariants, a.variants, a.stock );
        const stockB = computeEffectiveProductStock( b.hasVariants, b.variants, b.stock );
        if ( stockA === null && stockB === null ) {
          return compareNameThenId( a, b );
        }
        if ( stockA === null ) {
          return 1;
        }
        if ( stockB === null ) {
          return -1;
        }
        const diff = ( stockA - stockB ) * direction;
        return diff !== 0 ? diff : compareNameThenId( a, b );
      }
      case 'status': {
        const diff = ( STATUS_SORT_ORDER[ a.status ] - STATUS_SORT_ORDER[ b.status ] ) * direction;
        return diff !== 0 ? diff : compareNameThenId( a, b );
      }
      case 'createdAt': {
        const diff = ( a.createdAt.getTime() - b.createdAt.getTime() ) * direction;
        return diff !== 0 ? diff : a.id - b.id;
      }
      case 'updatedAt':
      default: {
        const diff = ( a.updatedAt.getTime() - b.updatedAt.getTime() ) * direction;
        return diff !== 0 ? diff : a.id - b.id;
      }
    }
  } );

  return list;
}

export function computeKpiStats( records: readonly LoadedProductListRecord[] ): ProductListKpiDto {
  let activeCount = 0;
  let onSale = 0;
  let discountSum = 0;
  let lowStock = 0;
  let outOfStock = 0;

  for ( const record of records ) {
    if ( record.status === 'active' ) {
      activeCount += 1;
    }

    const discount = getDiscountPercentageCents( record.priceCents, record.compareAtPriceCents );
    if ( discount !== null ) {
      onSale += 1;
      discountSum += discount;
    }

    const stockStatus = getStockStatus( computeEffectiveProductStock( record.hasVariants, record.variants, record.stock ) );
    if ( stockStatus === 'low_stock' ) {
      lowStock += 1;
    } else if ( stockStatus === 'out_of_stock' ) {
      outOfStock += 1;
    }
  }

  return {
    total: records.length,
    activeCount,
    onSale,
    averageDiscount: onSale > 0 ? Math.round( discountSum / onSale ) : 0,
    lowStock,
    outOfStock
  };
}

export function toProductListItemDto( record: LoadedProductListRecord ): ProductListItemDto {
  const priceRange = getEffectivePriceRangeCents( record );
  const effectiveStock = computeEffectiveProductStock( record.hasVariants, record.variants, record.stock );
  const discountPercent = getDiscountPercentageCents( record.priceCents, record.compareAtPriceCents );

  const subCategoriesByParentId = new Map<number, ProductListCategorySummaryDto[ 'subCategories' ]>();
  for ( const subLink of record.subCategories ) {
    if ( !subLink.subCategory ) {
      continue;
    }

    const list = subCategoriesByParentId.get( subLink.subCategory.categoryId ) ?? [];
    list.push( {
      id: subLink.subCategory.id,
      name: subLink.subCategory.name,
      slug: subLink.subCategory.slug,
      isPrimary: subLink.isPrimary
    } );
    subCategoriesByParentId.set( subLink.subCategory.categoryId, list );
  }

  for ( const subs of subCategoriesByParentId.values() ) {
    subs.sort( ( a, b ) => {
      if ( a.isPrimary !== b.isPrimary ) {
        return a.isPrimary ? -1 : 1;
      }
      return a.name.localeCompare( b.name, 'pt-BR' );
    } );
  }

  const categories: ProductListCategorySummaryDto[] = record.categories
    .filter( ( catLink ) => catLink.category !== null )
    .map( ( catLink ) => ( {
      categoryId: catLink.category!.id,
      categoryName: catLink.category!.name,
      categorySlug: catLink.category!.slug,
      isPrimary: catLink.isPrimary,
      subCategories: subCategoriesByParentId.get( catLink.categoryId ) ?? []
    } ) )
    .sort( ( a, b ) => {
      if ( a.isPrimary !== b.isPrimary ) {
        return a.isPrimary ? -1 : 1;
      }
      return a.categoryName.localeCompare( b.categoryName, 'pt-BR' );
    } );

  const variants: ProductListVariantSummaryDto[] = record.variants.map( ( variant ) => ( {
    id: variant.id,
    sku: variant.sku,
    name: variant.name,
    optionSummary: formatVariantOptionSummary( variant ),
    priceCents: variant.priceCents,
    compareAtPriceCents: variant.compareAtPriceCents,
    stock: variant.stock,
    isActive: variant.isActive
  } ) );

  return {
    id: record.id,
    name: record.name,
    slug: record.slug,
    status: record.status,
    sku: record.hasVariants ? null : record.sku,
    priceCents: record.priceCents,
    compareAtPriceCents: record.compareAtPriceCents,
    minPriceCents: priceRange.minCents,
    maxPriceCents: priceRange.maxCents,
    hasPriceRange: priceRange.hasRange,
    discountPercent,
    stock: effectiveStock,
    hasVariants: record.hasVariants,
    variantCount: variants.length,
    coverImageUrl: resolveCoverImageUrl( record.images ),
    categories,
    variants,
    createdAt: record.createdAt.toISOString(),
    updatedAt: record.updatedAt.toISOString()
  };
}
