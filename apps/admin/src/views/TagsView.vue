<template>
  <div class="space-y-6">
    <PageHeader eyebrow="CURADORIA & SAZONALIDADE" title="Tags" subtitle="Devoções, sacramentos e sazonalidade para organizar e destacar peças da vitrine." />

    <!-- Split Two-Column Workspace (Form Left, Filterable Table Right) -->
    <div class="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
      <div class="xl:col-span-5 xl:sticky xl:top-20" ref="formColumnRef">
        <TagFormCard ref="formCardRef" :mode="mode" :editing-tag-id="editingTagId" :form="form" :is-slug-manual="isSlugManual" :errors="validationErrors" :similar-existing-tag="similarExistingTag" :add-alias="addAlias" :is-submitting="isSubmitting" @update:field="handleFieldUpdate" @update-slug-manual="updateSlugManual" @regenerate-slug="regenerateSlug" @remove-alias="removeAlias" @edit-similar-tag="handleEditTag" @submit="handleSubmit" @reset-form="startCreate()" @cancel-edit="cancelEdit" />
      </div>

      <div class="xl:col-span-7 min-w-0">
        <Card class="bg-card/95 border-gold-light/35 shadow-warm-sm py-0 gap-0 overflow-hidden">
          <TagsToolbar v-model:search-query="searchQuery" :active-group="activeGroup" :group-counts="groupCounts" @update:active-group="activeGroup = $event" />

          <TagsBulkActionBar :selected-count="selectedCount" :page-count="paginatedTags.length" :total-filtered="totalFiltered" :select-all-matching="selectAllMatching" :show-select-all-banner="showSelectAllBanner" @clear-selection="clearSelection" @select-all-filtered="selectAllFiltered" @open-delete-modal="openBulkDelete" />

          <TagsTable :tags="paginatedTags" :sort-by="sortBy" :sort-direction="sortDirection" :has-active-filters="hasActiveFilters" :editing-tag-id="editingTagId" :page-selection-state="pageSelectionState" :is-loading="isLoading" :is-tag-selected="isTagSelected" @toggle-sort="toggleSort" @toggle-page-selection="togglePageSelection" @toggle-tag-selection="toggleTagSelection" @edit-tag="handleEditTag" @delete-tag="openSingleDelete" @clear-filters="clearFilters" />

          <TablePaginationBar singular-label="tag" item-label="tags" :page="page" :page-size="pageSize" :total-items="totalFiltered" :page-range-start="pageRangeStart" :page-range-end="pageRangeEnd" @update:page="page = $event" @update:page-size="pageSize = $event" />
        </Card>
      </div>
    </div>

    <TagDeleteDialog :open="deleteDialogOpen" :targets="deleteTargets" :is-deleting="isDeleting" @update:open="deleteDialogOpen = $event" @confirm="handleConfirmDelete" />
  </div>
</template>

<script setup lang="ts">
  import { nextTick, onMounted, ref } from 'vue';
  import { toast } from 'vue-sonner';
  import { TAG_GROUPS, type TagDto, type TagGroup } from '@sagrada-familia/contracts';
  import { Card } from '@sagrada-familia/ui/card';
  import PageHeader from '@/components/common/PageHeader.vue';
  import TablePaginationBar from '@/components/table/TablePaginationBar.vue';
  import TagDeleteDialog from '@/components/tags/TagDeleteDialog.vue';
  import TagFormCard from '@/components/tags/TagFormCard.vue';
  import TagsBulkActionBar from '@/components/tags/TagsBulkActionBar.vue';
  import TagsTable from '@/components/tags/TagsTable.vue';
  import TagsToolbar from '@/components/tags/TagsToolbar.vue';
  import { useTagsPage } from '@/composables/useTagsPage';

  const formColumnRef = ref<HTMLElement | null>( null );
  const formCardRef = ref<InstanceType<typeof TagFormCard> | null>( null );

  const { isLoading, isSubmitting, isDeleting, loadTags, mode, editingTagId, form, isSlugManual, validationErrors, similarExistingTag, activeGroup, searchQuery, sortBy, sortDirection, toggleSort, groupCounts, paginatedTags, totalFiltered, page, pageSize, pageRangeStart, pageRangeEnd, hasActiveFilters, clearFilters, selectedCount, isTagSelected, toggleTagSelection, pageSelectionState, togglePageSelection, selectAllMatching, showSelectAllBanner, selectAllFiltered, clearSelection, deleteTargets, deleteDialogOpen, openSingleDelete, openBulkDelete, confirmDelete, startCreate, startEdit, cancelEdit, updateSlugManual, regenerateSlug, addAlias, removeAlias, submitForm } = useTagsPage();

  onMounted( async () => {
    const loaded = await loadTags();
    if ( !loaded ) {
      toast.error( 'Não foi possível carregar as tags' );
    }
  } );

  const scrollFormIntoViewIfCompact = () => {
    if ( window.innerWidth < 1280 && formColumnRef.value ) {
      formColumnRef.value.scrollIntoView( { behavior: 'smooth', block: 'start' } );
    }
  };

  const handleFieldUpdate = ( field: 'name' | 'slug' | 'group' | 'seoTitle' | 'seoDescription', value: string ) => {
    if ( field === 'group' ) {
      if ( TAG_GROUPS.includes( value as TagGroup ) ) {
        form.group = value as TagGroup;
      }
      return;
    }

    form[ field ] = value;
  };

  const handleEditTag = ( tag: TagDto ) => {
    startEdit( tag );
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

    formCardRef.value?.clearAliasDraft();

    if ( result.refreshFailed ) {
      toast.warning( 'Alteração salva, mas não foi possível atualizar a lista', {
        description: 'Recarregue a página para ver os dados mais recentes.'
      } );
      return;
    }

    if ( result.action === 'created' ) {
      toast.success( 'Tag criada', { description: result.itemName } );
      await nextTick();
      formCardRef.value?.focusNameInput();
    } else if ( result.action === 'updated' ) {
      toast.success( 'Tag atualizada', { description: result.itemName } );
    }
  };

  const handleConfirmDelete = async () => {
    try {
      const result = await confirmDelete();
      if ( !result ) {
        return;
      }

      const countLabel = `${ result.deletedCount } ${ result.deletedCount === 1 ? 'tag excluída' : 'tags excluídas' }`;
      if ( result.refreshFailed ) {
        toast.warning( 'Exclusão concluída, mas não foi possível atualizar a lista', {
          description: `${ countLabel } — recarregue a página.`
        } );
        return;
      }

      toast.success( 'Exclusão concluída', { description: countLabel } );
    } catch {
      toast.error( 'Não foi possível concluir a exclusão' );
    }
  };
</script>
