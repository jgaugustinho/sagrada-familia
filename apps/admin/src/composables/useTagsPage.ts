import axios from 'axios';
import { computed, reactive, ref, watch } from 'vue';
import { matchesCatalogSearch, normalizeBasicSearchText, normalizeCatalogSearchText, TAG_ALIAS_MAX_LENGTH, TAG_ALIASES_MAX_COUNT, TAG_GROUPS, TAG_NAME_MAX_LENGTH, TAG_SLUG_MAX_LENGTH, TAG_SLUG_REGEX, type DeleteTagsResultDto, type TagDto, type TagGroup } from '@sagrada-familia/contracts';
import { PAGE_SIZE_OPTIONS, type PageSizeOption } from '@/components/table/types';
import { usePersistedState } from '@/composables/usePersistedState';
import { slugifyText } from '@/data/catalog-taxonomy';
import { TAG_GROUP_META } from '@/lib/tag-groups';
import { createTagApi, deleteTagsApi, fetchTagsApi, updateTagApi } from '@/lib/tags-api';

export type TagFormMode = 'create' | 'edit';
export type TagGroupFilter = 'all' | TagGroup;
export type TagSortColumn = 'name' | 'group' | 'productCount';
export type TagSortDirection = 'asc' | 'desc';

export interface TagFormState {
  name: string;
  slug: string;
  group: TagGroup;
  aliases: string[];
  seoTitle: string;
  seoDescription: string;
}

export interface TagFormSubmitResult {
  ok: boolean;
  validationFailed?: boolean;
  refreshFailed?: boolean;
  errorMessage?: string;
  action?: 'created' | 'updated';
  itemName?: string;
}

export interface ConfirmTagDeleteResult extends DeleteTagsResultDto {
  refreshFailed: boolean;
}

const DEFAULT_GROUP: TagGroup = 'devotion';

const clampSlug = ( value: string ): string => {
  return slugifyText( value ).slice( 0, TAG_SLUG_MAX_LENGTH ).replace( /-+$/, '' );
};

const createEmptyFormState = ( group: TagGroup = DEFAULT_GROUP ): TagFormState => ( {
  name: '',
  slug: '',
  group,
  aliases: [],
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

export const useTagsPage = () => {
  // Server-backed tags state (local to /tags)
  const tags = ref<TagDto[]>( [] );
  const isLoading = ref<boolean>( false );
  const isSubmitting = ref<boolean>( false );
  const isDeleting = ref<boolean>( false );

  // Form state
  const mode = ref<TagFormMode>( 'create' );
  const editingTagId = ref<number | null>( null );
  const form = reactive<TagFormState>( createEmptyFormState() );
  const isSlugManual = ref<boolean>( false );
  const validationErrors = ref<Record<string, string>>( {} );
  const isSuppressingSync = ref<boolean>( false );

  // Table filter, search, sort & pagination state
  const activeGroup = ref<TagGroupFilter>( 'all' );
  const searchQuery = ref<string>( '' );
  const sortBy = ref<TagSortColumn>( 'name' );
  const sortDirection = ref<TagSortDirection>( 'asc' );
  const page = ref<number>( 1 );
  const pageSize = usePersistedState<PageSizeOption>( 'sf_admin_tags_page_size', 10 );
  if ( !PAGE_SIZE_OPTIONS.includes( pageSize.value ) ) {
    pageSize.value = 10;
  }

  // Bulk selection & instant delete dialog state
  const selectedTagIds = ref<Set<number>>( new Set() );
  const deleteTargets = ref<TagDto[] | null>( null );

  const assignFormState = ( nextState: TagFormState ) => {
    isSuppressingSync.value = true;
    Object.assign( form, nextState );
    validationErrors.value = {};
    isSuppressingSync.value = false;
  };

  const resetToCreate = ( group: TagGroup = DEFAULT_GROUP ) => {
    mode.value = 'create';
    editingTagId.value = null;
    isSlugManual.value = false;
    assignFormState( createEmptyFormState( group ) );
  };

  const loadTags = async (): Promise<boolean> => {
    isLoading.value = true;
    try {
      tags.value = await fetchTagsApi();

      // Reconcile local selection and active edit target against the committed server state.
      const validIds = new Set( tags.value.map( ( tag ) => tag.id ) );
      selectedTagIds.value = new Set(
        Array.from( selectedTagIds.value ).filter( ( id ) => validIds.has( id ) )
      );

      if ( editingTagId.value !== null && !validIds.has( editingTagId.value ) ) {
        resetToCreate( DEFAULT_GROUP );
      }

      return true;
    } catch {
      return false;
    } finally {
      isLoading.value = false;
    }
  };

  const isSlugAvailable = ( slug: string, excludeTagId?: number | null ): boolean => {
    const normalized = slugifyText( slug );
    if ( !normalized ) {
      return false;
    }

    return !tags.value.some( ( tag ) => (
      tag.id !== excludeTagId && tag.slug.toLowerCase() === normalized
    ) );
  };

  const clearValidationErrors = ( ...keys: string[] ) => {
    if ( !keys.some( ( key ) => Boolean( validationErrors.value[ key ] ) ) ) {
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
  watch( () => form.group, () => clearValidationErrors( 'group' ) );

  const startCreate = ( keepGroup = false ) => {
    if ( isSubmitting.value ) {
      return;
    }

    resetToCreate( keepGroup ? form.group : DEFAULT_GROUP );
  };

  const startEdit = ( tag: TagDto ) => {
    if ( isSubmitting.value ) {
      return;
    }

    mode.value = 'edit';
    editingTagId.value = tag.id;
    isSlugManual.value = true;
    assignFormState( {
      name: tag.name,
      slug: tag.slug,
      group: tag.group,
      aliases: [ ...tag.aliases ],
      seoTitle: tag.seoTitle ?? '',
      seoDescription: tag.seoDescription ?? ''
    } );
  };

  const cancelEdit = () => {
    if ( isSubmitting.value ) {
      return;
    }

    resetToCreate( DEFAULT_GROUP );
  };

  const updateSlugManual = ( value: string ) => {
    isSlugManual.value = true;
    form.slug = value.slice( 0, TAG_SLUG_MAX_LENGTH );
  };

  const regenerateSlug = () => {
    isSlugManual.value = false;
    form.slug = clampSlug( form.name );
  };

  const addAlias = ( raw: string ): { ok: boolean; error?: string } => {
    const trimmed = raw.trim();
    if ( !trimmed ) {
      return { ok: false };
    }

    if ( trimmed.length > TAG_ALIAS_MAX_LENGTH ) {
      return { ok: false, error: `Cada sinônimo deve ter no máximo ${ TAG_ALIAS_MAX_LENGTH } caracteres.` };
    }

    if ( form.aliases.length >= TAG_ALIASES_MAX_COUNT ) {
      return { ok: false, error: `Limite de ${ TAG_ALIASES_MAX_COUNT } sinônimos por tag atingido.` };
    }

    const canonical = normalizeCatalogSearchText( trimmed );
    if ( !canonical ) {
      return { ok: false, error: 'Informe um sinônimo válido.' };
    }

    if ( canonical === normalizeCatalogSearchText( form.name ) ) {
      return { ok: false, error: 'Este termo já equivale ao nome principal da tag.' };
    }

    if ( form.aliases.some( ( alias ) => normalizeCatalogSearchText( alias ) === canonical ) ) {
      return { ok: false, error: 'Este sinônimo já foi adicionado.' };
    }

    form.aliases.push( trimmed );
    return { ok: true };
  };

  const removeAlias = ( index: number ) => {
    if ( index >= 0 && index < form.aliases.length ) {
      form.aliases.splice( index, 1 );
    }
  };

  const similarExistingTag = computed<TagDto | null>( () => {
    const canonicalName = normalizeCatalogSearchText( form.name );
    if ( !canonicalName ) {
      return null;
    }

    const excludeId = mode.value === 'edit' ? editingTagId.value : null;
    return tags.value.find( ( tag ) => {
      if ( tag.id === excludeId ) {
        return false;
      }

      return normalizeCatalogSearchText( tag.name ) === canonicalName
        || tag.aliases.some( ( alias ) => normalizeCatalogSearchText( alias ) === canonicalName );
    } ) ?? null;
  } );

  const validateForm = (): boolean => {
    const errors: Record<string, string> = {};
    const trimmedName = form.name.trim();
    const trimmedSlug = form.slug.trim().toLowerCase();

    if ( !TAG_GROUPS.includes( form.group ) ) {
      errors.group = 'Selecione um grupo válido.';
    }

    if ( !trimmedName ) {
      errors.name = 'Informe o nome da tag.';
    } else if ( trimmedName.length > TAG_NAME_MAX_LENGTH ) {
      errors.name = `O nome deve ter no máximo ${ TAG_NAME_MAX_LENGTH } caracteres.`;
    }

    if ( !trimmedSlug ) {
      errors.slug = 'Informe o slug da tag.';
    } else if ( !TAG_SLUG_REGEX.test( trimmedSlug ) ) {
      errors.slug = 'Use apenas letras minúsculas, números e hífens (sem espaços ou acentos).';
    } else if ( trimmedSlug.length > TAG_SLUG_MAX_LENGTH ) {
      errors.slug = `O slug deve ter no máximo ${ TAG_SLUG_MAX_LENGTH } caracteres.`;
    } else if ( !isSlugAvailable( trimmedSlug, mode.value === 'edit' ? editingTagId.value : null ) ) {
      errors.slug = 'Já existe outra tag com este slug.';
    }

    validationErrors.value = errors;
    return Object.keys( errors ).length === 0;
  };

  const submitForm = async (): Promise<TagFormSubmitResult> => {
    if ( isSubmitting.value ) {
      return { ok: false };
    }

    if ( !validateForm() ) {
      return { ok: false, validationFailed: true };
    }

    const payload = {
      name: form.name.trim(),
      slug: form.slug.trim().toLowerCase(),
      group: form.group,
      aliases: [ ...form.aliases ],
      seoTitle: form.seoTitle.trim() || null,
      seoDescription: form.seoDescription.trim() || null
    };

    isSubmitting.value = true;
    try {
      if ( mode.value === 'create' ) {
        const created = await createTagApi( payload );
        const refreshed = await loadTags();
        // Keep the selected group so batch creation of tags in the same group stays seamless.
        resetToCreate( payload.group );
        return { ok: true, refreshFailed: !refreshed, action: 'created', itemName: created.name };
      }

      if ( editingTagId.value === null ) {
        return { ok: false };
      }

      const updated = await updateTagApi( editingTagId.value, payload );
      const refreshed = await loadTags();
      resetToCreate( DEFAULT_GROUP );
      return { ok: true, refreshFailed: !refreshed, action: 'updated', itemName: updated.name };
    } catch ( error ) {
      if ( axios.isAxiosError( error ) && error.response?.status === 409 ) {
        validationErrors.value = {
          ...validationErrors.value,
          slug: 'Já existe outra tag com este slug.'
        };
        return { ok: false, errorMessage: validationErrors.value.slug };
      }

      return {
        ok: false,
        errorMessage: extractApiErrorMessage( error, 'Não foi possível salvar a tag.' )
      };
    } finally {
      isSubmitting.value = false;
    }
  };

  // Group counts, search & pagination
  const groupCounts = computed<Record<TagGroupFilter, number>>( () => {
    const counts: Record<TagGroupFilter, number> = {
      all: tags.value.length,
      devotion: 0,
      sacrament: 0,
      seasonal: 0
    };

    for ( const tag of tags.value ) {
      counts[ tag.group ] += 1;
    }

    return counts;
  } );

  const normalizedQuery = computed<string>( () => normalizeBasicSearchText( searchQuery.value ) );

  const filteredTags = computed<TagDto[]>( () => {
    const rawQuery = searchQuery.value.trim();
    const groupFilter = activeGroup.value;

    return tags.value.filter( ( tag ) => {
      if ( groupFilter !== 'all' && tag.group !== groupFilter ) {
        return false;
      }

      if ( !rawQuery ) {
        return true;
      }

      return matchesCatalogSearch( tag.name, rawQuery )
        || matchesCatalogSearch( tag.slug, rawQuery )
        || tag.aliases.some( ( alias ) => matchesCatalogSearch( alias, rawQuery ) );
    } );
  } );

  const sortedTags = computed<TagDto[]>( () => {
    const list = [ ...filteredTags.value ];
    const direction = sortDirection.value === 'asc' ? 1 : -1;

    list.sort( ( a, b ) => {
      switch ( sortBy.value ) {
        case 'name':
          return a.name.localeCompare( b.name, 'pt-BR' ) * direction;
        case 'group': {
          const groupDiff = TAG_GROUP_META[ a.group ].label.localeCompare( TAG_GROUP_META[ b.group ].label, 'pt-BR' ) * direction;
          return groupDiff !== 0 ? groupDiff : a.name.localeCompare( b.name, 'pt-BR' );
        }
        case 'productCount': {
          const countDiff = ( a.productCount - b.productCount ) * direction;
          return countDiff !== 0 ? countDiff : a.name.localeCompare( b.name, 'pt-BR' );
        }
      }
    } );

    return list;
  } );

  const toggleSort = ( column: TagSortColumn ) => {
    if ( sortBy.value === column ) {
      sortDirection.value = sortDirection.value === 'asc' ? 'desc' : 'asc';
    } else {
      sortBy.value = column;
      sortDirection.value = column === 'productCount' ? 'desc' : 'asc';
    }
  };

  const totalFiltered = computed<number>( () => filteredTags.value.length );
  const totalPages = computed<number>( () => Math.max( 1, Math.ceil( totalFiltered.value / pageSize.value ) ) );

  watch( [ activeGroup, normalizedQuery, sortBy, sortDirection, pageSize ], () => {
    page.value = 1;
  } );

  watch( totalPages, ( nextTotal ) => {
    if ( page.value > nextTotal ) {
      page.value = nextTotal;
    }
  } );

  const paginatedTags = computed<TagDto[]>( () => {
    const start = ( page.value - 1 ) * pageSize.value;
    return sortedTags.value.slice( start, start + pageSize.value );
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

  const hasActiveFilters = computed<boolean>( () => {
    return activeGroup.value !== 'all' || searchQuery.value.trim().length > 0;
  } );

  const clearFilters = () => {
    activeGroup.value = 'all';
    searchQuery.value = '';
  };

  // Bulk selection
  const selectedCount = computed<number>( () => selectedTagIds.value.size );

  const isTagSelected = ( tagId: number ): boolean => {
    return selectedTagIds.value.has( tagId );
  };

  const toggleTagSelection = ( tagId: number ) => {
    const next = new Set( selectedTagIds.value );
    if ( next.has( tagId ) ) {
      next.delete( tagId );
    } else {
      next.add( tagId );
    }
    selectedTagIds.value = next;
  };

  const pageSelectionState = computed<boolean | 'indeterminate'>( () => {
    const pageRows = paginatedTags.value;
    if ( pageRows.length === 0 ) {
      return false;
    }

    const selectedOnPage = pageRows.filter( ( tag ) => selectedTagIds.value.has( tag.id ) ).length;
    if ( selectedOnPage === pageRows.length ) {
      return true;
    }

    return selectedOnPage > 0 ? 'indeterminate' : false;
  } );

  const togglePageSelection = () => {
    const pageRows = paginatedTags.value;
    if ( pageRows.length === 0 ) {
      return;
    }

    const allSelectedOnPage = pageRows.every( ( tag ) => selectedTagIds.value.has( tag.id ) );
    const next = new Set( selectedTagIds.value );

    for ( const tag of pageRows ) {
      if ( allSelectedOnPage ) {
        next.delete( tag.id );
      } else {
        next.add( tag.id );
      }
    }

    selectedTagIds.value = next;
  };

  const selectAllMatching = computed<boolean>( () => {
    if ( filteredTags.value.length === 0 ) {
      return false;
    }

    return filteredTags.value.every( ( tag ) => selectedTagIds.value.has( tag.id ) );
  } );

  const showSelectAllBanner = computed<boolean>( () => {
    const pageRows = paginatedTags.value;
    if ( pageRows.length === 0 || totalFiltered.value <= pageRows.length ) {
      return false;
    }

    return pageRows.every( ( tag ) => selectedTagIds.value.has( tag.id ) );
  } );

  const selectAllFiltered = () => {
    const next = new Set( selectedTagIds.value );
    for ( const tag of filteredTags.value ) {
      next.add( tag.id );
    }
    selectedTagIds.value = next;
  };

  const clearSelection = () => {
    selectedTagIds.value = new Set();
  };

  // Instant delete confirmation (no extra API call needed; ProductTag cascades without deleting products)
  const deleteDialogOpen = computed<boolean>( {
    get: () => deleteTargets.value !== null,
    set: ( open: boolean ) => {
      if ( !open && !isDeleting.value ) {
        deleteTargets.value = null;
      }
    }
  } );

  const openSingleDelete = ( tag: TagDto ) => {
    deleteTargets.value = [ tag ];
  };

  const openBulkDelete = () => {
    if ( selectedTagIds.value.size === 0 ) {
      return;
    }

    const selected = tags.value.filter( ( tag ) => selectedTagIds.value.has( tag.id ) );
    if ( selected.length > 0 ) {
      deleteTargets.value = selected;
    }
  };

  const confirmDelete = async (): Promise<ConfirmTagDeleteResult | null> => {
    if ( !deleteTargets.value || deleteTargets.value.length === 0 || isDeleting.value ) {
      return null;
    }

    const idsToDelete = deleteTargets.value.map( ( tag ) => tag.id );
    isDeleting.value = true;
    try {
      const result = await deleteTagsApi( { ids: idsToDelete } );
      deleteTargets.value = null;

      const deletedSet = new Set( idsToDelete );
      selectedTagIds.value = new Set(
        Array.from( selectedTagIds.value ).filter( ( id ) => !deletedSet.has( id ) )
      );
      if ( editingTagId.value !== null && deletedSet.has( editingTagId.value ) ) {
        resetToCreate( DEFAULT_GROUP );
      }

      const refreshed = await loadTags();
      return {
        ...result,
        refreshFailed: !refreshed
      };
    } finally {
      isDeleting.value = false;
    }
  };

  return { isLoading, isSubmitting, isDeleting, loadTags, mode, editingTagId, form, isSlugManual, validationErrors, similarExistingTag, activeGroup, searchQuery, sortBy, sortDirection, toggleSort, groupCounts, paginatedTags, totalFiltered, page, pageSize, pageRangeStart, pageRangeEnd, hasActiveFilters, clearFilters, selectedCount, isTagSelected, toggleTagSelection, pageSelectionState, togglePageSelection, selectAllMatching, showSelectAllBanner, selectAllFiltered, clearSelection, deleteTargets, deleteDialogOpen, openSingleDelete, openBulkDelete, confirmDelete, startCreate, startEdit, cancelEdit, updateSlugManual, regenerateSlug, addAlias, removeAlias, submitForm };
};
