<template>
  <div class="space-y-6">
    <PageHeader eyebrow="ESPECIFICAÇÕES & FILTROS" title="Atributos" subtitle="Materiais, medidas, opções de variação e especificações técnicas exibidas nos filtros e fichas dos produtos." />

    <!-- Split Two-Column Workspace (Form Left, Filterable Table Right) -->
    <div class="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
      <div class="xl:col-span-5 xl:sticky xl:top-20" ref="formColumnRef">
        <AttributeFormCard ref="formCardRef" :mode="mode" :editing-attribute-id="editingAttributeId" :form="form" :is-slug-manual="isSlugManual" :errors="validationErrors" :similar-existing-attribute="similarExistingAttribute" :is-value-locked="isValueLocked" :add-value="addValue" :is-submitting="isSubmitting" :is-analyzing-update="isAnalyzingUpdate" @update:field="handleFieldUpdate" @update:type="setType" @update:is-filterable="handleFilterableUpdate" @update-slug-manual="updateSlugManual" @regenerate-slug="regenerateSlug" @remove-value="removeValue" @edit-similar-attribute="handleEditAttribute" @submit="handleSubmit" @reset-form="startCreate()" @cancel-edit="cancelEdit" />
      </div>

      <div class="xl:col-span-7 min-w-0">
        <Card class="bg-card/95 border-gold-light/35 shadow-warm-sm py-0 gap-0 overflow-hidden">
          <AttributesToolbar v-model:search-query="searchQuery" :active-type="activeType" :type-counts="typeCounts" @update:active-type="activeType = $event" />

          <AttributesBulkActionBar :selected-count="selectedCount" :page-count="paginatedAttributes.length" :total-filtered="totalFiltered" :select-all-matching="selectAllMatching" :show-select-all-banner="showSelectAllBanner" @clear-selection="clearSelection" @select-all-filtered="selectAllFiltered" @open-delete-modal="handleOpenBulkDelete" />

          <AttributesTable :attributes="paginatedAttributes" :sort-by="sortBy" :sort-direction="sortDirection" :has-active-filters="hasActiveFilters" :editing-attribute-id="editingAttributeId" :page-selection-state="pageSelectionState" :is-loading="isLoading" :is-attribute-selected="isAttributeSelected" @toggle-sort="toggleSort" @toggle-page-selection="togglePageSelection" @toggle-attribute-selection="toggleAttributeSelection" @edit-attribute="handleEditAttribute" @delete-attribute="handleOpenSingleDelete" @clear-filters="clearFilters" />

          <TablePaginationBar singular-label="atributo" item-label="atributos" :page="page" :page-size="pageSize" :total-items="totalFiltered" :page-range-start="pageRangeStart" :page-range-end="pageRangeEnd" @update:page="page = $event" @update:page-size="pageSize = $event" />
        </Card>
      </div>
    </div>

    <AttributeDeleteDialog :open="deleteDialogOpen" :targets="deleteTargets" :impact="deleteImpactData" :is-loading="isAnalyzingDelete" :is-deleting="isDeleting" @update:open="deleteDialogOpen = $event" @remove-blocked="handleRemoveBlockedFromSelection" @confirm="handleConfirmDelete" />

    <AttributeUpdateConfirmDialog :open="updateConfirmDialogOpen" :context="pendingUpdateContext" :is-loading="isAnalyzingUpdate" :is-submitting="isSubmitting" @update:open="updateConfirmDialogOpen = $event" @confirm="handleConfirmUpdate" />
  </div>
</template>

<script setup lang="ts">
  import { nextTick, onMounted, ref } from 'vue';
  import { toast } from 'vue-sonner';
  import type { AttributeDto } from '@sagrada-familia/contracts';
  import { Card } from '@sagrada-familia/ui/card';
  import AttributeDeleteDialog from '@/components/attributes/AttributeDeleteDialog.vue';
  import AttributeFormCard from '@/components/attributes/AttributeFormCard.vue';
  import AttributesBulkActionBar from '@/components/attributes/AttributesBulkActionBar.vue';
  import AttributesTable from '@/components/attributes/AttributesTable.vue';
  import AttributesToolbar from '@/components/attributes/AttributesToolbar.vue';
  import AttributeUpdateConfirmDialog from '@/components/attributes/AttributeUpdateConfirmDialog.vue';
  import PageHeader from '@/components/common/PageHeader.vue';
  import TablePaginationBar from '@/components/table/TablePaginationBar.vue';
  import { useAttributesPage, type AttributeFormSubmitResult } from '@/composables/useAttributesPage';

  const formColumnRef = ref<HTMLElement | null>( null );
  const formCardRef = ref<InstanceType<typeof AttributeFormCard> | null>( null );

  const { isLoading, isSubmitting, isAnalyzingUpdate, isAnalyzingDelete, isDeleting, loadAttributes, mode, editingAttributeId, form, isSlugManual, validationErrors, isValueLocked, similarExistingAttribute, pendingUpdateContext, updateConfirmDialogOpen, activeType, searchQuery, sortBy, sortDirection, toggleSort, typeCounts, paginatedAttributes, totalFiltered, page, pageSize, pageRangeStart, pageRangeEnd, hasActiveFilters, clearFilters, selectedCount, isAttributeSelected, toggleAttributeSelection, pageSelectionState, togglePageSelection, selectAllMatching, showSelectAllBanner, selectAllFiltered, clearSelection, deleteTargets, deleteImpactData, deleteDialogOpen, openSingleDelete, openBulkDelete, removeBlockedFromDeleteSelection, confirmDelete, setType, startCreate, startEdit, cancelEdit, updateSlugManual, regenerateSlug, addValue, removeValue, submitForm, confirmUpdate } = useAttributesPage();

  onMounted( async () => {
    const loaded = await loadAttributes();
    if ( !loaded ) {
      toast.error( 'Não foi possível carregar os atributos' );
    }
  } );

  const scrollFormIntoViewIfCompact = () => {
    if ( window.innerWidth < 1280 && formColumnRef.value ) {
      formColumnRef.value.scrollIntoView( { behavior: 'smooth', block: 'start' } );
    }
  };

  const handleFieldUpdate = (
    field: 'name' | 'slug' | 'unit' | 'booleanTrueLabel' | 'booleanFalseLabel',
    value: string
  ) => {
    form[ field ] = value;
  };

  const handleFilterableUpdate = ( value: boolean ) => {
    if ( form.type !== 'free_text' ) {
      form.isFilterable = value;
    }
  };

  const handleEditAttribute = ( attr: AttributeDto ) => {
    startEdit( attr );
    scrollFormIntoViewIfCompact();
  };

  const notifySubmitResult = async ( result: AttributeFormSubmitResult ) => {
    if ( !result.ok ) {
      if ( result.validationFailed ) {
        toast.error( 'Revise os campos obrigatórios antes de salvar' );
      } else if ( result.errorMessage ) {
        toast.error( result.errorMessage );
      }
      return;
    }

    if ( result.awaitingConfirmation ) {
      return;
    }

    formCardRef.value?.clearValueDraft();

    if ( result.refreshFailed ) {
      toast.warning( 'Alteração salva, mas não foi possível atualizar a lista', {
        description: 'Recarregue a página para ver os dados mais recentes.'
      } );
      return;
    }

    if ( result.action === 'created' ) {
      toast.success( 'Atributo criado', { description: result.itemName } );
      await nextTick();
      formCardRef.value?.focusNameInput();
    } else if ( result.action === 'updated' ) {
      toast.success( 'Atributo atualizado', { description: result.itemName } );
    }
  };

  const handleSubmit = async () => {
    const result = await submitForm();
    await notifySubmitResult( result );
  };

  const handleConfirmUpdate = async () => {
    const result = await confirmUpdate();
    await notifySubmitResult( result );
  };

  const handleOpenSingleDelete = async ( attr: AttributeDto ) => {
    const ok = await openSingleDelete( attr );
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

  const handleRemoveBlockedFromSelection = async () => {
    const ok = await removeBlockedFromDeleteSelection();
    if ( !ok ) {
      toast.error( 'Não foi possível atualizar a seleção para exclusão' );
    }
  };

  const handleConfirmDelete = async () => {
    try {
      const result = await confirmDelete();
      if ( !result ) {
        return;
      }

      const countLabel = `${ result.deletedCount } ${ result.deletedCount === 1 ? 'atributo excluído' : 'atributos excluídos' }`;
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
