import { computed, reactive, ref, watch } from 'vue';
import { PAGE_SIZE_OPTIONS, type PageSizeOption } from '@/components/table/types';
import { useCatalogStore, type CategoryDeletionImpact, type CategoryDeletionSelection, type CategoryReassignmentTarget } from '@/composables/useCatalogStore';
import { usePersistedState } from '@/composables/usePersistedState';
import { normalizeSearchText, slugifyText } from '@/data/catalog-taxonomy';
import { CATEGORY_DESCRIPTION_MAX_LENGTH, CATEGORY_EYEBROW_MAX_LENGTH, CATEGORY_NAME_MAX_LENGTH, CATEGORY_SLUG_MAX_LENGTH, type AdminCategory, type AdminSubCategory } from '@/data/categories';

export type CategoryFormMode = 'create' | 'edit';

export interface CategoryEditingTarget {
  type: 'category' | 'subcategory';
  id: string;
  parentId: string | null;
}

export interface CategoryFormState {
  parentId: string | null;
  name: string;
  slug: string;
  eyebrow: string;
  description: string;
  megaMenuImageUrl: string;
  seoTitle: string;
  seoDescription: string;
}

export interface FilteredCategoryEntry {
  category: AdminCategory;
  visibleSubCategories: AdminSubCategory[];
  matchedViaChild: boolean;
}

export interface CategoryFormSubmitResult {
  ok: boolean;
  action?: 'created-category' | 'created-subcategory' | 'updated-category' | 'updated-subcategory' | 'promoted' | 'demoted';
  itemName?: string;
  parentName?: string;
}

const SLUG_REGEX = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

const clampSlug = ( value: string ): string => {
  return slugifyText( value ).slice( 0, CATEGORY_SLUG_MAX_LENGTH ).replace( /-+$/, '' );
};

const createEmptyFormState = ( parentId: string | null = null ): CategoryFormState => ( {
  parentId,
  name: '',
  slug: '',
  eyebrow: '',
  description: '',
  megaMenuImageUrl: '',
  seoTitle: '',
  seoDescription: ''
} );

export const useCategoriesPage = () => {
  const store = useCatalogStore();
  const { categories } = store;

  // Form state
  const mode = ref<CategoryFormMode>( 'create' );
  const editingTarget = ref<CategoryEditingTarget | null>( null );
  const form = reactive<CategoryFormState>( createEmptyFormState() );
  const isSlugManual = ref<boolean>( false );
  const validationErrors = ref<Record<string, string>>( {} );
  const isSuppressingSync = ref<boolean>( false );

  // Table search, expansion & pagination state
  const searchQuery = ref<string>( '' );
  const expandedCategoryIds = ref<string[]>( [] );
  const page = ref<number>( 1 );
  const pageSize = usePersistedState<PageSizeOption>( 'sf_admin_categories_page_size', 10 );
  if ( !PAGE_SIZE_OPTIONS.includes( pageSize.value ) ) {
    pageSize.value = 10;
  }

  // Bulk selection & delete modal state
  const selectedCategoryIds = ref<Set<string>>( new Set() );
  const selectedSubCategoryIds = ref<Set<string>>( new Set() );
  const deleteSelection = ref<CategoryDeletionSelection | null>( null );

  const isTopLevel = computed<boolean>( () => form.parentId === null );

  const selectedParentCategory = computed<AdminCategory | null>( () => {
    if ( !form.parentId ) {
      return null;
    }

    return store.getCategoryById( form.parentId ) ?? null;
  } );

  const canChangeParentToSubCategory = computed<boolean>( () => {
    if ( mode.value === 'edit' && editingTarget.value?.type === 'category' ) {
      const existing = store.getCategoryById( editingTarget.value.id );
      return ( existing?.subCategories.length ?? 0 ) === 0;
    }

    return true;
  } );

  const availableParentOptions = computed<AdminCategory[]>( () => {
    return categories.value.filter( ( category ) => {
      if ( mode.value === 'edit' && editingTarget.value?.type === 'category' && category.id === editingTarget.value.id ) {
        return false;
      }

      return true;
    } );
  } );

  const clearValidationErrors = ( ...keys: string[] ) => {
    const hasAny = keys.some( ( key ) => Boolean( validationErrors.value[ key ] ) );
    if ( !hasAny ) {
      return;
    }

    const next = { ...validationErrors.value };
    for ( const key of keys ) {
      delete next[ key ];
    }
    validationErrors.value = next;
  };

  watch( () => form.name, ( nextName ) => {
    if ( isSuppressingSync.value ) {
      return;
    }

    if ( !isSlugManual.value ) {
      form.slug = clampSlug( nextName );
    }

    if ( nextName.trim().length > 0 ) {
      clearValidationErrors( 'name' );
    }
  } );

  watch( () => form.slug, () => clearValidationErrors( 'slug' ) );
  watch( () => form.eyebrow, ( nextEyebrow ) => {
    if ( nextEyebrow.trim().length > 0 ) {
      clearValidationErrors( 'eyebrow' );
    }
  } );
  watch( () => form.description, ( nextDesc ) => {
    if ( nextDesc.trim().length > 0 ) {
      clearValidationErrors( 'description' );
    }
  } );
  watch( () => form.megaMenuImageUrl, ( nextUrl ) => {
    if ( nextUrl.trim().length > 0 ) {
      clearValidationErrors( 'megaMenuImageUrl' );
    }
  } );
  watch( () => form.parentId, () => {
    clearValidationErrors( 'slug', 'eyebrow', 'description', 'megaMenuImageUrl' );
  } );

  const assignFormState = ( nextState: CategoryFormState ) => {
    isSuppressingSync.value = true;
    Object.assign( form, nextState );
    validationErrors.value = {};
    isSuppressingSync.value = false;
  };

  const resetToCreate = ( parentId: string | null = null ) => {
    mode.value = 'create';
    editingTarget.value = null;
    isSlugManual.value = false;
    assignFormState( createEmptyFormState( parentId ) );
  };

  const startCreateCategory = () => {
    resetToCreate( null );
  };

  const startCreateSubCategory = ( parentId: string ) => {
    resetToCreate( parentId );
    if ( !expandedCategoryIds.value.includes( parentId ) ) {
      expandedCategoryIds.value = [ ...expandedCategoryIds.value, parentId ];
    }
  };

  const startEditCategory = ( category: AdminCategory ) => {
    mode.value = 'edit';
    editingTarget.value = {
      type: 'category',
      id: category.id,
      parentId: null
    };
    isSlugManual.value = true;
    assignFormState( {
      parentId: null,
      name: category.name,
      slug: category.slug,
      eyebrow: category.eyebrow,
      description: category.description,
      megaMenuImageUrl: category.megaMenuImageUrl,
      seoTitle: category.seoTitle ?? '',
      seoDescription: category.seoDescription ?? ''
    } );
  };

  const startEditSubCategory = ( parent: AdminCategory, sub: AdminSubCategory ) => {
    mode.value = 'edit';
    editingTarget.value = {
      type: 'subcategory',
      id: sub.id,
      parentId: parent.id
    };
    isSlugManual.value = true;
    assignFormState( {
      parentId: parent.id,
      name: sub.name,
      slug: sub.slug,
      eyebrow: '',
      description: '',
      megaMenuImageUrl: '',
      seoTitle: sub.seoTitle ?? '',
      seoDescription: sub.seoDescription ?? ''
    } );
  };

  const cancelEdit = () => {
    resetToCreate( null );
  };

  const updateSlugManual = ( value: string ) => {
    isSlugManual.value = true;
    form.slug = value.slice( 0, CATEGORY_SLUG_MAX_LENGTH );
  };

  const regenerateSlug = () => {
    isSlugManual.value = false;
    form.slug = clampSlug( form.name );
  };

  const validateForm = (): boolean => {
    const errors: Record<string, string> = {};
    const trimmedName = form.name.trim();
    const trimmedSlug = form.slug.trim().toLowerCase();

    if ( !trimmedName ) {
      errors.name = 'Informe o nome.';
    } else if ( trimmedName.length > CATEGORY_NAME_MAX_LENGTH ) {
      errors.name = `O nome deve ter no máximo ${ CATEGORY_NAME_MAX_LENGTH } caracteres.`;
    }

    if ( !trimmedSlug ) {
      errors.slug = 'Informe o slug da URL.';
    } else if ( !SLUG_REGEX.test( trimmedSlug ) ) {
      errors.slug = 'Use apenas letras minúsculas, números e hífens (sem espaços ou acentos).';
    } else if ( trimmedSlug.length > CATEGORY_SLUG_MAX_LENGTH ) {
      errors.slug = `O slug deve ter no máximo ${ CATEGORY_SLUG_MAX_LENGTH } caracteres.`;
    } else if ( isTopLevel.value ) {
      const excludeId = editingTarget.value?.type === 'category' ? editingTarget.value.id : undefined;
      if ( !store.isCategorySlugAvailable( trimmedSlug, excludeId ) ) {
        errors.slug = 'Já existe outra categoria principal com este slug.';
      }
    } else if ( form.parentId ) {
      const excludeSubId = editingTarget.value?.type === 'subcategory' ? editingTarget.value.id : undefined;
      if ( !store.isSubCategorySlugAvailable( form.parentId, trimmedSlug, excludeSubId ) ) {
        errors.slug = 'Já existe uma subcategoria com este slug na categoria pai selecionada.';
      }
    }

    if ( isTopLevel.value ) {
      const trimmedEyebrow = form.eyebrow.trim();
      const trimmedDescription = form.description.trim();

      if ( !trimmedEyebrow ) {
        errors.eyebrow = 'Informe o sobretítulo (eyebrow) da categoria.';
      } else if ( trimmedEyebrow.length > CATEGORY_EYEBROW_MAX_LENGTH ) {
        errors.eyebrow = `O sobretítulo deve ter no máximo ${ CATEGORY_EYEBROW_MAX_LENGTH } caracteres.`;
      }

      if ( !trimmedDescription ) {
        errors.description = 'Informe a descrição exibida na página da categoria.';
      } else if ( trimmedDescription.length > CATEGORY_DESCRIPTION_MAX_LENGTH ) {
        errors.description = `A descrição deve ter no máximo ${ CATEGORY_DESCRIPTION_MAX_LENGTH } caracteres.`;
      }

      if ( !form.megaMenuImageUrl.trim() ) {
        errors.megaMenuImageUrl = 'Envie a imagem do mega menu (desktop).';
      }
    }

    validationErrors.value = errors;
    return Object.keys( errors ).length === 0;
  };

  const ensureParentExpanded = ( parentId: string ) => {
    if ( !expandedCategoryIds.value.includes( parentId ) ) {
      expandedCategoryIds.value = [ ...expandedCategoryIds.value, parentId ];
    }
  };

  const submitForm = (): CategoryFormSubmitResult => {
    if ( !validateForm() ) {
      return { ok: false };
    }

    const normalizedSlug = form.slug.trim().toLowerCase();
    const seoTitle = form.seoTitle.trim() || undefined;
    const seoDescription = form.seoDescription.trim() || undefined;

    if ( mode.value === 'create' ) {
      if ( form.parentId === null ) {
        const created = store.createCategory( {
          name: form.name,
          slug: normalizedSlug,
          eyebrow: form.eyebrow,
          description: form.description,
          megaMenuImageUrl: form.megaMenuImageUrl,
          seoTitle,
          seoDescription
        } );
        resetToCreate( null );
        page.value = 1;
        return { ok: true, action: 'created-category', itemName: created.name };
      }

      const parent = store.getCategoryById( form.parentId );
      const createdSub = store.createSubCategory( form.parentId, {
        name: form.name,
        slug: normalizedSlug,
        seoTitle,
        seoDescription
      } );
      if ( !createdSub || !parent ) {
        return { ok: false };
      }

      ensureParentExpanded( parent.id );
      resetToCreate( null );
      return { ok: true, action: 'created-subcategory', itemName: createdSub.name, parentName: parent.name };
    }

    const target = editingTarget.value;
    if ( !target ) {
      return { ok: false };
    }

    if ( target.type === 'category' ) {
      if ( form.parentId === null ) {
        const updated = store.updateCategory( target.id, {
          name: form.name,
          slug: normalizedSlug,
          eyebrow: form.eyebrow,
          description: form.description,
          megaMenuImageUrl: form.megaMenuImageUrl,
          seoTitle,
          seoDescription
        } );
        if ( !updated ) {
          return { ok: false };
        }

        resetToCreate( null );
        return { ok: true, action: 'updated-category', itemName: updated.name };
      }

      const demoted = store.demoteCategoryToSubCategory( target.id, form.parentId, {
        name: form.name,
        slug: normalizedSlug,
        seoTitle,
        seoDescription
      } );
      if ( !demoted ) {
        return { ok: false };
      }

      ensureParentExpanded( demoted.parent.id );
      resetToCreate( null );
      return { ok: true, action: 'demoted', itemName: demoted.sub.name, parentName: demoted.parent.name };
    }

    // Editing an existing subcategory
    if ( form.parentId === null ) {
      const promoted = store.promoteSubCategoryToCategory( target.id, {
        name: form.name,
        slug: normalizedSlug,
        eyebrow: form.eyebrow,
        description: form.description,
        megaMenuImageUrl: form.megaMenuImageUrl,
        seoTitle,
        seoDescription
      } );
      if ( !promoted ) {
        return { ok: false };
      }

      resetToCreate( null );
      page.value = 1;
      return { ok: true, action: 'promoted', itemName: promoted.name };
    }

    const updatedSub = store.updateSubCategory( target.id, form.parentId, {
      name: form.name,
      slug: normalizedSlug,
      seoTitle,
      seoDescription
    } );
    if ( !updatedSub ) {
      return { ok: false };
    }

    ensureParentExpanded( updatedSub.parent.id );
    resetToCreate( null );
    return { ok: true, action: 'updated-subcategory', itemName: updatedSub.sub.name, parentName: updatedSub.parent.name };
  };

  // Search, tree expansion & pagination
  const normalizedQuery = computed<string>( () => normalizeSearchText( searchQuery.value ) );

  const filteredEntries = computed<FilteredCategoryEntry[]>( () => {
    const query = normalizedQuery.value;
    if ( !query ) {
      return categories.value.map( ( category ) => ( {
        category,
        visibleSubCategories: category.subCategories,
        matchedViaChild: false
      } ) );
    }

    const entries: FilteredCategoryEntry[] = [];
    for ( const category of categories.value ) {
      const categoryHaystack = [
        category.name,
        category.slug,
        category.eyebrow,
        category.description
      ].map( normalizeSearchText ).join( ' ' );
      const categoryMatches = categoryHaystack.includes( query );

      const matchingSubs = category.subCategories.filter( ( sub ) => {
        const subHaystack = [ sub.name, sub.slug ].map( normalizeSearchText ).join( ' ' );
        return subHaystack.includes( query );
      } );

      if ( categoryMatches || matchingSubs.length > 0 ) {
        entries.push( {
          category,
          visibleSubCategories: matchingSubs.length > 0 && !categoryMatches ? matchingSubs : category.subCategories,
          matchedViaChild: matchingSubs.length > 0
        } );
      }
    }

    return entries;
  } );

  const totalFiltered = computed<number>( () => filteredEntries.value.length );
  const totalPages = computed<number>( () => Math.max( 1, Math.ceil( totalFiltered.value / pageSize.value ) ) );

  watch( [ normalizedQuery, pageSize ], () => {
    page.value = 1;
  } );

  watch( totalPages, ( nextTotal ) => {
    if ( page.value > nextTotal ) {
      page.value = nextTotal;
    }
  } );

  const paginatedEntries = computed<FilteredCategoryEntry[]>( () => {
    const start = ( page.value - 1 ) * pageSize.value;
    return filteredEntries.value.slice( start, start + pageSize.value );
  } );

  const pageRangeStart = computed<number>( () => {
    if ( totalFiltered.value === 0 ) {
      return 0;
    }

    return ( page.value - 1 ) * pageSize.value + 1;
  } );

  const pageRangeEnd = computed<number>( () => {
    return Math.min( totalFiltered.value, page.value * pageSize.value );
  } );

  const isCategoryExpanded = ( entry: FilteredCategoryEntry ): boolean => {
    if ( normalizedQuery.value && entry.matchedViaChild ) {
      return true;
    }

    return expandedCategoryIds.value.includes( entry.category.id );
  };

  const toggleExpand = ( categoryId: string ) => {
    if ( expandedCategoryIds.value.includes( categoryId ) ) {
      expandedCategoryIds.value = expandedCategoryIds.value.filter( ( id ) => id !== categoryId );
    } else {
      expandedCategoryIds.value = [ ...expandedCategoryIds.value, categoryId ];
    }
  };

  const expandableFilteredIds = computed<string[]>( () => {
    return filteredEntries.value
      .filter( ( entry ) => entry.visibleSubCategories.length > 0 )
      .map( ( entry ) => entry.category.id );
  } );

  const hasExpandableCategories = computed<boolean>( () => expandableFilteredIds.value.length > 0 );

  const areAllExpanded = computed<boolean>( () => {
    if ( expandableFilteredIds.value.length === 0 ) {
      return false;
    }

    return expandableFilteredIds.value.every( ( id ) => expandedCategoryIds.value.includes( id ) );
  } );

  const expandAll = () => {
    const merged = new Set( [ ...expandedCategoryIds.value, ...expandableFilteredIds.value ] );
    expandedCategoryIds.value = Array.from( merged );
  };

  const collapseAll = () => {
    expandedCategoryIds.value = [];
  };

  const toggleExpandAll = () => {
    if ( areAllExpanded.value ) {
      collapseAll();
    } else {
      expandAll();
    }
  };

  // Bulk selection
  const selectedCount = computed<number>( () => {
    return selectedCategoryIds.value.size + selectedSubCategoryIds.value.size;
  } );

  const isCategorySelected = ( categoryId: string ): boolean => {
    return selectedCategoryIds.value.has( categoryId );
  };

  const isSubCategorySelected = ( parentId: string, subId: string ): boolean => {
    return selectedCategoryIds.value.has( parentId ) || selectedSubCategoryIds.value.has( subId );
  };

  const toggleCategorySelection = ( categoryId: string ) => {
    const nextCategories = new Set( selectedCategoryIds.value );
    if ( nextCategories.has( categoryId ) ) {
      nextCategories.delete( categoryId );
      selectedCategoryIds.value = nextCategories;
      return;
    }

    nextCategories.add( categoryId );
    selectedCategoryIds.value = nextCategories;

    // Remove redundant individual subcategory selections under the selected parent
    const parent = store.getCategoryById( categoryId );
    if ( parent && parent.subCategories.length > 0 ) {
      const nextSubs = new Set( selectedSubCategoryIds.value );
      for ( const sub of parent.subCategories ) {
        nextSubs.delete( sub.id );
      }
      selectedSubCategoryIds.value = nextSubs;
    }
  };

  const toggleSubCategorySelection = ( parentId: string, subId: string ) => {
    if ( selectedCategoryIds.value.has( parentId ) ) {
      return;
    }

    const nextSubs = new Set( selectedSubCategoryIds.value );
    if ( nextSubs.has( subId ) ) {
      nextSubs.delete( subId );
    } else {
      nextSubs.add( subId );
    }
    selectedSubCategoryIds.value = nextSubs;
  };

  const pageSelectionState = computed<boolean | 'indeterminate'>( () => {
    const pageCategories = paginatedEntries.value.map( ( entry ) => entry.category );
    if ( pageCategories.length === 0 ) {
      return false;
    }

    const selectedOnPage = pageCategories.filter( ( cat ) => selectedCategoryIds.value.has( cat.id ) ).length;
    if ( selectedOnPage === pageCategories.length ) {
      return true;
    }

    const hasPartialSubOnPage = pageCategories.some( ( cat ) => (
      !selectedCategoryIds.value.has( cat.id )
      && cat.subCategories.some( ( sub ) => selectedSubCategoryIds.value.has( sub.id ) )
    ) );

    return selectedOnPage > 0 || hasPartialSubOnPage ? 'indeterminate' : false;
  } );

  const togglePageSelection = () => {
    const pageCategories = paginatedEntries.value.map( ( entry ) => entry.category );
    if ( pageCategories.length === 0 ) {
      return;
    }

    const allSelectedOnPage = pageCategories.every( ( cat ) => selectedCategoryIds.value.has( cat.id ) );
    const nextCategories = new Set( selectedCategoryIds.value );
    const nextSubs = new Set( selectedSubCategoryIds.value );

    for ( const cat of pageCategories ) {
      if ( allSelectedOnPage ) {
        nextCategories.delete( cat.id );
      } else {
        nextCategories.add( cat.id );
        for ( const sub of cat.subCategories ) {
          nextSubs.delete( sub.id );
        }
      }
    }

    selectedCategoryIds.value = nextCategories;
    selectedSubCategoryIds.value = nextSubs;
  };

  const selectAllMatching = computed<boolean>( () => {
    if ( filteredEntries.value.length === 0 ) {
      return false;
    }

    return filteredEntries.value.every( ( entry ) => selectedCategoryIds.value.has( entry.category.id ) );
  } );

  const showSelectAllBanner = computed<boolean>( () => {
    const pageEntries = paginatedEntries.value;
    if ( pageEntries.length === 0 || totalFiltered.value <= pageEntries.length ) {
      return false;
    }

    return pageEntries.every( ( entry ) => selectedCategoryIds.value.has( entry.category.id ) );
  } );

  const selectAllFiltered = () => {
    const nextCategories = new Set( selectedCategoryIds.value );
    const nextSubs = new Set( selectedSubCategoryIds.value );

    for ( const entry of filteredEntries.value ) {
      nextCategories.add( entry.category.id );
      for ( const sub of entry.category.subCategories ) {
        nextSubs.delete( sub.id );
      }
    }

    selectedCategoryIds.value = nextCategories;
    selectedSubCategoryIds.value = nextSubs;
  };

  const clearSelection = () => {
    selectedCategoryIds.value = new Set();
    selectedSubCategoryIds.value = new Set();
  };

  // Deletion & product reassignment
  const deleteDialogOpen = computed<boolean>( {
    get: () => deleteSelection.value !== null,
    set: ( open: boolean ) => {
      if ( !open ) {
        deleteSelection.value = null;
      }
    }
  } );

  const deleteImpact = computed<CategoryDeletionImpact | null>( () => {
    if ( !deleteSelection.value ) {
      return null;
    }

    return store.analyzeCategoryDeletion( deleteSelection.value );
  } );

  const openSingleCategoryDelete = ( categoryId: string ) => {
    deleteSelection.value = { categoryIds: [ categoryId ], subCategoryIds: [] };
  };

  const openSingleSubCategoryDelete = ( subId: string ) => {
    deleteSelection.value = { categoryIds: [], subCategoryIds: [ subId ] };
  };

  const openBulkDelete = () => {
    if ( selectedCount.value === 0 ) {
      return;
    }

    deleteSelection.value = {
      categoryIds: Array.from( selectedCategoryIds.value ),
      subCategoryIds: Array.from( selectedSubCategoryIds.value )
    };
  };

  const confirmDelete = ( reassignment?: CategoryReassignmentTarget ) => {
    if ( !deleteSelection.value ) {
      return null;
    }

    const impact = store.analyzeCategoryDeletion( deleteSelection.value );
    const deletedCategoryIdSet = new Set( impact.deletedCategories.map( ( cat ) => cat.id ) );
    const deletedSubIdSet = new Set( [
      ...impact.deletedCategories.flatMap( ( cat ) => cat.subCategories.map( ( sub ) => sub.id ) ),
      ...impact.standaloneDeletedSubCategories.map( ( entry ) => entry.sub.id )
    ] );

    const result = store.deleteCategoriesAndSubCategories( deleteSelection.value, reassignment );
    if ( !result ) {
      return null;
    }

    deleteSelection.value = null;

    // Clean up deleted IDs from selection & expanded state
    const nextSelectedCats = new Set( selectedCategoryIds.value );
    for ( const id of deletedCategoryIdSet ) {
      nextSelectedCats.delete( id );
    }
    selectedCategoryIds.value = nextSelectedCats;

    const nextSelectedSubs = new Set( selectedSubCategoryIds.value );
    for ( const subId of deletedSubIdSet ) {
      nextSelectedSubs.delete( subId );
    }
    selectedSubCategoryIds.value = nextSelectedSubs;

    expandedCategoryIds.value = expandedCategoryIds.value.filter( ( id ) => !deletedCategoryIdSet.has( id ) );

    // Exit edit mode if the edited category or subcategory was deleted
    const currentEditing = editingTarget.value;
    if ( currentEditing ) {
      if (
        ( currentEditing.type === 'category' && deletedCategoryIdSet.has( currentEditing.id ) )
        || ( currentEditing.type === 'subcategory' && deletedSubIdSet.has( currentEditing.id ) )
      ) {
        resetToCreate( null );
      }
    }

    return result;
  };

  return {
    categories,
    mode,
    editingTarget,
    form,
    isSlugManual,
    validationErrors,
    isTopLevel,
    selectedParentCategory,
    canChangeParentToSubCategory,
    availableParentOptions,
    searchQuery,
    normalizedQuery,
    filteredEntries,
    paginatedEntries,
    totalFiltered,
    page,
    pageSize,
    pageRangeStart,
    pageRangeEnd,
    hasExpandableCategories,
    areAllExpanded,
    selectedCount,
    pageSelectionState,
    selectAllMatching,
    showSelectAllBanner,
    deleteDialogOpen,
    deleteImpact,
    startCreateCategory,
    startCreateSubCategory,
    startEditCategory,
    startEditSubCategory,
    cancelEdit,
    updateSlugManual,
    regenerateSlug,
    submitForm,
    isCategoryExpanded,
    toggleExpand,
    expandAll,
    collapseAll,
    toggleExpandAll,
    isCategorySelected,
    isSubCategorySelected,
    toggleCategorySelection,
    toggleSubCategorySelection,
    togglePageSelection,
    selectAllFiltered,
    clearSelection,
    openSingleCategoryDelete,
    openSingleSubCategoryDelete,
    openBulkDelete,
    confirmDelete,
    getCategoryProductCount: store.getCategoryProductCount,
    getSubCategoryProductCount: store.getSubCategoryProductCount
  };
};
