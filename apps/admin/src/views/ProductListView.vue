<template>
  <div class="space-y-6">
    <PageHeader eyebrow="CATÁLOGO & ACERVO" title="Produtos" subtitle="Cadastro, precificação, estoque e organização das peças do catálogo sacro.">
      <template #actions>
        <TableColumnToggle :columns="columnOptions" @toggle="toggleColumnVisibility" @reset="resetVisibleColumns" />

        <Button class="rounded-xl bg-primary text-primary-foreground hover:bg-gold-dark font-semibold shadow-warm-sm btn-sheen cursor-pointer" :as-child="true">
          <RouterLink :to="{ name: 'product-create' }">
            <Plus class="size-4" aria-hidden="true" />
            <span>Novo Produto</span>
          </RouterLink>
        </Button>
      </template>
    </PageHeader>

    <ProductsKpiCards :stats="kpiStats" :active-kpi="activeKpiKey" @select="toggleKpiFilter" />

    <Card class="bg-card/95 border-gold-light/35 shadow-warm-sm py-0 gap-0 overflow-hidden">
      <ProductsToolbar v-model:search-query="searchQuery" :is-search-pending="isSearchPending" :status-tab="statusTab" :status-counts="statusCounts" :categories="categories" :selected-category-ids="selectedCategoryIds" :selected-sub-category-ids="selectedSubCategoryIds" :selected-stock-statuses="selectedStockStatuses" :only-on-sale="onlyOnSale" :active-filter-chips="activeFilterChips" @update:status-tab="statusTab = $event" @update:only-on-sale="onlyOnSale = $event" @toggle-category="toggleCategory" @toggle-sub-category="toggleSubCategory" @clear-categories="clearCategories" @toggle-stock-status="toggleStockStatus" @clear-stock-statuses="selectedStockStatuses = []" @clear-all-filters="clearAllFilters" />

      <ProductsBulkActionBar :selected-count="selectedCount" :page-count="products.length" :total-filtered="totalFiltered" :select-all-matching="selectAllMatching" :show-select-all-banner="showSelectAllBanner" :is-mutating="isMutating" @clear-selection="clearSelection" @select-all-filtered="selectAllFiltered" @bulk-status="handleBulkStatus" @open-price-modal="openBulkModal( 'price' )" @open-promotion-modal="openBulkModal( 'promotion' )" @open-stock-modal="openBulkModal( 'stock' )" @open-category-modal="openBulkModal( 'category' )" @open-delete-modal="openBulkModal( 'delete' )" />

      <ProductsTable :products="products" :sort-by="sortBy" :sort-direction="sortDirection" :visible-columns="visibleColumns" :page-selection-state="pageSelectionState" :is-row-selected="isRowSelected" :has-active-filters="hasActiveFilters" :is-loading="isLoading" :is-mutating="isMutating" @toggle-sort="toggleSort" @toggle-page-selection="toggleCurrentPage" @toggle-row-selection="toggleRow" @view="handleViewProduct" @edit="handleEditProduct" @duplicate="handleDuplicateProduct" @change-status="handleChangeProductStatus" @delete="handleDeleteProduct" @clear-filters="clearAllFilters" />

      <TablePaginationBar :page="page" :page-size="pageSize" :total-items="totalFiltered" :page-range-start="pageRangeStart" :page-range-end="pageRangeEnd" @update:page="page = $event" @update:page-size="pageSize = $event" />
    </Card>

    <ProductQuickEditSheet :open="isQuickViewOpen" :product="quickViewProduct" :categories="categories" :is-submitting="isMutating" :sku-error="quickEditSkuError" @update:open="handleQuickViewOpenChange" @duplicate="handleDuplicateProduct" @save="handleQuickSaveProduct" @clear-sku-error="quickEditSkuError = null" />

    <ProductsBulkDialogs :active-modal="activeBulkModal" :categories="categories" :selected-count="selectedCount" :preview-products="previewProducts" :single-delete-target="singleDeleteTarget" :is-submitting="isMutating" @update:active-modal="activeBulkModal = $event" @confirm-price="handleBulkPrice" @confirm-promotion="handleBulkPromotion" @confirm-stock="handleBulkStock" @confirm-category="handleBulkCategory" @confirm-delete="handleConfirmDelete" />
  </div>
</template>

<script setup lang="ts">
  import { computed, onMounted, ref } from 'vue';
  import { Plus } from '@lucide/vue';
  import { RouterLink, useRouter } from 'vue-router';
  import { toast } from 'vue-sonner';
  import type { ProductBulkPriceMode, ProductBulkPromotionMode, ProductBulkStockMode, ProductListItemDto, ProductStatus, QuickUpdateProductRequest } from '@sagrada-familia/contracts';
  import { Button } from '@sagrada-familia/ui/button';
  import { Card } from '@sagrada-familia/ui/card';
  import PageHeader from '@/components/common/PageHeader.vue';
  import ProductQuickEditSheet from '@/components/products/list/ProductQuickEditSheet.vue';
  import ProductsBulkActionBar from '@/components/products/list/ProductsBulkActionBar.vue';
  import ProductsBulkDialogs, { type BulkModalType } from '@/components/products/list/ProductsBulkDialogs.vue';
  import ProductsKpiCards from '@/components/products/list/ProductsKpiCards.vue';
  import ProductsTable from '@/components/products/list/ProductsTable.vue';
  import ProductsToolbar from '@/components/products/list/ProductsToolbar.vue';
  import TableColumnToggle from '@/components/table/TableColumnToggle.vue';
  import TablePaginationBar from '@/components/table/TablePaginationBar.vue';
  import { useProductsTable } from '@/composables/useProductsTable';
  import { PRODUCT_STATUS_META } from '@/lib/products';

  const router = useRouter();

  const { products, categories, isLoading, isMutating, loadCategories, loadProducts, searchQuery, isSearchPending, statusTab, selectedCategoryIds, selectedSubCategoryIds, selectedStockStatuses, onlyOnSale, statusCounts, kpiStats, activeKpiKey, activeFilterChips, hasActiveFilters, sortBy, sortDirection, visibleColumns, columnOptions, page, pageSize, totalFiltered, pageRangeStart, pageRangeEnd, selectedCount, previewProducts, selectAllMatching, pageSelectionState, showSelectAllBanner, isRowSelected, toggleRow, toggleCurrentPage, selectAllFiltered, clearSelection, toggleCategory, toggleSubCategory, clearCategories, toggleStockStatus, toggleKpiFilter, clearAllFilters, toggleSort, toggleColumnVisibility, resetVisibleColumns, duplicateProduct, updateProductStatus, quickUpdateProduct, deleteProduct, bulkUpdateStatus, bulkUpdatePrice, bulkUpdatePromotion, bulkUpdateStock, bulkUpdateCategory, bulkDelete } = useProductsTable();

  const quickViewProductSnapshot = ref<ProductListItemDto | null>( null );
  const quickEditSkuError = ref<string | null>( null );
  const activeBulkModal = ref<BulkModalType>( null );
  const singleDeleteTarget = ref<ProductListItemDto | null>( null );

  const quickViewProduct = computed<ProductListItemDto | null>( () => {
    const snapshot = quickViewProductSnapshot.value;
    if ( !snapshot ) {
      return null;
    }

    return products.value.find( ( item ) => item.id === snapshot.id ) ?? snapshot;
  } );

  const isQuickViewOpen = computed<boolean>( () => quickViewProduct.value !== null );

  onMounted( async () => {
    const [ categoriesOk, productsOk ] = await Promise.all( [ loadCategories(), loadProducts() ] );
    if ( !productsOk ) {
      toast.error( 'Não foi possível carregar os produtos' );
    } else if ( !categoriesOk ) {
      toast.warning( 'Não foi possível carregar as categorias para os filtros' );
    }
  } );

  const handleQuickViewOpenChange = ( open: boolean ) => {
    if ( !open ) {
      quickViewProductSnapshot.value = null;
      quickEditSkuError.value = null;
    }
  };

  const openBulkModal = ( modal: Exclude<BulkModalType, null> ) => {
    singleDeleteTarget.value = null;
    activeBulkModal.value = modal;
  };

  const handleViewProduct = ( product: ProductListItemDto ) => {
    quickEditSkuError.value = null;
    quickViewProductSnapshot.value = product;
  };

  const handleEditProduct = ( product: ProductListItemDto ) => {
    router.push( { name: 'product-edit', params: { id: String( product.id ) } } );
  };

  const formatProductIdentity = ( product: ProductListItemDto ): string => {
    if ( product.hasVariants ) {
      return `${ product.name } (${ product.variantCount } variações)`;
    }

    return product.sku ? `${ product.name } (${ product.sku })` : product.name;
  };

  const warnRefreshFailed = ( summary: string ) => {
    toast.warning( 'Alteração salva, mas não foi possível atualizar a listagem', {
      description: `${ summary } Recarregue a página para ver os dados mais recentes.`
    } );
  };

  const handleDuplicateProduct = async ( product: ProductListItemDto ) => {
    const result = await duplicateProduct( product.id );
    if ( !result.ok ) {
      toast.error( result.errorMessage );
      return;
    }

    if ( result.refreshFailed ) {
      warnRefreshFailed( formatProductIdentity( result.data ) );
      return;
    }

    toast.success( 'Produto duplicado como rascunho', {
      description: formatProductIdentity( result.data )
    } );
  };

  const handleChangeProductStatus = async ( product: ProductListItemDto, status: ProductStatus ) => {
    const result = await updateProductStatus( product.id, status );
    if ( !result.ok ) {
      toast.error( result.errorMessage );
      return;
    }

    if ( result.refreshFailed ) {
      warnRefreshFailed( result.data.name );
      return;
    }

    toast.success( `Status alterado para ${ PRODUCT_STATUS_META[ status ].label }`, {
      description: result.data.name
    } );
  };

  const handleQuickSaveProduct = async ( productId: number, payload: QuickUpdateProductRequest ) => {
    quickEditSkuError.value = null;
    const result = await quickUpdateProduct( productId, payload );
    if ( !result.ok ) {
      if ( result.isSkuConflict ) {
        quickEditSkuError.value = result.errorMessage;
      }
      toast.error( result.errorMessage );
      return;
    }

    quickViewProductSnapshot.value = null;

    if ( result.refreshFailed ) {
      warnRefreshFailed( formatProductIdentity( result.data ) );
      return;
    }

    toast.success( 'Produto atualizado', {
      description: formatProductIdentity( result.data )
    } );
  };

  const handleDeleteProduct = ( product: ProductListItemDto ) => {
    singleDeleteTarget.value = product;
    activeBulkModal.value = 'delete';
  };

  type BulkActionResult =
    | { ok: true; data: number; refreshFailed?: boolean }
    | { ok: false; errorMessage: string };

  const formatProductCount = ( count: number, singular = 'atualizado', plural = 'atualizados' ): string => {
    return `${ count } ${ count === 1 ? `produto ${ singular }` : `produtos ${ plural }` }`;
  };

  const finishBulkAction = (
    result: BulkActionResult,
    closeModal: boolean,
    successTitle: string,
    description?: string,
    countVerbs: [ string, string ] = [ 'atualizado', 'atualizados' ]
  ) => {
    if ( !result.ok ) {
      toast.error( result.errorMessage );
      return;
    }

    if ( closeModal ) {
      activeBulkModal.value = null;
    }

    const countSummary = `${ formatProductCount( result.data, countVerbs[ 0 ], countVerbs[ 1 ] ) }.`;
    if ( result.refreshFailed ) {
      warnRefreshFailed( countSummary );
      return;
    }

    if ( result.data > 0 ) {
      toast.success( successTitle, {
        description: description ?? countSummary
      } );
    }
  };

  const handleBulkStatus = async ( status: ProductStatus ) => {
    const result = await bulkUpdateStatus( status );
    finishBulkAction( result, false, `Status atualizado para ${ PRODUCT_STATUS_META[ status ].label }` );
  };

  const handleBulkPrice = async ( mode: ProductBulkPriceMode, value: number ) => {
    const result = await bulkUpdatePrice( mode, value );
    finishBulkAction( result, true, 'Preços atualizados em massa' );
  };

  const handleBulkPromotion = async ( mode: ProductBulkPromotionMode, discountPercent?: number ) => {
    const result = await bulkUpdatePromotion( mode, discountPercent );
    const successTitle = mode === 'remove'
      ? 'Promoções removidas'
      : `Desconto de ${ discountPercent ?? 0 }% aplicado`;
    finishBulkAction( result, true, successTitle );
  };

  const handleBulkStock = async ( mode: ProductBulkStockMode, value?: number ) => {
    const result = await bulkUpdateStock( mode, value );
    finishBulkAction( result, true, 'Estoque atualizado em massa' );
  };

  const handleBulkCategory = async ( categoryId: number, subCategoryId: number | null ) => {
    const result = await bulkUpdateCategory( categoryId, subCategoryId );
    const cat = categories.value.find( ( item ) => item.id === categoryId );
    const sub = subCategoryId !== null ? cat?.subCategories.find( ( item ) => item.id === subCategoryId ) : undefined;
    const catLabel = cat?.name ?? `#${ categoryId }`;
    const countLabel = result.ok ? formatProductCount( result.data, 'movido', 'movidos' ) : '';

    finishBulkAction(
      result,
      true,
      'Categoria atualizada em massa',
      `${ countLabel } para ${ sub ? `${ catLabel } › ${ sub.name }` : catLabel }.`,
      [ 'movido', 'movidos' ]
    );
  };

  const handleConfirmDelete = async () => {
    if ( singleDeleteTarget.value ) {
      const target = singleDeleteTarget.value;
      const result = await deleteProduct( target.id );
      if ( !result.ok ) {
        toast.error( result.errorMessage );
        return;
      }

      singleDeleteTarget.value = null;
      activeBulkModal.value = null;
      if ( quickViewProductSnapshot.value?.id === target.id ) {
        quickViewProductSnapshot.value = null;
      }

      if ( result.refreshFailed ) {
        warnRefreshFailed( formatProductIdentity( target ) );
        return;
      }

      toast.success( 'Produto removido da listagem', {
        description: formatProductIdentity( target )
      } );
      return;
    }

    const result = await bulkDelete();
    finishBulkAction( result, true, 'Produtos removidos da listagem', undefined, [ 'excluído', 'excluídos' ] );
  };
</script>
