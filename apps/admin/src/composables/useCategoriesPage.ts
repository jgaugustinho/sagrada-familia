import axios from 'axios';
import { computed, reactive, ref, watch } from 'vue';
import { PAGE_SIZE_OPTIONS, type PageSizeOption } from '@/components/table/types';
import { usePersistedState } from '@/composables/usePersistedState';
import { normalizeSearchText, slugifyText } from '@/data/catalog-taxonomy';
import { analyzeCategoryDeletionApi, createCategoryApi, createSubCategoryApi, deleteCategoriesApi, demoteCategoryApi, fetchCategoriesApi, promoteSubCategoryApi, updateCategoryApi, updateSubCategoryApi } from '@/lib/categories-api';
import { CATEGORY_DESCRIPTION_MAX_LENGTH, CATEGORY_EYEBROW_MAX_LENGTH, CATEGORY_NAME_MAX_LENGTH, CATEGORY_SLUG_MAX_LENGTH, CATEGORY_SLUG_REGEX, type CategoryDeletionImpactDto, type CategoryDeletionSelection, type CategoryDto, type DeleteCategoriesResultDto, type SubCategoryDto } from '@sagrada-familia/contracts';

export type CategoryFormMode = 'create' | 'edit';

export interface CategoryEditingTarget {
  type: 'category' | 'subcategory';
  id: number;
  parentId: number | null;
}

export interface CategoryFormState {
  parentId: number | null;
  name: string;
  slug: string;
  eyebrow: string;
  description: string;
  seoTitle: string;
  seoDescription: string;
}

export interface FilteredCategoryEntry {
  category: CategoryDto;
  visibleSubCategories: SubCategoryDto[];
  matchedViaChild: boolean;
}

export interface CategoryDeleteDialogImpact {
  deletedCategories: CategoryDto[];
  standaloneDeletedSubCategories: { parent: CategoryDto; sub: SubCategoryDto }[];
  impact: CategoryDeletionImpactDto;
}

export interface CategoryFormSubmitResult {
  ok: boolean;
  validationFailed?: boolean;
  refreshFailed?: boolean;
  errorMessage?: string;
  action?: 'created-category' | 'created-subcategory' | 'updated-category' | 'updated-subcategory' | 'promoted' | 'demoted';
  itemName?: string;
  parentName?: string;
}

export interface ConfirmDeleteResult extends DeleteCategoriesResultDto {
  refreshFailed: boolean;
}

const clampSlug = ( value: string ): string => {
  return slugifyText( value ).slice( 0, CATEGORY_SLUG_MAX_LENGTH ).replace( /-+$/, '' );
};

const createEmptyFormState = ( parentId: number | null = null ): CategoryFormState => ( {
  parentId,
  name: '',
  slug: '',
  eyebrow: '',
  description: '',
  seoTitle: '',
  seoDescription: ''
} );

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

export const useCategoriesPage = () => {
  // Server-backed categories state (local to /categorias)
  const categories = ref<CategoryDto[]>( [] );
  const isLoading = ref<boolean>( false );
  const isSubmitting = ref<boolean>( false );
  const isAnalyzingDelete = ref<boolean>( false );
  const isDeleting = ref<boolean>( false );

  // Form state
  const mode = ref<CategoryFormMode>( 'create' );
  const editingTarget = ref<CategoryEditingTarget | null>( null );
  const form = reactive<CategoryFormState>( createEmptyFormState() );
  const isSlugManual = ref<boolean>( false );
  const validationErrors = ref<Record<string, string>>( {} );
  const isSuppressingSync = ref<boolean>( false );

  // Table search, expansion & pagination state
  const searchQuery = ref<string>( '' );
  const expandedCategoryIds = ref<number[]>( [] );
  const page = ref<number>( 1 );
  const pageSize = usePersistedState<PageSizeOption>( 'sf_admin_categories_page_size', 10 );
  if ( !PAGE_SIZE_OPTIONS.includes( pageSize.value ) ) {
    pageSize.value = 10;
  }

  // Bulk selection & delete modal state
  const selectedCategoryIds = ref<Set<number>>( new Set() );
  const selectedSubCategoryIds = ref<Set<number>>( new Set() );
  const deleteSelection = ref<CategoryDeletionSelection | null>( null );
  const deleteImpactData = ref<CategoryDeletionImpactDto | null>( null );
  let deleteImpactRequestId = 0;

  const getCategoryById = ( id: number ): CategoryDto | undefined => {
    return categories.value.find( ( category ) => category.id === id );
  };

  const getSubCategoryById = ( subId: number ): { parent: CategoryDto; sub: SubCategoryDto } | undefined => {
    for ( const parent of categories.value ) {
      const found = parent.subCategories.find( ( sub ) => sub.id === subId );
      if ( found ) {
        return { parent, sub: found };
      }
    }

    return undefined;
  };

  const isCategorySlugAvailable = ( slug: string, excludeCategoryId?: number ): boolean => {
    const normalized = slugifyText( slug );
    if ( !normalized ) {
      return false;
    }

    return !categories.value.some( ( category ) => (
      category.id !== excludeCategoryId && category.slug.toLowerCase() === normalized
    ) );
  };

  const isSubCategorySlugAvailable = (
    parentId: number,
    slug: string,
    excludeSubCategoryId?: number
  ): boolean => {
    const normalized = slugifyText( slug );
    const parent = getCategoryById( parentId );
    if ( !normalized || !parent ) {
      return false;
    }

    return !parent.subCategories.some( ( sub ) => (
      sub.id !== excludeSubCategoryId && sub.slug.toLowerCase() === normalized
    ) );
  };

  const loadCategories = async (): Promise<boolean> => {
    isLoading.value = true;
    try {
      categories.value = await fetchCategoriesApi();

      // Reconcile local selection, expansion, and active edit target against the committed server state.
      const validCategoryIds = new Set( categories.value.map( ( cat ) => cat.id ) );
      const validSubCategoryIds = new Set(
        categories.value.flatMap( ( cat ) => cat.subCategories.map( ( sub ) => sub.id ) )
      );

      selectedCategoryIds.value = new Set(
        Array.from( selectedCategoryIds.value ).filter( ( id ) => validCategoryIds.has( id ) )
      );
      selectedSubCategoryIds.value = new Set(
        Array.from( selectedSubCategoryIds.value ).filter( ( id ) => validSubCategoryIds.has( id ) )
      );
      expandedCategoryIds.value = expandedCategoryIds.value.filter( ( id ) => validCategoryIds.has( id ) );

      const currentEditing = editingTarget.value;
      if ( currentEditing ) {
        const stillExists = currentEditing.type === 'category'
          ? validCategoryIds.has( currentEditing.id )
          : validSubCategoryIds.has( currentEditing.id );
        if ( !stillExists ) {
          mode.value = 'create';
          editingTarget.value = null;
          isSlugManual.value = false;
          assignFormState( createEmptyFormState( null ) );
        }
      }

      return true;
    } catch {
      return false;
    } finally {
      isLoading.value = false;
    }
  };

  const isTopLevel = computed<boolean>( () => form.parentId === null );

  const selectedParentCategory = computed<CategoryDto | null>( () => {
    if ( form.parentId === null ) {
      return null;
    }

    return getCategoryById( form.parentId ) ?? null;
  } );

  const canChangeParentToSubCategory = computed<boolean>( () => {
    if ( mode.value === 'edit' && editingTarget.value?.type === 'category' ) {
      const existing = getCategoryById( editingTarget.value.id );
      return ( existing?.subCategories.length ?? 0 ) === 0;
    }

    return true;
  } );

  const availableParentOptions = computed<CategoryDto[]>( () => {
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
  watch( () => form.parentId, () => {
    clearValidationErrors( 'slug', 'eyebrow', 'description' );
  } );

  const assignFormState = ( nextState: CategoryFormState ) => {
    isSuppressingSync.value = true;
    Object.assign( form, nextState );
    validationErrors.value = {};
    isSuppressingSync.value = false;
  };

  const resetToCreate = ( parentId: number | null = null ) => {
    mode.value = 'create';
    editingTarget.value = null;
    isSlugManual.value = false;
    assignFormState( createEmptyFormState( parentId ) );
  };

  const startCreateCategory = () => {
    if ( isSubmitting.value ) {
      return;
    }

    resetToCreate( null );
  };

  const startCreateSubCategory = ( parentId: number ) => {
    if ( isSubmitting.value ) {
      return;
    }

    resetToCreate( parentId );
    if ( !expandedCategoryIds.value.includes( parentId ) ) {
      expandedCategoryIds.value = [ ...expandedCategoryIds.value, parentId ];
    }
  };

  const startEditCategory = ( category: CategoryDto ) => {
    if ( isSubmitting.value ) {
      return;
    }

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
      seoTitle: category.seoTitle ?? '',
      seoDescription: category.seoDescription ?? ''
    } );
  };

  const startEditSubCategory = ( parent: CategoryDto, sub: SubCategoryDto ) => {
    if ( isSubmitting.value ) {
      return;
    }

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
      seoTitle: sub.seoTitle ?? '',
      seoDescription: sub.seoDescription ?? ''
    } );
  };

  const cancelEdit = () => {
    if ( isSubmitting.value ) {
      return;
    }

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
    } else if ( !CATEGORY_SLUG_REGEX.test( trimmedSlug ) ) {
      errors.slug = 'Use apenas letras minúsculas, números e hífens (sem espaços ou acentos).';
    } else if ( trimmedSlug.length > CATEGORY_SLUG_MAX_LENGTH ) {
      errors.slug = `O slug deve ter no máximo ${ CATEGORY_SLUG_MAX_LENGTH } caracteres.`;
    } else if ( isTopLevel.value ) {
      const excludeId = editingTarget.value?.type === 'category' ? editingTarget.value.id : undefined;
      if ( !isCategorySlugAvailable( trimmedSlug, excludeId ) ) {
        errors.slug = 'Já existe outra categoria principal com este slug.';
      }
    } else if ( form.parentId !== null ) {
      const excludeSubId = editingTarget.value?.type === 'subcategory' ? editingTarget.value.id : undefined;
      if ( !isSubCategorySlugAvailable( form.parentId, trimmedSlug, excludeSubId ) ) {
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
    }

    validationErrors.value = errors;
    return Object.keys( errors ).length === 0;
  };

  const ensureParentExpanded = ( parentId: number ) => {
    if ( !expandedCategoryIds.value.includes( parentId ) ) {
      expandedCategoryIds.value = [ ...expandedCategoryIds.value, parentId ];
    }
  };

  const submitForm = async (): Promise<CategoryFormSubmitResult> => {
    if ( isSubmitting.value ) {
      return { ok: false };
    }

    if ( !validateForm() ) {
      return { ok: false, validationFailed: true };
    }

    const normalizedName = form.name.trim();
    const normalizedSlug = form.slug.trim().toLowerCase();
    const normalizedEyebrow = form.eyebrow.trim();
    const normalizedDescription = form.description.trim();
    const seoTitle = form.seoTitle.trim() || null;
    const seoDescription = form.seoDescription.trim() || null;

    isSubmitting.value = true;
    try {
      if ( mode.value === 'create' ) {
        if ( form.parentId === null ) {
          const created = await createCategoryApi( {
            name: normalizedName,
            slug: normalizedSlug,
            eyebrow: normalizedEyebrow,
            description: normalizedDescription,
            seoTitle,
            seoDescription
          } );
          const refreshed = await loadCategories();
          resetToCreate( null );
          return { ok: true, refreshFailed: !refreshed, action: 'created-category', itemName: created.name };
        }

        const parentName = getCategoryById( form.parentId )?.name ?? '';
        const createdSub = await createSubCategoryApi( form.parentId, {
          name: normalizedName,
          slug: normalizedSlug,
          seoTitle,
          seoDescription
        } );
        const refreshed = await loadCategories();
        ensureParentExpanded( createdSub.categoryId );
        resetToCreate( null );
        return { ok: true, refreshFailed: !refreshed, action: 'created-subcategory', itemName: createdSub.name, parentName };
      }

      const target = editingTarget.value;
      if ( !target ) {
        return { ok: false };
      }

      if ( target.type === 'category' ) {
        if ( form.parentId === null ) {
          const updated = await updateCategoryApi( target.id, {
            name: normalizedName,
            slug: normalizedSlug,
            eyebrow: normalizedEyebrow,
            description: normalizedDescription,
            seoTitle,
            seoDescription
          } );
          const refreshed = await loadCategories();
          resetToCreate( null );
          return { ok: true, refreshFailed: !refreshed, action: 'updated-category', itemName: updated.name };
        }

        const targetParentName = getCategoryById( form.parentId )?.name ?? '';
        const demoted = await demoteCategoryApi( target.id, {
          targetCategoryId: form.parentId,
          name: normalizedName,
          slug: normalizedSlug,
          seoTitle,
          seoDescription
        } );
        const refreshed = await loadCategories();
        ensureParentExpanded( demoted.categoryId );
        resetToCreate( null );
        return { ok: true, refreshFailed: !refreshed, action: 'demoted', itemName: demoted.name, parentName: targetParentName };
      }

      // Editing an existing subcategory
      if ( form.parentId === null ) {
        const promoted = await promoteSubCategoryApi( target.id, {
          name: normalizedName,
          slug: normalizedSlug,
          eyebrow: normalizedEyebrow,
          description: normalizedDescription,
          seoTitle,
          seoDescription
        } );
        const refreshed = await loadCategories();
        resetToCreate( null );
        return { ok: true, refreshFailed: !refreshed, action: 'promoted', itemName: promoted.name };
      }

      const targetParentName = getCategoryById( form.parentId )?.name ?? '';
      const updatedSub = await updateSubCategoryApi( target.id, {
        categoryId: form.parentId,
        name: normalizedName,
        slug: normalizedSlug,
        seoTitle,
        seoDescription
      } );
      const refreshed = await loadCategories();
      ensureParentExpanded( updatedSub.categoryId );
      resetToCreate( null );
      return { ok: true, refreshFailed: !refreshed, action: 'updated-subcategory', itemName: updatedSub.name, parentName: targetParentName };
    } catch ( error ) {
      if ( axios.isAxiosError( error ) && error.response?.status === 409 ) {
        validationErrors.value = {
          ...validationErrors.value,
          slug: isTopLevel.value
            ? 'Já existe outra categoria principal com este slug.'
            : 'Já existe uma subcategoria com este slug na categoria pai selecionada.'
        };
        return { ok: false, errorMessage: validationErrors.value.slug };
      }

      return {
        ok: false,
        errorMessage: extractApiErrorMessage( error, 'Não foi possível salvar a categoria.' )
      };
    } finally {
      isSubmitting.value = false;
    }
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

  const toggleExpand = ( categoryId: number ) => {
    if ( expandedCategoryIds.value.includes( categoryId ) ) {
      expandedCategoryIds.value = expandedCategoryIds.value.filter( ( id ) => id !== categoryId );
    } else {
      expandedCategoryIds.value = [ ...expandedCategoryIds.value, categoryId ];
    }
  };

  const expandableFilteredIds = computed<number[]>( () => {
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

  const isCategorySelected = ( categoryId: number ): boolean => {
    return selectedCategoryIds.value.has( categoryId );
  };

  const isSubCategorySelected = ( parentId: number, subId: number ): boolean => {
    return selectedCategoryIds.value.has( parentId ) || selectedSubCategoryIds.value.has( subId );
  };

  const toggleCategorySelection = ( categoryId: number ) => {
    const nextCategories = new Set( selectedCategoryIds.value );
    if ( nextCategories.has( categoryId ) ) {
      nextCategories.delete( categoryId );
      selectedCategoryIds.value = nextCategories;
      return;
    }

    nextCategories.add( categoryId );
    selectedCategoryIds.value = nextCategories;

    // Remove redundant individual subcategory selections under the selected parent
    const parent = getCategoryById( categoryId );
    if ( parent && parent.subCategories.length > 0 ) {
      const nextSubs = new Set( selectedSubCategoryIds.value );
      for ( const sub of parent.subCategories ) {
        nextSubs.delete( sub.id );
      }
      selectedSubCategoryIds.value = nextSubs;
    }
  };

  const toggleSubCategorySelection = ( parentId: number, subId: number ) => {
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

  // Deletion impact & confirmation
  const deleteDialogOpen = computed<boolean>( {
    get: () => deleteSelection.value !== null,
    set: ( open: boolean ) => {
      if ( !open && !isDeleting.value ) {
        deleteImpactRequestId += 1;
        deleteSelection.value = null;
        deleteImpactData.value = null;
        isAnalyzingDelete.value = false;
      }
    }
  } );

  const deleteImpact = computed<CategoryDeleteDialogImpact | null>( () => {
    if ( !deleteImpactData.value ) {
      return null;
    }

    const deletedCategoryIdSet = new Set( deleteImpactData.value.deletedCategoryIds );
    const deletedCategories = categories.value.filter( ( category ) => deletedCategoryIdSet.has( category.id ) );

    const standaloneDeletedSubCategories: { parent: CategoryDto; sub: SubCategoryDto }[] = [];
    for ( const subId of deleteImpactData.value.standaloneDeletedSubCategoryIds ) {
      const located = getSubCategoryById( subId );
      if ( located ) {
        standaloneDeletedSubCategories.push( located );
      }
    }

    return {
      deletedCategories,
      standaloneDeletedSubCategories,
      impact: deleteImpactData.value
    };
  } );

  const openDeleteForSelection = async ( selection: CategoryDeletionSelection ): Promise<boolean> => {
    const requestId = ++deleteImpactRequestId;
    deleteSelection.value = selection;
    deleteImpactData.value = null;
    isAnalyzingDelete.value = true;

    try {
      const impactResult = await analyzeCategoryDeletionApi( selection );
      if ( requestId !== deleteImpactRequestId || deleteSelection.value === null ) {
        return true;
      }

      deleteImpactData.value = impactResult;
      return true;
    } catch {
      if ( requestId !== deleteImpactRequestId ) {
        return true;
      }

      deleteSelection.value = null;
      deleteImpactData.value = null;
      return false;
    } finally {
      if ( requestId === deleteImpactRequestId ) {
        isAnalyzingDelete.value = false;
      }
    }
  };

  const openSingleCategoryDelete = ( categoryId: number ) => {
    return openDeleteForSelection( { categoryIds: [ categoryId ], subCategoryIds: [] } );
  };

  const openSingleSubCategoryDelete = ( subId: number ) => {
    return openDeleteForSelection( { categoryIds: [], subCategoryIds: [ subId ] } );
  };

  const openBulkDelete = () => {
    if ( selectedCount.value === 0 ) {
      return Promise.resolve( false );
    }

    return openDeleteForSelection( {
      categoryIds: Array.from( selectedCategoryIds.value ),
      subCategoryIds: Array.from( selectedSubCategoryIds.value )
    } );
  };

  const confirmDelete = async (): Promise<ConfirmDeleteResult | null> => {
    if ( !deleteSelection.value || !deleteImpactData.value || isAnalyzingDelete.value || isDeleting.value ) {
      return null;
    }

    isDeleting.value = true;
    try {
      const result = await deleteCategoriesApi( deleteSelection.value );
      deleteSelection.value = null;
      deleteImpactData.value = null;

      const refreshed = await loadCategories();

      return {
        ...result,
        refreshFailed: !refreshed
      };
    } finally {
      isDeleting.value = false;
    }
  };

  return { isLoading, isSubmitting, isAnalyzingDelete, isDeleting, loadCategories, mode, editingTarget, form, isSlugManual, validationErrors, isTopLevel, selectedParentCategory, canChangeParentToSubCategory, availableParentOptions, searchQuery, paginatedEntries, totalFiltered, page, pageSize, pageRangeStart, pageRangeEnd, hasExpandableCategories, areAllExpanded, selectedCount, pageSelectionState, selectAllMatching, showSelectAllBanner, deleteDialogOpen, deleteImpact, startCreateCategory, startCreateSubCategory, startEditCategory, startEditSubCategory, cancelEdit, updateSlugManual, regenerateSlug, submitForm, isCategoryExpanded, toggleExpand, toggleExpandAll, isCategorySelected, isSubCategorySelected, toggleCategorySelection, toggleSubCategorySelection, togglePageSelection, selectAllFiltered, clearSelection, openSingleCategoryDelete, openSingleSubCategoryDelete, openBulkDelete, confirmDelete };
};
