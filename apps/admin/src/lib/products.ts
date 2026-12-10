import { calculateNextPriceCents, calculateNextPromotionPricing, calculateNextStock, getDiscountPercentageCents, getStockStatus, PRODUCT_PIX_DISCOUNT_RATE, type ProductBulkStockMode, type ProductListItemDto, type ProductStatus, type ProductStockStatus } from '@sagrada-familia/contracts';

export interface ProductStatusMeta {
  value: ProductStatus;
  label: string;
  badgeClass: string;
  dotClass: string;
}

export interface StockStatusMeta {
  value: ProductStockStatus;
  label: string;
  shortLabel: string;
  badgeClass: string;
  dotClass: string;
}

export interface PrimaryCategorySummary {
  categoryId: number | null;
  categoryLabel: string;
  subCategoryId: number | null;
  subCategoryLabel: string;
  extraCategoryCount: number;
  allCategoryLabels: string[];
}

export const PRODUCT_STATUS_META: Record<ProductStatus, ProductStatusMeta> = {
  active: {
    value: 'active',
    label: 'Publicado',
    badgeClass: 'border-emerald-600/30 bg-emerald-500/10 text-emerald-800',
    dotClass: 'bg-emerald-600'
  },
  draft: {
    value: 'draft',
    label: 'Rascunho',
    badgeClass: 'border-indigo-500/40 bg-indigo-500/10 text-indigo-800',
    dotClass: 'bg-indigo-600'
  },
  archived: {
    value: 'archived',
    label: 'Arquivado',
    badgeClass: 'border-slate-400/50 bg-slate-200/75 text-slate-700',
    dotClass: 'bg-slate-500'
  }
};

export const STOCK_STATUS_META: Record<ProductStockStatus, StockStatusMeta> = {
  in_stock: {
    value: 'in_stock',
    label: 'Em estoque',
    shortLabel: 'Em estoque',
    badgeClass: 'border-emerald-600/25 bg-emerald-500/10 text-emerald-800',
    dotClass: 'bg-emerald-600'
  },
  low_stock: {
    value: 'low_stock',
    label: 'Estoque baixo',
    shortLabel: 'Baixo',
    badgeClass: 'border-amber-600/35 bg-amber-500/15 text-amber-900',
    dotClass: 'bg-amber-600'
  },
  out_of_stock: {
    value: 'out_of_stock',
    label: 'Esgotado',
    shortLabel: 'Esgotado',
    badgeClass: 'border-destructive/35 bg-destructive/10 text-destructive',
    dotClass: 'bg-destructive'
  },
  untracked: {
    value: 'untracked',
    label: 'Sem controle',
    shortLabel: 'Sem controle',
    badgeClass: 'border-slate-400/45 bg-slate-200/60 text-slate-700',
    dotClass: 'bg-slate-500'
  }
};

export {
  calculateNextPriceCents,
  calculateNextPromotionPricing,
  getDiscountPercentageCents,
  getStockStatus
};

export const getProductStatusMeta = ( status: ProductStatus ): ProductStatusMeta => {
  return PRODUCT_STATUS_META[ status ];
};

export const getStockStatusMeta = ( stock: number | null ): StockStatusMeta => {
  return STOCK_STATUS_META[ getStockStatus( stock ) ];
};

export const getPixPriceCents = ( priceCents: number ): number => {
  return Math.round( priceCents * ( 1 - PRODUCT_PIX_DISCOUNT_RATE ) );
};

export const getProductAllSkus = (
  product: Pick<ProductListItemDto, 'hasVariants' | 'sku' | 'variants'>
): string[] => {
  if ( !product.hasVariants ) {
    return product.sku ? [ product.sku ] : [];
  }

  return product.variants
    .map( ( variant ) => variant.sku )
    .filter( ( sku ) => sku.trim().length > 0 );
};

export const getPrimaryCategorySummary = (
  product: Pick<ProductListItemDto, 'categories'>
): PrimaryCategorySummary => {
  const primary = product.categories.find( ( cat ) => cat.isPrimary ) ?? product.categories[ 0 ];
  const primarySub = primary?.subCategories.find( ( sub ) => sub.isPrimary ) ?? null;

  const categoryLabel = primary?.categoryName ?? 'Sem categoria';
  const fallbackSubs = primary && !primarySub && primary.subCategories.length > 0
    ? primary.subCategories.map( ( sub ) => sub.name )
    : [];

  const subCategoryLabel = primarySub?.name
    ?? ( fallbackSubs.length > 0 ? fallbackSubs.join( ', ' ) : ( primary ? 'Categoria pai (principal)' : 'Sem subcategoria' ) );

  const allCategoryLabels = product.categories.map( ( cat ) => {
    if ( cat.subCategories.length === 0 ) {
      return cat.categoryName;
    }
    const subLabels = cat.subCategories.map( ( sub ) => sub.name );
    return `${ cat.categoryName } (${ subLabels.join( ', ' ) })`;
  } );

  return {
    categoryId: primary?.categoryId ?? null,
    categoryLabel,
    subCategoryId: primarySub?.id ?? null,
    subCategoryLabel,
    extraCategoryCount: Math.max( 0, product.categories.length - 1 ),
    allCategoryLabels
  };
};

export const calculatePreviewNextStock = (
  product: Pick<ProductListItemDto, 'hasVariants' | 'stock' | 'variants'>,
  mode: ProductBulkStockMode,
  value = 0
): number | null => {
  if ( !product.hasVariants || product.variants.length === 0 ) {
    return calculateNextStock( product.stock, mode, value );
  }

  if ( mode === 'untracked' ) {
    return null;
  }

  return product.variants.reduce( ( total, variant ) => {
    if ( !variant.isActive ) {
      return total;
    }
    const nextVariantStock = calculateNextStock( variant.stock, mode, value );
    return total + ( nextVariantStock ?? 0 );
  }, 0 );
};

const DAY_MS = 86_400_000;

const currencyFormatter = new Intl.NumberFormat( 'pt-BR', {
  style: 'currency',
  currency: 'BRL'
} );

const shortDateFormatter = new Intl.DateTimeFormat( 'pt-BR', {
  day: '2-digit',
  month: 'short',
  year: 'numeric'
} );

const dateTimeFormatter = new Intl.DateTimeFormat( 'pt-BR', {
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit'
} );

const timeFormatter = new Intl.DateTimeFormat( 'pt-BR', {
  hour: '2-digit',
  minute: '2-digit'
} );

const getLocalDayStartMs = ( date: Date ): number => {
  return new Date( date.getFullYear(), date.getMonth(), date.getDate() ).getTime();
};

export const formatCurrencyCents = ( cents: number ): string => {
  return currencyFormatter.format( cents / 100 );
};

export const formatShortDate = ( isoDate: string ): string => {
  return shortDateFormatter.format( new Date( isoDate ) );
};

export const formatDateTime = ( isoDate: string ): string => {
  return dateTimeFormatter.format( new Date( isoDate ) );
};

export const formatTime = ( isoDate: string ): string => {
  return timeFormatter.format( new Date( isoDate ) );
};

export const formatRelativeTimespan = ( isoDate: string ): string => {
  const todayStart = getLocalDayStartMs( new Date() );
  const targetStart = getLocalDayStartMs( new Date( isoDate ) );
  const diffDays = Math.max( 0, Math.round( ( todayStart - targetStart ) / DAY_MS ) );

  if ( diffDays === 0 ) {
    return 'hoje';
  }

  if ( diffDays === 1 ) {
    return 'ontem';
  }

  if ( diffDays < 30 ) {
    return `há ${ diffDays } dias`;
  }

  const diffMonths = Math.floor( diffDays / 30 );

  if ( diffMonths === 1 ) {
    return 'há 1 mês';
  }

  if ( diffMonths < 12 ) {
    return `há ${ diffMonths } meses`;
  }

  const diffYears = Math.floor( diffDays / 365 );

  return diffYears <= 1 ? 'há 1 ano' : `há ${ diffYears } anos`;
};

export const formatStockLabel = ( stock: number | null ): string => {
  return stock === null ? 'Sem controle' : `${ stock } un.`;
};
