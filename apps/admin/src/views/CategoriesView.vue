<template>
  <div class="space-y-6">
    <PageHeader eyebrow="ESTRUTURA DA LOJA" title="Categorias" subtitle="Organização hierárquica de categorias, subcategorias e textos editoriais da vitrine." />

    <!-- Split Two-Column Workspace (Form Left, Searchable Tree Table Right) -->
    <div class="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
      <div class="xl:col-span-5 xl:sticky xl:top-20" ref="formColumnRef">
        <CategoryFormCard :mode="mode" :form="form" :is-slug-manual="isSlugManual" :is-top-level="isTopLevel" :can-change-parent="canChangeParentToSubCategory" :parent-options="availableParentOptions" :parent-category="selectedParentCategory" :errors="validationErrors" :is-submitting="isSubmitting" @update:field="handleFieldUpdate" @update-slug-manual="updateSlugManual" @regenerate-slug="regenerateSlug" @submit="handleSubmit" @reset-form="startCreateCategory" @cancel-edit="cancelEdit" />
      </div>

      <div class="xl:col-span-7 min-w-0">
        <Card class="bg-card/95 border-gold-light/35 shadow-warm-sm py-0 gap-0 overflow-hidden">
          <CategoriesToolbar v-model:search-query="searchQuery" :total-filtered="totalFiltered" :has-expandable-categories="hasExpandableCategories" :are-all-expanded="areAllExpanded" @toggle-expand-all="toggleExpandAll" />

          <CategoriesBulkActionBar :selected-count="selectedCount" :page-count="paginatedEntries.length" :total-filtered="totalFiltered" :select-all-matching="selectAllMatching" :show-select-all-banner="showSelectAllBanner" @clear-selection="clearSelection" @select-all-filtered="selectAllFiltered" @open-delete-modal="handleOpenBulkDelete" />

          <CategoriesTable :entries="paginatedEntries" :has-search-query="searchQuery.trim().length > 0" :editing-target="editingTarget" :page-selection-state="pageSelectionState" :is-loading="isLoading" :is-category-expanded="isCategoryExpanded" :is-category-selected="isCategorySelected" :is-sub-category-selected="isSubCategorySelected" @toggle-expand="toggleExpand" @toggle-page-selection="togglePageSelection" @toggle-category-selection="toggleCategorySelection" @toggle-sub-category-selection="toggleSubCategorySelection" @edit-category="handleEditCategory" @edit-sub-category="handleEditSubCategory" @create-sub-category="handleCreateSubCategory" @delete-category="handleOpenSingleCategoryDelete" @delete-sub-category="handleOpenSingleSubCategoryDelete" @clear-search="searchQuery = ''" />

          <TablePaginationBar singular-label="categoria" item-label="categorias" :page="page" :page-size="pageSize" :total-items="totalFiltered" :page-range-start="pageRangeStart" :page-range-end="pageRangeEnd" @update:page="page = $event" @update:page-size="pageSize = $event" />
        </Card>
      </div>
    </div>

    <CategoryDeleteDialog :open="deleteDialogOpen" :impact="deleteImpact" :is-loading="isAnalyzingDelete" :is-deleting="isDeleting" @update:open="deleteDialogOpen = $event" @confirm="handleConfirmDelete" />
  </div>
</template>

<script setup lang="ts">
  import { onMounted, ref } from 'vue';
  import { toast } from 'vue-sonner';
  import type { CategoryDto, SubCategoryDto } from '@sagrada-familia/contracts';
  import { Card } from '@sagrada-familia/ui/card';
  import CategoriesBulkActionBar from '@/components/categories/CategoriesBulkActionBar.vue';
  import CategoriesTable from '@/components/categories/CategoriesTable.vue';
  import CategoriesToolbar from '@/components/categories/CategoriesToolbar.vue';
  import CategoryDeleteDialog from '@/components/categories/CategoryDeleteDialog.vue';
  import CategoryFormCard from '@/components/categories/CategoryFormCard.vue';
  import PageHeader from '@/components/common/PageHeader.vue';
  import TablePaginationBar from '@/components/table/TablePaginationBar.vue';
  import { useCategoriesPage, type CategoryFormState } from '@/composables/useCategoriesPage';

  const formColumnRef = ref<HTMLElement | null>( null );

  const { isLoading, isSubmitting, isAnalyzingDelete, isDeleting, loadCategories, mode, editingTarget, form, isSlugManual, validationErrors, isTopLevel, selectedParentCategory, canChangeParentToSubCategory, availableParentOptions, searchQuery, paginatedEntries, totalFiltered, page, pageSize, pageRangeStart, pageRangeEnd, hasExpandableCategories, areAllExpanded, selectedCount, pageSelectionState, selectAllMatching, showSelectAllBanner, deleteDialogOpen, deleteImpact, startCreateCategory, startCreateSubCategory, startEditCategory, startEditSubCategory, cancelEdit, updateSlugManual, regenerateSlug, submitForm, isCategoryExpanded, toggleExpand, toggleExpandAll, isCategorySelected, isSubCategorySelected, toggleCategorySelection, toggleSubCategorySelection, togglePageSelection, selectAllFiltered, clearSelection, openSingleCategoryDelete, openSingleSubCategoryDelete, openBulkDelete, confirmDelete } = useCategoriesPage();

  onMounted( async () => {
    const loaded = await loadCategories();
    if ( !loaded ) {
      toast.error( 'Não foi possível carregar as categorias' );
    }
  } );

  const scrollFormIntoViewIfCompact = () => {
    if ( window.innerWidth < 1280 && formColumnRef.value ) {
      formColumnRef.value.scrollIntoView( { behavior: 'smooth', block: 'start' } );
    }
  };

  const handleFieldUpdate = ( field: keyof CategoryFormState, value: string | number | null ) => {
    if ( field === 'parentId' ) {
      form.parentId = typeof value === 'number' ? value : null;
      return;
    }

    form[ field ] = typeof value === 'string' ? value : '';
  };

  const handleEditCategory = ( category: CategoryDto ) => {
    startEditCategory( category );
    scrollFormIntoViewIfCompact();
  };

  const handleEditSubCategory = ( parent: CategoryDto, sub: SubCategoryDto ) => {
    startEditSubCategory( parent, sub );
    scrollFormIntoViewIfCompact();
  };

  const handleCreateSubCategory = ( parentId: number ) => {
    startCreateSubCategory( parentId );
    scrollFormIntoViewIfCompact();
  };

  const handleSubmit = async () => {
    const result = await submitForm();
    if ( !result.ok ) {
      if ( result.validationFailed ) {
        toast.error( 'Revise os campos obrigatórios antes de salvar' );
      } else if ( result.errorMessage ) {
        toast.error( result.errorMessage );
      }
      return;
    }

    if ( result.refreshFailed ) {
      toast.warning( 'Alteração salva, mas não foi possível atualizar a lista', {
        description: 'Recarregue a página para ver os dados mais recentes.'
      } );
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

  const handleOpenSingleCategoryDelete = async ( categoryId: number ) => {
    const ok = await openSingleCategoryDelete( categoryId );
    if ( !ok ) {
      toast.error( 'Não foi possível verificar o impacto da exclusão' );
    }
  };

  const handleOpenSingleSubCategoryDelete = async ( subId: number ) => {
    const ok = await openSingleSubCategoryDelete( subId );
    if ( !ok ) {
      toast.error( 'Não foi possível verificar o impacto da exclusão' );
    }
  };

  const handleOpenBulkDelete = async () => {
    const ok = await openBulkDelete();
    if ( !ok ) {
      toast.error( 'Não foi possível verificar o impacto da exclusão' );
    }
  };

  const handleConfirmDelete = async () => {
    try {
      const result = await confirmDelete();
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
      if ( result.deletedProductsCount > 0 ) {
        parts.push( `${ result.deletedProductsCount } ${ result.deletedProductsCount === 1 ? 'produto excluído' : 'produtos excluídos' }` );
      }

      if ( result.refreshFailed ) {
        toast.warning( 'Exclusão concluída, mas não foi possível atualizar a lista', {
          description: parts.length > 0 ? `${ parts.join( ' • ' ) } — recarregue a página.` : 'Recarregue a página para ver os dados mais recentes.'
        } );
        return;
      }

      toast.success( 'Exclusão concluída', {
        description: parts.join( ' • ' )
      } );
    } catch {
      toast.error( 'Não foi possível concluir a exclusão' );
    }
  };
</script>
