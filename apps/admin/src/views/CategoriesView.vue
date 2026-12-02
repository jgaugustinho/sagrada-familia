<template>
  <div class="space-y-6">
    <PageHeader eyebrow="ESTRUTURA DA LOJA" title="Categorias" subtitle="Organização hierárquica de categorias, subcategorias, textos editoriais e imagens do mega menu." />

    <!-- Split Two-Column Workspace (Form Left, Searchable Tree Table Right) -->
    <div class="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
      <div class="xl:col-span-5 xl:sticky xl:top-20" ref="formColumnRef">
        <CategoryFormCard :mode="mode" :form="form" :is-slug-manual="isSlugManual" :is-top-level="isTopLevel" :can-change-parent="canChangeParentToSubCategory" :parent-options="availableParentOptions" :parent-category="selectedParentCategory" :errors="validationErrors" @update:field="handleFieldUpdate" @update-slug-manual="updateSlugManual" @regenerate-slug="regenerateSlug" @submit="handleSubmit" @reset-form="startCreateCategory" @cancel-edit="cancelEdit" />
      </div>

      <div class="xl:col-span-7 min-w-0">
        <Card class="bg-card/95 border-gold-light/35 shadow-warm-sm py-0 gap-0 overflow-hidden">
          <CategoriesToolbar :search-query="searchQuery" :total-filtered="totalFiltered" :has-expandable-categories="hasExpandableCategories" :are-all-expanded="areAllExpanded" @update:search-query="searchQuery = $event" @toggle-expand-all="toggleExpandAll" />

          <CategoriesBulkActionBar :selected-count="selectedCount" :page-count="paginatedEntries.length" :total-filtered="totalFiltered" :select-all-matching="selectAllMatching" :show-select-all-banner="showSelectAllBanner" @clear-selection="clearSelection" @select-all-filtered="selectAllFiltered" @open-delete-modal="openBulkDelete" />

          <CategoriesTable :entries="paginatedEntries" :has-search-query="searchQuery.trim().length > 0" :editing-target="editingTarget" :page-selection-state="pageSelectionState" :is-category-expanded="isCategoryExpanded" :is-category-selected="isCategorySelected" :is-sub-category-selected="isSubCategorySelected" :get-category-product-count="getCategoryProductCount" :get-sub-category-product-count="getSubCategoryProductCount" @toggle-expand="toggleExpand" @toggle-page-selection="togglePageSelection" @toggle-category-selection="toggleCategorySelection" @toggle-sub-category-selection="toggleSubCategorySelection" @edit-category="handleEditCategory" @edit-sub-category="handleEditSubCategory" @create-sub-category="handleCreateSubCategory" @delete-category="openSingleCategoryDelete" @delete-sub-category="openSingleSubCategoryDelete" @clear-search="searchQuery = ''" />

          <TablePaginationBar singular-label="categoria" item-label="categorias" :page="page" :page-size="pageSize" :total-items="totalFiltered" :page-range-start="pageRangeStart" :page-range-end="pageRangeEnd" @update:page="page = $event" @update:page-size="pageSize = $event" />
        </Card>
      </div>
    </div>

    <CategoryDeleteDialog :open="deleteDialogOpen" :impact="deleteImpact" @update:open="deleteDialogOpen = $event" @confirm="handleConfirmDelete" />
  </div>
</template>

<script setup lang="ts">
  import { ref } from 'vue';
  import { toast } from 'vue-sonner';
  import { Card } from '@sagrada-familia/ui/card';
  import CategoriesBulkActionBar from '@/components/categories/CategoriesBulkActionBar.vue';
  import CategoriesTable from '@/components/categories/CategoriesTable.vue';
  import CategoriesToolbar from '@/components/categories/CategoriesToolbar.vue';
  import CategoryDeleteDialog from '@/components/categories/CategoryDeleteDialog.vue';
  import CategoryFormCard from '@/components/categories/CategoryFormCard.vue';
  import PageHeader from '@/components/common/PageHeader.vue';
  import TablePaginationBar from '@/components/table/TablePaginationBar.vue';
  import type { CategoryReassignmentTarget } from '@/composables/useCatalogStore';
  import { useCategoriesPage, type CategoryFormState } from '@/composables/useCategoriesPage';
  import type { AdminCategory, AdminSubCategory } from '@/data/categories';

  const formColumnRef = ref<HTMLElement | null>( null );

  const { mode, editingTarget, form, isSlugManual, validationErrors, isTopLevel, selectedParentCategory, canChangeParentToSubCategory, availableParentOptions, searchQuery, paginatedEntries, totalFiltered, page, pageSize, pageRangeStart, pageRangeEnd, hasExpandableCategories, areAllExpanded, selectedCount, pageSelectionState, selectAllMatching, showSelectAllBanner, deleteDialogOpen, deleteImpact, startCreateCategory, startCreateSubCategory, startEditCategory, startEditSubCategory, cancelEdit, updateSlugManual, regenerateSlug, submitForm, isCategoryExpanded, toggleExpand, toggleExpandAll, isCategorySelected, isSubCategorySelected, toggleCategorySelection, toggleSubCategorySelection, togglePageSelection, selectAllFiltered, clearSelection, openSingleCategoryDelete, openSingleSubCategoryDelete, openBulkDelete, confirmDelete, getCategoryProductCount, getSubCategoryProductCount } = useCategoriesPage();

  const scrollFormIntoViewIfCompact = () => {
    if ( window.innerWidth < 1280 && formColumnRef.value ) {
      formColumnRef.value.scrollIntoView( { behavior: 'smooth', block: 'start' } );
    }
  };

  const handleFieldUpdate = ( field: keyof CategoryFormState, value: string | null ) => {
    if ( field === 'parentId' ) {
      form.parentId = value;
      return;
    }

    form[ field ] = value ?? '';
  };

  const handleEditCategory = ( category: AdminCategory ) => {
    startEditCategory( category );
    scrollFormIntoViewIfCompact();
  };

  const handleEditSubCategory = ( parent: AdminCategory, sub: AdminSubCategory ) => {
    startEditSubCategory( parent, sub );
    scrollFormIntoViewIfCompact();
  };

  const handleCreateSubCategory = ( parentId: string ) => {
    startCreateSubCategory( parentId );
    scrollFormIntoViewIfCompact();
  };

  const handleSubmit = () => {
    const result = submitForm();
    if ( !result.ok ) {
      toast.error( 'Revise os campos obrigatórios antes de salvar' );
      return;
    }

    if ( result.action === 'created-category' ) {
      toast.success( 'Categoria criada', { description: result.itemName } );
    } else if ( result.action === 'created-subcategory' ) {
      toast.success( 'Subcategoria criada', { description: `${ result.parentName } › ${ result.itemName }` } );
    } else if ( result.action === 'updated-category' ) {
      toast.success( 'Categoria atualizada', { description: result.itemName } );
    } else if ( result.action === 'updated-subcategory' ) {
      toast.success( 'Subcategoria atualizada', { description: `${ result.parentName } › ${ result.itemName }` } );
    } else if ( result.action === 'promoted' ) {
      toast.success( 'Subcategoria promovida a categoria principal', { description: result.itemName } );
    } else if ( result.action === 'demoted' ) {
      toast.success( 'Categoria convertida em subcategoria', { description: `${ result.parentName } › ${ result.itemName }` } );
    }
  };

  const handleConfirmDelete = ( reassignment?: CategoryReassignmentTarget ) => {
    const result = confirmDelete( reassignment );
    if ( !result ) {
      return;
    }

    const parts: string[] = [];
    if ( result.deletedCategoriesCount > 0 ) {
      parts.push( `${ result.deletedCategoriesCount } ${ result.deletedCategoriesCount === 1 ? 'categoria' : 'categorias' }` );
    }
    if ( result.deletedSubCategoriesCount > 0 ) {
      parts.push( `${ result.deletedSubCategoriesCount } ${ result.deletedSubCategoriesCount === 1 ? 'subcategoria' : 'subcategorias' }` );
    }
    if ( result.reassignedProductsCount > 0 ) {
      parts.push( `${ result.reassignedProductsCount } ${ result.reassignedProductsCount === 1 ? 'produto reatribuído' : 'produtos reatribuídos' }` );
    }

    toast.success( 'Exclusão concluída', {
      description: parts.join( ' • ' )
    } );
  };
</script>
