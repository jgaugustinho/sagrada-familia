import axios from 'axios';
import { computed, onScopeDispose, ref, watch } from 'vue';
import type { CategoryDto, ProductBulkPriceMode, ProductBulkPromotionMode, ProductBulkSelection, ProductBulkStockMode, ProductListFilterParams, ProductListItemDto, ProductListKpiDto, ProductListStatusCountsDto, ProductSortColumn, ProductSortDirection, ProductStatus, ProductStockStatus, QuickUpdateProductRequest } from '@sagrada-familia/contracts';
import { PAGE_SIZE_OPTIONS, type PageSizeOption, type TableColumnOption } from '@/components/table/types';
import { usePersistedState } from '@/composables/usePersistedState';
import { fetchCategoriesApi } from '@/lib/categories-api';
import { PRODUCT_STATUS_META, STOCK_STATUS_META } from '@/lib/products';
import { bulkDeleteProductsApi, bulkUpdateProductCategoryApi, bulkUpdateProductPriceApi, bulkUpdateProductPromotionApi, bulkUpdateProductStatusApi, bulkUpdateProductStockApi, deleteProductApi, duplicateProductApi, fetchProductsApi, quickUpdateProductApi, updateProductStatusApi } from '@/lib/products-api';

export type StatusTabValue = 'all' | ProductStatus;
export type KpiFilterKey = 'all' | 'on_sale' | 'low_stock' | 'out_of_stock';
export type ToggleableColumnKey = 'category' | 'price' | 'promotion' | 'stock' | 'status' | 'createdAt' | 'updatedAt';

export interface ActiveFilterChip {
  key: string;
  label: string;
  onRemove: () => void;
}

export type ProductMutationResult<T = void> =
  | { ok: true; data: T; refreshFailed: boolean }
  | { ok: false; errorMessage: string; isSkuConflict?: boolean };

const SEARCH_DEBOUNCE_MS = 300;

const COLUMN_DEFINITIONS: { key: ToggleableColumnKey; label: string }[] = [
  { key: 'category', label: 'Categoria' },
  { key: 'price', label: 'Preço' },
  { key: 'promotion', label: 'Promoção' },
  { key: 'stock', label: 'Estoque' },
  { key: 'status', label: 'Status' },
  { key: 'createdAt', label: 'Criado em' },
  { key: 'updatedAt', label: 'Atualizado em' }
];

const DEFAULT_VISIBLE_COLUMNS: Record<ToggleableColumnKey, boolean> = {
  category: true,
  price: true,
  promotion: false,
  stock: true,
  status: true,
  createdAt: false,
  updatedAt: true
};

const EMPTY_STATUS_COUNTS: ProductListStatusCountsDto = {
  all: 0,
  active: 0,
  draft: 0,
  archived: 0
};

const EMPTY_KPI_STATS: ProductListKpiDto = {
  total: 0,
  activeCount: 0,
  onSale: 0,
  averageDiscount: 0,
  lowStock: 0,
  outOfStock: 0
};

const extractApiErrorMessage = ( error: unknown, fallback: string ): string => {
  if ( axios.isAxiosError( error ) ) {
    const data = error.response?.data as { message?: string | string[] } | undefined;
    if ( Array.isArray( data?.message ) && data.message.length > 0 ) {
      return data.message[ 0 ] ?? fallback;
    }
    if ( typeof data?.message === 'string' && data.message.trim().length > 0 ) {
      return data.message;
    }
  }

  return fallback;
};

export const useProductsTable = () => {
  // Server-backed catalog state
  const products = ref<ProductListItemDto[]>( [] );
  const categories = ref<CategoryDto[]>( [] );
  const totalFiltered = ref<number>( 0 );
  const statusCounts = ref<ProductListStatusCountsDto>( { ...EMPTY_STATUS_COUNTS } );
  const kpiStats = ref<ProductListKpiDto>( { ...EMPTY_KPI_STATS } );
  const isLoading = ref<boolean>( false );
  const isMutating = ref<boolean>( false );

  // Search & filter state
  const searchQuery = ref<string>( '' );
  const debouncedSearchQuery = ref<string>( '' );
  let searchDebounceTimer: ReturnType<typeof setTimeout> | null = null;

  watch( searchQuery, ( nextQuery ) => {
    if ( searchDebounceTimer !== null ) {
      clearTimeout( searchDebounceTimer );
      searchDebounceTimer = null;
    }

    if ( nextQuery.trim().length === 0 ) {
      debouncedSearchQuery.value = '';
      return;
    }

    searchDebounceTimer = setTimeout( () => {
      debouncedSearchQuery.value = nextQuery;
      searchDebounceTimer = null;
    }, SEARCH_DEBOUNCE_MS );
  } );

  onScopeDispose( () => {
    if ( searchDebounceTimer !== null ) {
      clearTimeout( searchDebounceTimer );
      searchDebounceTimer = null;
    }
  } );

  const isSearchPending = computed<boolean>( () => {
    return searchQuery.value.trim() !== debouncedSearchQuery.value.trim();
  } );

  const statusTab = ref<StatusTabValue>( 'all' );
  const selectedCategoryIds = ref<number[]>( [] );
  const selectedSubCategoryIds = ref<number[]>( [] );
  const selectedStockStatuses = ref<ProductStockStatus[]>( [] );
  const onlyOnSale = ref<boolean>( false );

  // Sorting state
  const sortBy = ref<ProductSortColumn>( 'updatedAt' );
  const sortDirection = ref<ProductSortDirection>( 'desc' );

  // Column visibility state (persisted in localStorage)
  const storedColumns = usePersistedState<Partial<Record<ToggleableColumnKey, boolean>>>(
    'sf_admin_products_visible_columns',
    { ...DEFAULT_VISIBLE_COLUMNS }
  );

  const visibleColumns = computed<Record<ToggleableColumnKey, boolean>>( () => ( {
    ...DEFAULT_VISIBLE_COLUMNS,
    ...( storedColumns.value && typeof storedColumns.value === 'object' ? storedColumns.value : {} )
  } ) );

  // Pagination state (page size persisted in localStorage)
  const page = ref<number>( 1 );
  const pageSize = usePersistedState<PageSizeOption>( 'sf_admin_products_page_size', 10 );
  if ( !PAGE_SIZE_OPTIONS.includes( pageSize.value ) ) {
    pageSize.value = 10;
  }

  // Cross-page selection state + preview item cache
  const selectedIds = ref<Set<number>>( new Set() );
  const selectAllMatching = ref<boolean>( false );
  const excludedIds = ref<Set<number>>( new Set() );
  const selectedItemsCache = ref<Map<number, ProductListItemDto>>( new Map() );

  let latestProductsRequestId = 0;
  let appliedFilters: ProductListFilterParams = {};
  let suppressNextPageWatch = false;

  const setPageWithoutRefetch = ( nextPage: number ) => {
    if ( page.value === nextPage ) {
      return;
    }
    suppressNextPageWatch = true;
    page.value = nextPage;
  };

  const getCategoryById = ( id: number ): CategoryDto | undefined => {
    return categories.value.find( ( cat ) => cat.id === id );
  };

  const getSubCategoryById = ( subId: number ): { category: CategoryDto; subName: string } | undefined => {
    for ( const category of categories.value ) {
      const found = category.subCategories.find( ( sub ) => sub.id === subId );
      if ( found ) {
        return { category, subName: found.name };
      }
    }

    return undefined;
  };

  const buildFilterParams = (): ProductListFilterParams => {
    const trimmedSearch = debouncedSearchQuery.value.trim();
    return {
      ...( trimmedSearch ? { search: trimmedSearch } : {} ),
      ...( statusTab.value !== 'all' ? { status: statusTab.value } : {} ),
      ...( selectedCategoryIds.value.length > 0 ? { categoryIds: [ ...selectedCategoryIds.value ] } : {} ),
      ...( selectedSubCategoryIds.value.length > 0 ? { subCategoryIds: [ ...selectedSubCategoryIds.value ] } : {} ),
      ...( selectedStockStatuses.value.length > 0 ? { stockStatuses: [ ...selectedStockStatuses.value ] } : {} ),
      ...( onlyOnSale.value ? { onlyOnSale: true } : {} )
    };
  };

  const loadCategories = async (): Promise<boolean> => {
    try {
      categories.value = await fetchCategoriesApi();
      return true;
    } catch {
      return false;
    }
  };

  const loadProducts = async ( options?: { clearOnError?: boolean } ): Promise<boolean> => {
    const requestId = ++latestProductsRequestId;
    const requestedFilters = buildFilterParams();
    isLoading.value = true;

    try {
      const response = await fetchProductsApi( {
        ...requestedFilters,
        sortBy: sortBy.value,
        sortDirection: sortDirection.value,
        page: page.value,
        pageSize: pageSize.value
      } );

      if ( requestId !== latestProductsRequestId ) {
        return true;
      }

      appliedFilters = requestedFilters;
      if ( selectAllMatching.value && response.total !== totalFiltered.value ) {
        clearSelection();
      }

      products.value = response.items;
      totalFiltered.value = response.total;
      statusCounts.value = response.statusCounts;
      kpiStats.value = response.kpi;
      setPageWithoutRefetch( response.page );

      const nextCache = new Map( selectedItemsCache.value );
      for ( const item of response.items ) {
        if ( selectAllMatching.value ) {
          if ( !excludedIds.value.has( item.id ) && ( nextCache.has( item.id ) || nextCache.size < 10 ) ) {
            nextCache.set( item.id, item );
          }
        } else if ( selectedIds.value.has( item.id ) ) {
          nextCache.set( item.id, item );
        }
      }
      selectedItemsCache.value = nextCache;

      return true;
    } catch {
      if ( requestId !== latestProductsRequestId ) {
        return true;
      }

      if ( options?.clearOnError ) {
        products.value = [];
        totalFiltered.value = 0;
        clearSelection();
      }

      return false;
    } finally {
      if ( requestId === latestProductsRequestId ) {
        isLoading.value = false;
      }
    }
  };

  const pageRangeStart = computed<number>( () => {
    if ( totalFiltered.value === 0 ) {
      return 0;
    }

    return ( page.value - 1 ) * pageSize.value + 1;
  } );

  const pageRangeEnd = computed<number>( () => {
    if ( totalFiltered.value === 0 ) {
      return 0;
    }

    return Math.min( totalFiltered.value, page.value * pageSize.value );
  } );

  const activeKpiKey = computed<KpiFilterKey | null>( () => {
    const noExtraFilters = (
      debouncedSearchQuery.value.trim().length === 0
      && statusTab.value === 'all'
      && selectedCategoryIds.value.length === 0
      && selectedSubCategoryIds.value.length === 0
    );

    if ( !noExtraFilters ) {
      return null;
    }

    if ( onlyOnSale.value && selectedStockStatuses.value.length === 0 ) {
      return 'on_sale';
    }

    if ( !onlyOnSale.value && selectedStockStatuses.value.length === 1 ) {
      if ( selectedStockStatuses.value[ 0 ] === 'low_stock' ) {
        return 'low_stock';
      }

      if ( selectedStockStatuses.value[ 0 ] === 'out_of_stock' ) {
        return 'out_of_stock';
      }
    }

    if ( !onlyOnSale.value && selectedStockStatuses.value.length === 0 ) {
      return 'all';
    }

    return null;
  } );

  const columnOptions = computed<TableColumnOption<ToggleableColumnKey>[]>( () => {
    return COLUMN_DEFINITIONS.map( ( col ) => ( {
      key: col.key,
      label: col.label,
      visible: visibleColumns.value[ col.key ],
      defaultVisible: DEFAULT_VISIBLE_COLUMNS[ col.key ]
    } ) );
  } );

  const activeFilterChips = computed<ActiveFilterChip[]>( () => {
    const chips: ActiveFilterChip[] = [];

    if ( statusTab.value !== 'all' ) {
      const currentStatus = statusTab.value;
      chips.push( {
        key: `status-${ currentStatus }`,
        label: `Status: ${ PRODUCT_STATUS_META[ currentStatus ].label }`,
        onRemove: () => {
          statusTab.value = 'all';
        }
      } );
    }

    for ( const categoryId of selectedCategoryIds.value ) {
      const category = getCategoryById( categoryId );
      chips.push( {
        key: `cat-${ categoryId }`,
        label: `Categoria: ${ category?.name ?? `#${ categoryId }` }`,
        onRemove: () => toggleCategory( categoryId )
      } );
    }

    for ( const subId of selectedSubCategoryIds.value ) {
      const located = getSubCategoryById( subId );
      chips.push( {
        key: `sub-${ subId }`,
        label: located ? `${ located.category.name } › ${ located.subName }` : `Subcategoria #${ subId }`,
        onRemove: () => toggleSubCategory( subId )
      } );
    }

    for ( const stockStatus of selectedStockStatuses.value ) {
      chips.push( {
        key: `stock-${ stockStatus }`,
        label: `Estoque: ${ STOCK_STATUS_META[ stockStatus ].label }`,
        onRemove: () => toggleStockStatus( stockStatus )
      } );
    }

    if ( onlyOnSale.value ) {
      chips.push( {
        key: 'only-on-sale',
        label: 'Somente em promoção',
        onRemove: () => {
          onlyOnSale.value = false;
        }
      } );
    }

    return chips;
  } );

  const hasActiveFilters = computed<boolean>( () => {
    return activeFilterChips.value.length > 0 || debouncedSearchQuery.value.trim().length > 0;
  } );

  // Selection helpers
  const isRowSelected = ( id: number ): boolean => {
    if ( selectAllMatching.value ) {
      return !excludedIds.value.has( id );
    }

    return selectedIds.value.has( id );
  };

  const selectedCount = computed<number>( () => {
    if ( selectAllMatching.value ) {
      return Math.max( 0, totalFiltered.value - excludedIds.value.size );
    }

    return selectedIds.value.size;
  } );

  const previewProducts = computed<ProductListItemDto[]>( () => {
    const result: ProductListItemDto[] = [];
    const seen = new Set<number>();

    const pushIfEligible = ( item: ProductListItemDto ) => {
      if ( seen.has( item.id ) || !isRowSelected( item.id ) ) {
        return;
      }
      seen.add( item.id );
      result.push( item );
    };

    for ( const item of products.value ) {
      pushIfEligible( item );
      if ( result.length >= 3 ) {
        return result;
      }
    }

    for ( const item of selectedItemsCache.value.values() ) {
      pushIfEligible( item );
      if ( result.length >= 3 ) {
        return result;
      }
    }

    return result;
  } );

  const pageSelectionState = computed<boolean | 'indeterminate'>( () => {
    if ( products.value.length === 0 ) {
      return false;
    }

    let checkedCount = 0;
    for ( const product of products.value ) {
      if ( isRowSelected( product.id ) ) {
        checkedCount += 1;
      }
    }

    if ( checkedCount === 0 ) {
      return false;
    }

    if ( checkedCount === products.value.length ) {
      return true;
    }

    return 'indeterminate';
  } );

  const showSelectAllBanner = computed<boolean>( () => {
    return (
      products.value.length > 0
      && pageSelectionState.value === true
      && ( selectAllMatching.value || totalFiltered.value > products.value.length )
    );
  } );

  const clearSelection = () => {
    selectAllMatching.value = false;
    selectedIds.value = new Set();
    excludedIds.value = new Set();
    selectedItemsCache.value = new Map();
  };

  const toggleRow = ( id: number ) => {
    const pageItem = products.value.find( ( item ) => item.id === id );

    if ( selectAllMatching.value ) {
      const next = new Set( excludedIds.value );
      if ( next.has( id ) ) {
        next.delete( id );
        if ( pageItem ) {
          const nextCache = new Map( selectedItemsCache.value );
          if ( nextCache.has( id ) || nextCache.size < 10 ) {
            nextCache.set( id, pageItem );
            selectedItemsCache.value = nextCache;
          }
        }
      } else {
        next.add( id );
      }

      if ( next.size >= totalFiltered.value ) {
        clearSelection();
        return;
      }

      excludedIds.value = next;
      return;
    }

    const next = new Set( selectedIds.value );
    const nextCache = new Map( selectedItemsCache.value );
    if ( next.has( id ) ) {
      next.delete( id );
      nextCache.delete( id );
    } else {
      next.add( id );
      if ( pageItem ) {
        nextCache.set( id, pageItem );
      }
    }
    selectedIds.value = next;
    selectedItemsCache.value = nextCache;
  };

  const toggleCurrentPage = () => {
    if ( products.value.length === 0 ) {
      return;
    }

    const shouldSelectAllOnPage = pageSelectionState.value !== true;

    if ( selectAllMatching.value ) {
      const nextExcluded = new Set( excludedIds.value );
      const nextCache = new Map( selectedItemsCache.value );

      for ( const product of products.value ) {
        if ( shouldSelectAllOnPage ) {
          nextExcluded.delete( product.id );
          if ( nextCache.has( product.id ) || nextCache.size < 10 ) {
            nextCache.set( product.id, product );
          }
        } else {
          nextExcluded.add( product.id );
        }
      }

      if ( nextExcluded.size >= totalFiltered.value ) {
        clearSelection();
      } else {
        excludedIds.value = nextExcluded;
        selectedItemsCache.value = nextCache;
      }
      return;
    }

    const nextSelected = new Set( selectedIds.value );
    const nextCache = new Map( selectedItemsCache.value );
    for ( const product of products.value ) {
      if ( shouldSelectAllOnPage ) {
        nextSelected.add( product.id );
        nextCache.set( product.id, product );
      } else {
        nextSelected.delete( product.id );
        nextCache.delete( product.id );
      }
    }
    selectedIds.value = nextSelected;
    selectedItemsCache.value = nextCache;
  };

  const selectAllFiltered = () => {
    selectAllMatching.value = true;
    excludedIds.value = new Set();
    selectedIds.value = new Set();
    const nextCache = new Map<number, ProductListItemDto>();
    for ( const item of products.value.slice( 0, 10 ) ) {
      nextCache.set( item.id, item );
    }
    selectedItemsCache.value = nextCache;
  };

  // Filter & sort actions
  const toggleCategory = ( categoryId: number ) => {
    if ( selectedCategoryIds.value.includes( categoryId ) ) {
      selectedCategoryIds.value = selectedCategoryIds.value.filter( ( id ) => id !== categoryId );
      const category = getCategoryById( categoryId );
      if ( category && category.subCategories.length > 0 ) {
        const subIdSet = new Set( category.subCategories.map( ( sub ) => sub.id ) );
        selectedSubCategoryIds.value = selectedSubCategoryIds.value.filter( ( id ) => !subIdSet.has( id ) );
      }
    } else {
      selectedCategoryIds.value = [ ...selectedCategoryIds.value, categoryId ];
    }
  };

  const toggleSubCategory = ( subCategoryId: number ) => {
    if ( selectedSubCategoryIds.value.includes( subCategoryId ) ) {
      selectedSubCategoryIds.value = selectedSubCategoryIds.value.filter( ( id ) => id !== subCategoryId );
    } else {
      selectedSubCategoryIds.value = [ ...selectedSubCategoryIds.value, subCategoryId ];
    }
  };

  const clearCategories = () => {
    selectedCategoryIds.value = [];
    selectedSubCategoryIds.value = [];
  };

  const toggleStockStatus = ( status: ProductStockStatus ) => {
    if ( selectedStockStatuses.value.includes( status ) ) {
      selectedStockStatuses.value = selectedStockStatuses.value.filter( ( item ) => item !== status );
    } else {
      selectedStockStatuses.value = [ ...selectedStockStatuses.value, status ];
    }
  };

  const clearAllFilters = () => {
    searchQuery.value = '';
    debouncedSearchQuery.value = '';
    statusTab.value = 'all';
    selectedCategoryIds.value = [];
    selectedSubCategoryIds.value = [];
    selectedStockStatuses.value = [];
    onlyOnSale.value = false;
  };

  const toggleKpiFilter = ( key: KpiFilterKey ) => {
    const wasActive = activeKpiKey.value === key;
    clearAllFilters();

    if ( wasActive || key === 'all' ) {
      return;
    }

    if ( key === 'on_sale' ) {
      onlyOnSale.value = true;
    } else if ( key === 'low_stock' ) {
      selectedStockStatuses.value = [ 'low_stock' ];
    } else if ( key === 'out_of_stock' ) {
      selectedStockStatuses.value = [ 'out_of_stock' ];
    }
  };

  const toggleSort = ( column: ProductSortColumn ) => {
    if ( sortBy.value === column ) {
      sortDirection.value = sortDirection.value === 'asc' ? 'desc' : 'asc';
    } else {
      sortBy.value = column;
      sortDirection.value = column === 'name' || column === 'status' ? 'asc' : 'desc';
    }
  };

  const toggleColumnVisibility = ( key: ToggleableColumnKey ) => {
    storedColumns.value = {
      ...visibleColumns.value,
      [ key ]: !visibleColumns.value[ key ]
    };
  };

  const resetVisibleColumns = () => {
    storedColumns.value = { ...DEFAULT_VISIBLE_COLUMNS };
  };

  // Keep server list synchronized with filter, sort, and pagination changes
  watch(
    [
      debouncedSearchQuery,
      statusTab,
      selectedCategoryIds,
      selectedSubCategoryIds,
      selectedStockStatuses,
      onlyOnSale
    ],
    () => {
      setPageWithoutRefetch( 1 );
      clearSelection();
      void loadProducts( { clearOnError: true } );
    }
  );

  watch( [ sortBy, sortDirection, pageSize ], () => {
    setPageWithoutRefetch( 1 );
    void loadProducts();
  } );

  watch( page, () => {
    if ( suppressNextPageWatch ) {
      suppressNextPageWatch = false;
      return;
    }
    void loadProducts();
  } );

  const buildBulkSelection = (): ProductBulkSelection => {
    if ( selectAllMatching.value ) {
      return {
        mode: 'filtered',
        filters: appliedFilters,
        ...( excludedIds.value.size > 0 ? { excludedIds: Array.from( excludedIds.value ) } : {} )
      };
    }

    return {
      mode: 'ids',
      ids: Array.from( selectedIds.value )
    };
  };

  // Single-product mutations
  const runSingleMutation = async <T>(
    action: () => Promise<T>,
    fallbackError: string,
    options?: { mapConflictAsSku?: boolean }
  ): Promise<ProductMutationResult<T>> => {
    if ( isMutating.value ) {
      return { ok: false, errorMessage: 'Outra operação está em andamento.' };
    }

    isMutating.value = true;
    try {
      const data = await action();
      if ( selectAllMatching.value ) {
        clearSelection();
      }
      const refreshed = await loadProducts();
      return { ok: true, data, refreshFailed: !refreshed };
    } catch ( error ) {
      if ( options?.mapConflictAsSku && axios.isAxiosError( error ) && error.response?.status === 409 ) {
        return {
          ok: false,
          errorMessage: 'Já existe outro produto ou variação com este SKU.',
          isSkuConflict: true
        };
      }
      return { ok: false, errorMessage: extractApiErrorMessage( error, fallbackError ) };
    } finally {
      isMutating.value = false;
    }
  };

  const duplicateProduct = ( id: number ) => {
    return runSingleMutation(
      () => duplicateProductApi( id ),
      'Não foi possível duplicar o produto.'
    );
  };

  const updateProductStatus = ( id: number, status: ProductStatus ) => {
    return runSingleMutation(
      () => updateProductStatusApi( id, { status } ),
      'Não foi possível atualizar o status do produto.'
    );
  };

  const quickUpdateProduct = ( id: number, payload: QuickUpdateProductRequest ) => {
    return runSingleMutation(
      () => quickUpdateProductApi( id, payload ),
      'Não foi possível atualizar o produto.',
      { mapConflictAsSku: true }
    );
  };

  const deleteProduct = ( id: number ) => {
    return runSingleMutation(
      async () => {
        await deleteProductApi( id );

        if ( selectedIds.value.has( id ) ) {
          const next = new Set( selectedIds.value );
          next.delete( id );
          selectedIds.value = next;
        }

        if ( excludedIds.value.has( id ) ) {
          const next = new Set( excludedIds.value );
          next.delete( id );
          excludedIds.value = next;
        }

        if ( selectedItemsCache.value.has( id ) ) {
          const nextCache = new Map( selectedItemsCache.value );
          nextCache.delete( id );
          selectedItemsCache.value = nextCache;
        }
      },
      'Não foi possível excluir o produto.'
    );
  };

  // Bulk mutations
  const runBulkMutation = async (
    action: ( selection: ProductBulkSelection ) => Promise<{ affectedCount: number }>,
    fallbackError: string
  ): Promise<ProductMutationResult<number>> => {
    if ( selectedCount.value === 0 || isMutating.value ) {
      return { ok: false, errorMessage: fallbackError };
    }

    isMutating.value = true;
    try {
      const { affectedCount } = await action( buildBulkSelection() );
      clearSelection();
      const refreshed = await loadProducts();
      return { ok: true, data: affectedCount, refreshFailed: !refreshed };
    } catch ( error ) {
      return { ok: false, errorMessage: extractApiErrorMessage( error, fallbackError ) };
    } finally {
      isMutating.value = false;
    }
  };

  const bulkUpdateStatus = ( status: ProductStatus ) => {
    return runBulkMutation(
      ( selection ) => bulkUpdateProductStatusApi( { selection, status } ),
      'Não foi possível atualizar o status dos produtos.'
    );
  };

  const bulkUpdatePrice = ( mode: ProductBulkPriceMode, value: number ) => {
    return runBulkMutation(
      ( selection ) => bulkUpdateProductPriceApi( { selection, mode, value } ),
      'Não foi possível atualizar os preços dos produtos.'
    );
  };

  const bulkUpdatePromotion = ( mode: ProductBulkPromotionMode, discountPercent?: number ) => {
    return runBulkMutation(
      ( selection ) => bulkUpdateProductPromotionApi( {
        selection,
        mode,
        ...( mode === 'apply-percent' ? { discountPercent } : {} )
      } ),
      'Não foi possível atualizar as promoções dos produtos.'
    );
  };

  const bulkUpdateStock = ( mode: ProductBulkStockMode, value?: number ) => {
    return runBulkMutation(
      ( selection ) => bulkUpdateProductStockApi( {
        selection,
        mode,
        ...( mode !== 'out-of-stock' && mode !== 'untracked' ? { value } : {} )
      } ),
      'Não foi possível atualizar o estoque dos produtos.'
    );
  };

  const bulkUpdateCategory = ( categoryId: number, subCategoryId: number | null ) => {
    return runBulkMutation(
      ( selection ) => bulkUpdateProductCategoryApi( { selection, categoryId, subCategoryId } ),
      'Não foi possível atualizar a categoria dos produtos.'
    );
  };

  const bulkDelete = () => {
    return runBulkMutation(
      ( selection ) => bulkDeleteProductsApi( { selection } ),
      'Não foi possível excluir os produtos selecionados.'
    );
  };

  return { products, categories, isLoading, isMutating, loadCategories, loadProducts, searchQuery, isSearchPending, statusTab, selectedCategoryIds, selectedSubCategoryIds, selectedStockStatuses, onlyOnSale, statusCounts, kpiStats, activeKpiKey, activeFilterChips, hasActiveFilters, sortBy, sortDirection, visibleColumns, columnOptions, page, pageSize, totalFiltered, pageRangeStart, pageRangeEnd, selectedCount, previewProducts, selectAllMatching, pageSelectionState, showSelectAllBanner, isRowSelected, toggleRow, toggleCurrentPage, selectAllFiltered, clearSelection, toggleCategory, toggleSubCategory, clearCategories, toggleStockStatus, toggleKpiFilter, clearAllFilters, toggleSort, toggleColumnVisibility, resetVisibleColumns, duplicateProduct, updateProductStatus, quickUpdateProduct, deleteProduct, bulkUpdateStatus, bulkUpdatePrice, bulkUpdatePromotion, bulkUpdateStock, bulkUpdateCategory, bulkDelete };
};
