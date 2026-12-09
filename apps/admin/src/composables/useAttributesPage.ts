import axios from 'axios';
import { computed, reactive, ref, watch } from 'vue';
import { PAGE_SIZE_OPTIONS, type PageSizeOption } from '@/components/table/types';
import { usePersistedState } from '@/composables/usePersistedState';
import { slugifyText } from '@/data/catalog-taxonomy';
import { ATTRIBUTE_TYPE_META } from '@/lib/attribute-types';
import { analyzeAttributeDeletionImpactApi, analyzeAttributeUpdateImpactApi, createAttributeApi, deleteAttributesApi, fetchAttributesApi, updateAttributeApi } from '@/lib/attributes-api';
import { ATTRIBUTE_NAME_MAX_LENGTH, ATTRIBUTE_SLUG_MAX_LENGTH, ATTRIBUTE_SLUG_REGEX, ATTRIBUTE_TYPES, ATTRIBUTE_UNIT_MAX_LENGTH, ATTRIBUTE_VALUE_MAX_LENGTH, ATTRIBUTE_VALUES_MAX_COUNT, matchesCatalogSearch, normalizeBasicSearchText, normalizeCatalogSearchText, type AttributeDeletionImpactDto, type AttributeDto, type AttributeType, type AttributeUpdateImpactDto, type CreateAttributeRequest, type DeleteAttributesResultDto, type UpdateAttributeRequest } from '@sagrada-familia/contracts';

export type AttributeFormMode = 'create' | 'edit';
export type AttributeTypeFilter = 'all' | AttributeType;
export type AttributeSortColumn = 'name' | 'type' | 'productCount';
export type AttributeSortDirection = 'asc' | 'desc';

export interface AttributeFormState {
  name: string;
  slug: string;
  type: AttributeType;
  values: string[];
  booleanTrueLabel: string;
  booleanFalseLabel: string;
  unit: string;
  isFilterable: boolean;
}

export interface AttributeUpdateChangeItem {
  label: string;
  detail: string;
}

export interface PendingAttributeUpdateContext {
  attributeId: number;
  original: AttributeDto;
  payload: UpdateAttributeRequest;
  changes: AttributeUpdateChangeItem[];
  impact: AttributeUpdateImpactDto | null;
}

export interface AttributeFormSubmitResult {
  ok: boolean;
  validationFailed?: boolean;
  awaitingConfirmation?: boolean;
  refreshFailed?: boolean;
  errorMessage?: string;
  action?: 'created' | 'updated';
  itemName?: string;
}

export interface ConfirmAttributeDeleteResult extends DeleteAttributesResultDto {
  refreshFailed: boolean;
}

const DEFAULT_TYPE: AttributeType = 'free_text';
const DEFAULT_BOOLEAN_TRUE = 'Sim';
const DEFAULT_BOOLEAN_FALSE = 'Não';

const clampSlug = ( value: string ): string => {
  return slugifyText( value ).slice( 0, ATTRIBUTE_SLUG_MAX_LENGTH ).replace( /-+$/, '' );
};

const createEmptyFormState = ( type: AttributeType = DEFAULT_TYPE ): AttributeFormState => ( {
  name: '',
  slug: '',
  type,
  values: [],
  booleanTrueLabel: DEFAULT_BOOLEAN_TRUE,
  booleanFalseLabel: DEFAULT_BOOLEAN_FALSE,
  unit: '',
  isFilterable: type !== 'free_text'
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

const buildUpdateChangesSummary = (
  original: AttributeDto,
  payload: UpdateAttributeRequest
): AttributeUpdateChangeItem[] => {
  const changes: AttributeUpdateChangeItem[] = [];

  if ( original.name !== payload.name ) {
    changes.push( { label: 'Nome', detail: `"${ original.name }" → "${ payload.name }"` } );
  }

  if ( original.slug !== payload.slug ) {
    changes.push( { label: 'Slug', detail: `?${ original.slug } → ?${ payload.slug }` } );
  }

  if ( original.isFilterable !== payload.isFilterable ) {
    changes.push( {
      label: 'Exibição nos filtros',
      detail: payload.isFilterable ? 'Ativada (Filtro + Ficha técnica)' : 'Desativada (Apenas ficha técnica)'
    } );
  }

  if ( original.type === 'numeric' && original.unit !== payload.unit ) {
    changes.push( {
      label: 'Unidade',
      detail: `${ original.unit ?? 'Sem unidade' } → ${ payload.unit ?? 'Sem unidade' }`
    } );
  }

  if ( original.type === 'boolean' ) {
    const prevTrue = original.values[ 0 ] ?? DEFAULT_BOOLEAN_TRUE;
    const prevFalse = original.values[ 1 ] ?? DEFAULT_BOOLEAN_FALSE;
    const nextTrue = payload.values[ 0 ] ?? DEFAULT_BOOLEAN_TRUE;
    const nextFalse = payload.values[ 1 ] ?? DEFAULT_BOOLEAN_FALSE;

    if ( prevTrue !== nextTrue || prevFalse !== nextFalse ) {
      changes.push( { label: 'Rótulos booleanos', detail: `${ prevTrue } / ${ prevFalse } → ${ nextTrue } / ${ nextFalse }` } );
    }
  }

  if ( original.type === 'options' ) {
    const origSet = new Set( original.values );
    const nextSet = new Set( payload.values );
    const added = payload.values.filter( ( val ) => !origSet.has( val ) );
    const removed = original.values.filter( ( val ) => !nextSet.has( val ) );

    if ( added.length > 0 ) {
      changes.push( { label: 'Valores adicionados', detail: added.join( ', ' ) } );
    }

    if ( removed.length > 0 ) {
      changes.push( { label: 'Valores removidos', detail: removed.join( ', ' ) } );
    }
  }

  return changes;
};

export const useAttributesPage = () => {
  // Server-backed attributes state (local to /atributos)
  const attributes = ref<AttributeDto[]>( [] );
  const isLoading = ref<boolean>( false );
  const isSubmitting = ref<boolean>( false );
  const isAnalyzingUpdate = ref<boolean>( false );
  const isAnalyzingDelete = ref<boolean>( false );
  const isDeleting = ref<boolean>( false );

  // Form state
  const mode = ref<AttributeFormMode>( 'create' );
  const editingAttributeId = ref<number | null>( null );
  const form = reactive<AttributeFormState>( createEmptyFormState() );
  const isSlugManual = ref<boolean>( false );
  const validationErrors = ref<Record<string, string>>( {} );
  const isSuppressingSync = ref<boolean>( false );

  // Update confirmation modal state
  const pendingUpdateContext = ref<PendingAttributeUpdateContext | null>( null );
  let updateImpactRequestId = 0;

  // Table filter, search, sort & pagination state
  const activeType = ref<AttributeTypeFilter>( 'all' );
  const searchQuery = ref<string>( '' );
  const sortBy = ref<AttributeSortColumn>( 'name' );
  const sortDirection = ref<AttributeSortDirection>( 'asc' );
  const page = ref<number>( 1 );
  const pageSize = usePersistedState<PageSizeOption>( 'sf_admin_attributes_page_size', 10 );
  if ( !PAGE_SIZE_OPTIONS.includes( pageSize.value ) ) {
    pageSize.value = 10;
  }

  // Bulk selection & delete modal state
  const selectedAttributeIds = ref<Set<number>>( new Set() );
  const deleteTargetIds = ref<number[] | null>( null );
  const deleteImpactData = ref<AttributeDeletionImpactDto | null>( null );
  let deleteImpactRequestId = 0;

  const editingAttribute = computed<AttributeDto | null>( () => {
    if ( mode.value !== 'edit' || editingAttributeId.value === null ) {
      return null;
    }

    return attributes.value.find( ( attr ) => attr.id === editingAttributeId.value ) ?? null;
  } );

  const isSlugVisible = computed<boolean>( () => {
    return form.type !== 'free_text' && form.isFilterable;
  } );

  const lockedVariantValueSet = computed<Set<string>>( () => {
    if ( mode.value !== 'edit' || !editingAttribute.value || editingAttribute.value.type !== 'options' ) {
      return new Set();
    }

    return new Set( editingAttribute.value.lockedVariantValues );
  } );

  const isValueLocked = ( value: string ): boolean => {
    return lockedVariantValueSet.value.has( value );
  };

  const assignFormState = ( nextState: AttributeFormState ) => {
    isSuppressingSync.value = true;
    Object.assign( form, nextState );
    validationErrors.value = {};
    isSuppressingSync.value = false;
  };

  const resetToCreate = ( type: AttributeType = DEFAULT_TYPE ) => {
    mode.value = 'create';
    editingAttributeId.value = null;
    isSlugManual.value = false;
    assignFormState( createEmptyFormState( type ) );
  };

  const loadAttributes = async (): Promise<boolean> => {
    isLoading.value = true;
    try {
      attributes.value = await fetchAttributesApi();

      // Reconcile local selection and active edit target against the committed server state.
      const validIds = new Set( attributes.value.map( ( attr ) => attr.id ) );
      selectedAttributeIds.value = new Set(
        Array.from( selectedAttributeIds.value ).filter( ( id ) => validIds.has( id ) )
      );

      if ( editingAttributeId.value !== null && !validIds.has( editingAttributeId.value ) ) {
        resetToCreate( DEFAULT_TYPE );
      }

      return true;
    } catch {
      return false;
    } finally {
      isLoading.value = false;
    }
  };

  const isSlugAvailable = ( slug: string, excludeId?: number | null ): boolean => {
    const normalized = slugifyText( slug );
    if ( !normalized ) {
      return false;
    }

    return !attributes.value.some( ( attr ) => (
      attr.id !== excludeId && attr.slug.toLowerCase() === normalized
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
  watch( () => form.unit, () => clearValidationErrors( 'unit' ) );
  watch( () => form.booleanTrueLabel, () => clearValidationErrors( 'booleanTrueLabel', 'values' ) );
  watch( () => form.booleanFalseLabel, () => clearValidationErrors( 'booleanFalseLabel', 'values' ) );

  watch( isSlugVisible, ( visible ) => {
    if ( isSuppressingSync.value || visible ) {
      return;
    }

    if ( mode.value === 'create' ) {
      isSlugManual.value = false;
      form.slug = clampSlug( form.name );
    }
    clearValidationErrors( 'slug' );
  } );

  const setType = ( nextType: AttributeType ) => {
    if ( mode.value === 'edit' || isSubmitting.value || form.type === nextType ) {
      return;
    }

    const wasFreeText = form.type === 'free_text';
    form.type = nextType;

    if ( nextType === 'free_text' ) {
      form.isFilterable = false;
    } else if ( wasFreeText ) {
      form.isFilterable = true;
    }

    clearValidationErrors( 'type', 'values', 'unit', 'isFilterable', 'booleanTrueLabel', 'booleanFalseLabel' );
  };

  const startCreate = ( keepType = false ) => {
    if ( isSubmitting.value ) {
      return;
    }

    resetToCreate( keepType ? form.type : DEFAULT_TYPE );
  };

  const startEdit = ( attr: AttributeDto ) => {
    if ( isSubmitting.value ) {
      return;
    }

    mode.value = 'edit';
    editingAttributeId.value = attr.id;
    isSlugManual.value = true;
    assignFormState( {
      name: attr.name,
      slug: attr.slug,
      type: attr.type,
      values: attr.type === 'options' ? [ ...attr.values ] : [],
      booleanTrueLabel: attr.type === 'boolean' ? ( attr.values[ 0 ] ?? DEFAULT_BOOLEAN_TRUE ) : DEFAULT_BOOLEAN_TRUE,
      booleanFalseLabel: attr.type === 'boolean' ? ( attr.values[ 1 ] ?? DEFAULT_BOOLEAN_FALSE ) : DEFAULT_BOOLEAN_FALSE,
      unit: attr.type === 'numeric' ? ( attr.unit ?? '' ) : '',
      isFilterable: attr.type === 'free_text' ? false : attr.isFilterable
    } );
  };

  const cancelEdit = () => {
    if ( isSubmitting.value ) {
      return;
    }

    resetToCreate( DEFAULT_TYPE );
  };

  const updateSlugManual = ( value: string ) => {
    isSlugManual.value = true;
    form.slug = value.slice( 0, ATTRIBUTE_SLUG_MAX_LENGTH );
  };

  const regenerateSlug = () => {
    isSlugManual.value = false;
    form.slug = clampSlug( form.name );
  };

  const addValue = ( raw: string ): { ok: boolean; error?: string } => {
    if ( form.type !== 'options' ) {
      return { ok: false };
    }

    const trimmed = raw.trim();
    if ( !trimmed ) {
      return { ok: false };
    }

    if ( trimmed.length > ATTRIBUTE_VALUE_MAX_LENGTH ) {
      return { ok: false, error: `Cada valor deve ter no máximo ${ ATTRIBUTE_VALUE_MAX_LENGTH } caracteres.` };
    }

    if ( form.values.length >= ATTRIBUTE_VALUES_MAX_COUNT ) {
      return { ok: false, error: `Limite de ${ ATTRIBUTE_VALUES_MAX_COUNT } valores por atributo atingido.` };
    }

    const canonical = normalizeBasicSearchText( trimmed );
    if ( !canonical ) {
      return { ok: false, error: 'Informe um valor válido.' };
    }

    if ( form.values.some( ( val ) => normalizeBasicSearchText( val ) === canonical ) ) {
      return { ok: false, error: 'Este valor já foi adicionado.' };
    }

    form.values.push( trimmed );
    clearValidationErrors( 'values' );
    return { ok: true };
  };

  const removeValue = ( index: number ): boolean => {
    if ( index < 0 || index >= form.values.length ) {
      return false;
    }

    const target = form.values[ index ];
    if ( target !== undefined && isValueLocked( target ) ) {
      return false;
    }

    form.values.splice( index, 1 );
    return true;
  };

  const similarExistingAttribute = computed<AttributeDto | null>( () => {
    const canonicalName = normalizeCatalogSearchText( form.name );
    if ( !canonicalName ) {
      return null;
    }

    const excludeId = mode.value === 'edit' ? editingAttributeId.value : null;
    return attributes.value.find( ( attr ) => (
      attr.id !== excludeId && normalizeCatalogSearchText( attr.name ) === canonicalName
    ) ) ?? null;
  } );

  const validateForm = (): boolean => {
    const errors: Record<string, string> = {};
    const trimmedName = form.name.trim();
    const trimmedSlug = form.slug.trim().toLowerCase();

    if ( !ATTRIBUTE_TYPES.includes( form.type ) ) {
      errors.type = 'Selecione um tipo válido.';
    }

    if ( !trimmedName ) {
      errors.name = 'Informe o nome do atributo.';
    } else if ( trimmedName.length > ATTRIBUTE_NAME_MAX_LENGTH ) {
      errors.name = `O nome deve ter no máximo ${ ATTRIBUTE_NAME_MAX_LENGTH } caracteres.`;
    }

    const excludeId = mode.value === 'edit' ? editingAttributeId.value : null;
    if ( isSlugVisible.value ) {
      if ( !trimmedSlug ) {
        errors.slug = 'Informe o slug do atributo.';
      } else if ( !ATTRIBUTE_SLUG_REGEX.test( trimmedSlug ) ) {
        errors.slug = 'Use apenas letras minúsculas, números e hífens (sem espaços ou acentos).';
      } else if ( trimmedSlug.length > ATTRIBUTE_SLUG_MAX_LENGTH ) {
        errors.slug = `O slug deve ter no máximo ${ ATTRIBUTE_SLUG_MAX_LENGTH } caracteres.`;
      } else if ( !isSlugAvailable( trimmedSlug, excludeId ) ) {
        errors.slug = 'Já existe outro atributo com este slug.';
      }
    } else if ( trimmedName && !errors.name ) {
      if ( !trimmedSlug || !ATTRIBUTE_SLUG_REGEX.test( trimmedSlug ) ) {
        errors.name = 'Informe um nome com letras ou números válidos.';
      } else if ( !isSlugAvailable( trimmedSlug, excludeId ) ) {
        errors.name = 'Já existe outro atributo com identificador equivalente.';
      }
    }

    if ( form.type === 'options' && form.values.length === 0 ) {
      errors.values = 'Adicione pelo menos uma opção predefinida.';
    }

    if ( form.type === 'numeric' && form.unit.trim().length > ATTRIBUTE_UNIT_MAX_LENGTH ) {
      errors.unit = `A unidade deve ter no máximo ${ ATTRIBUTE_UNIT_MAX_LENGTH } caracteres.`;
    }

    if ( form.type === 'boolean' ) {
      const trueLabel = form.booleanTrueLabel.trim();
      const falseLabel = form.booleanFalseLabel.trim();

      if ( !trueLabel ) {
        errors.booleanTrueLabel = 'Informe o rótulo da primeira opção.';
      } else if ( trueLabel.length > ATTRIBUTE_VALUE_MAX_LENGTH ) {
        errors.booleanTrueLabel = `Máximo de ${ ATTRIBUTE_VALUE_MAX_LENGTH } caracteres.`;
      }

      if ( !falseLabel ) {
        errors.booleanFalseLabel = 'Informe o rótulo da segunda opção.';
      } else if ( falseLabel.length > ATTRIBUTE_VALUE_MAX_LENGTH ) {
        errors.booleanFalseLabel = `Máximo de ${ ATTRIBUTE_VALUE_MAX_LENGTH } caracteres.`;
      }

      if (
        trueLabel
        && falseLabel
        && normalizeBasicSearchText( trueLabel ) === normalizeBasicSearchText( falseLabel )
      ) {
        errors.booleanFalseLabel = 'Os dois rótulos devem ser distintos.';
      }
    }

    validationErrors.value = errors;
    return Object.keys( errors ).length === 0;
  };

  const buildUpdatePayload = (): UpdateAttributeRequest => {
    const trimmedName = form.name.trim();
    const trimmedSlug = form.slug.trim().toLowerCase();

    switch ( form.type ) {
      case 'options':
        return {
          name: trimmedName,
          slug: trimmedSlug,
          values: [ ...form.values ],
          unit: null,
          isFilterable: form.isFilterable
        };
      case 'free_text':
        return {
          name: trimmedName,
          slug: trimmedSlug,
          values: [],
          unit: null,
          isFilterable: false
        };
      case 'numeric':
        return {
          name: trimmedName,
          slug: trimmedSlug,
          values: [],
          unit: form.unit.trim() || null,
          isFilterable: form.isFilterable
        };
      case 'boolean':
        return {
          name: trimmedName,
          slug: trimmedSlug,
          values: [ form.booleanTrueLabel.trim(), form.booleanFalseLabel.trim() ],
          unit: null,
          isFilterable: form.isFilterable
        };
    }
  };

  const executeUpdate = async (
    attributeId: number,
    payload: UpdateAttributeRequest
  ): Promise<AttributeFormSubmitResult> => {
    isSubmitting.value = true;
    try {
      const updated = await updateAttributeApi( attributeId, payload );
      pendingUpdateContext.value = null;
      const refreshed = await loadAttributes();
      resetToCreate( DEFAULT_TYPE );
      return { ok: true, refreshFailed: !refreshed, action: 'updated', itemName: updated.name };
    } catch ( error ) {
      pendingUpdateContext.value = null;
      if ( axios.isAxiosError( error ) ) {
        const status = error.response?.status;
        if ( status === 409 ) {
          const message = extractApiErrorMessage( error, 'Conflito ao atualizar o atributo.' );
          if ( message.toLowerCase().includes( 'slug' ) ) {
            const fieldKey = isSlugVisible.value ? 'slug' : 'name';
            const errorText = isSlugVisible.value
              ? 'Já existe outro atributo com este slug.'
              : 'Já existe outro atributo com identificador equivalente.';
            validationErrors.value = {
              ...validationErrors.value,
              [ fieldKey ]: errorText
            };
            return { ok: false, errorMessage: errorText };
          }
          await loadAttributes();
          return { ok: false, errorMessage: message };
        }
        if ( status === 404 ) {
          await loadAttributes();
        }
      }

      return {
        ok: false,
        errorMessage: extractApiErrorMessage( error, 'Não foi possível salvar o atributo.' )
      };
    } finally {
      isSubmitting.value = false;
    }
  };

  const updateConfirmDialogOpen = computed<boolean>( {
    get: () => pendingUpdateContext.value !== null,
    set: ( open: boolean ) => {
      if ( !open && !isSubmitting.value ) {
        updateImpactRequestId += 1;
        isAnalyzingUpdate.value = false;
        pendingUpdateContext.value = null;
      }
    }
  } );

  const submitForm = async (): Promise<AttributeFormSubmitResult> => {
    if ( isSubmitting.value || isAnalyzingUpdate.value ) {
      return { ok: false };
    }

    if ( !validateForm() ) {
      return { ok: false, validationFailed: true };
    }

    const basePayload = buildUpdatePayload();

    if ( mode.value === 'create' ) {
      const createPayload: CreateAttributeRequest = {
        ...basePayload,
        type: form.type
      };

      isSubmitting.value = true;
      try {
        const created = await createAttributeApi( createPayload );
        const refreshed = await loadAttributes();
        // Keep the selected type so batch creation of attributes of the same type stays seamless.
        resetToCreate( createPayload.type );
        return { ok: true, refreshFailed: !refreshed, action: 'created', itemName: created.name };
      } catch ( error ) {
        if ( axios.isAxiosError( error ) && error.response?.status === 409 ) {
          const fieldKey = isSlugVisible.value ? 'slug' : 'name';
          const errorText = isSlugVisible.value
            ? 'Já existe outro atributo com este slug.'
            : 'Já existe outro atributo com identificador equivalente.';
          validationErrors.value = {
            ...validationErrors.value,
            [ fieldKey ]: errorText
          };
          return { ok: false, errorMessage: errorText };
        }

        return {
          ok: false,
          errorMessage: extractApiErrorMessage( error, 'Não foi possível salvar o atributo.' )
        };
      } finally {
        isSubmitting.value = false;
      }
    }

    if ( editingAttributeId.value === null || !editingAttribute.value ) {
      return { ok: false };
    }

    const current = editingAttribute.value;
    const changes = buildUpdateChangesSummary( current, basePayload );
    if ( current.productCount === 0 || changes.length === 0 ) {
      return executeUpdate( current.id, basePayload );
    }

    // Warn the admin with affected product counts when modifying an attribute already in use.
    const requestId = ++updateImpactRequestId;
    pendingUpdateContext.value = {
      attributeId: current.id,
      original: current,
      payload: basePayload,
      changes,
      impact: null
    };
    isAnalyzingUpdate.value = true;

    try {
      const impact = await analyzeAttributeUpdateImpactApi( current.id, { values: basePayload.values } );
      if ( requestId !== updateImpactRequestId || !pendingUpdateContext.value ) {
        return { ok: false };
      }

      pendingUpdateContext.value = {
        ...pendingUpdateContext.value,
        impact
      };
      return { ok: true, awaitingConfirmation: true };
    } catch ( error ) {
      if ( requestId === updateImpactRequestId ) {
        pendingUpdateContext.value = null;
      }

      return {
        ok: false,
        errorMessage: extractApiErrorMessage( error, 'Não foi possível verificar os produtos afetados.' )
      };
    } finally {
      if ( requestId === updateImpactRequestId ) {
        isAnalyzingUpdate.value = false;
      }
    }
  };

  const confirmUpdate = async (): Promise<AttributeFormSubmitResult> => {
    const ctx = pendingUpdateContext.value;
    if ( !ctx || !ctx.impact || ctx.impact.blockedVariantValues.length > 0 || isSubmitting.value ) {
      return { ok: false };
    }

    return executeUpdate( ctx.attributeId, ctx.payload );
  };

  // Type counts, search, sort & pagination
  const typeCounts = computed<Record<AttributeTypeFilter, number>>( () => {
    const counts: Record<AttributeTypeFilter, number> = {
      all: attributes.value.length,
      options: 0,
      free_text: 0,
      numeric: 0,
      boolean: 0
    };

    for ( const attr of attributes.value ) {
      counts[ attr.type ] += 1;
    }

    return counts;
  } );

  const normalizedQuery = computed<string>( () => normalizeBasicSearchText( searchQuery.value ) );

  const filteredAttributes = computed<AttributeDto[]>( () => {
    const rawQuery = searchQuery.value.trim();
    const typeFilter = activeType.value;

    return attributes.value.filter( ( attr ) => {
      if ( typeFilter !== 'all' && attr.type !== typeFilter ) {
        return false;
      }

      if ( !rawQuery ) {
        return true;
      }

      return matchesCatalogSearch( attr.name, rawQuery )
        || matchesCatalogSearch( attr.slug, rawQuery )
        || ( attr.unit !== null && matchesCatalogSearch( attr.unit, rawQuery ) )
        || attr.values.some( ( val ) => matchesCatalogSearch( val, rawQuery ) );
    } );
  } );

  const sortedAttributes = computed<AttributeDto[]>( () => {
    const list = [ ...filteredAttributes.value ];
    const direction = sortDirection.value === 'asc' ? 1 : -1;

    list.sort( ( a, b ) => {
      switch ( sortBy.value ) {
        case 'name':
          return a.name.localeCompare( b.name, 'pt-BR' ) * direction;
        case 'type': {
          const typeDiff = ATTRIBUTE_TYPE_META[ a.type ].label.localeCompare( ATTRIBUTE_TYPE_META[ b.type ].label, 'pt-BR' ) * direction;
          return typeDiff !== 0 ? typeDiff : a.name.localeCompare( b.name, 'pt-BR' );
        }
        case 'productCount': {
          const countDiff = ( a.productCount - b.productCount ) * direction;
          return countDiff !== 0 ? countDiff : a.name.localeCompare( b.name, 'pt-BR' );
        }
      }
    } );

    return list;
  } );

  const toggleSort = ( column: AttributeSortColumn ) => {
    if ( sortBy.value === column ) {
      sortDirection.value = sortDirection.value === 'asc' ? 'desc' : 'asc';
    } else {
      sortBy.value = column;
      sortDirection.value = column === 'productCount' ? 'desc' : 'asc';
    }
  };

  const totalFiltered = computed<number>( () => filteredAttributes.value.length );
  const totalPages = computed<number>( () => Math.max( 1, Math.ceil( totalFiltered.value / pageSize.value ) ) );

  watch( [ activeType, normalizedQuery, sortBy, sortDirection, pageSize ], () => {
    page.value = 1;
  } );

  watch( totalPages, ( nextTotal ) => {
    if ( page.value > nextTotal ) {
      page.value = nextTotal;
    }
  } );

  const paginatedAttributes = computed<AttributeDto[]>( () => {
    const start = ( page.value - 1 ) * pageSize.value;
    return sortedAttributes.value.slice( start, start + pageSize.value );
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
    return activeType.value !== 'all' || searchQuery.value.trim().length > 0;
  } );

  const clearFilters = () => {
    activeType.value = 'all';
    searchQuery.value = '';
  };

  // Bulk selection
  const selectedCount = computed<number>( () => selectedAttributeIds.value.size );

  const isAttributeSelected = ( attributeId: number ): boolean => {
    return selectedAttributeIds.value.has( attributeId );
  };

  const toggleAttributeSelection = ( attributeId: number ) => {
    const next = new Set( selectedAttributeIds.value );
    if ( next.has( attributeId ) ) {
      next.delete( attributeId );
    } else {
      next.add( attributeId );
    }
    selectedAttributeIds.value = next;
  };

  const pageSelectionState = computed<boolean | 'indeterminate'>( () => {
    const pageRows = paginatedAttributes.value;
    if ( pageRows.length === 0 ) {
      return false;
    }

    const selectedOnPage = pageRows.filter( ( attr ) => selectedAttributeIds.value.has( attr.id ) ).length;
    if ( selectedOnPage === pageRows.length ) {
      return true;
    }

    return selectedOnPage > 0 ? 'indeterminate' : false;
  } );

  const togglePageSelection = () => {
    const pageRows = paginatedAttributes.value;
    if ( pageRows.length === 0 ) {
      return;
    }

    const allSelectedOnPage = pageRows.every( ( attr ) => selectedAttributeIds.value.has( attr.id ) );
    const next = new Set( selectedAttributeIds.value );

    for ( const attr of pageRows ) {
      if ( allSelectedOnPage ) {
        next.delete( attr.id );
      } else {
        next.add( attr.id );
      }
    }

    selectedAttributeIds.value = next;
  };

  const selectAllMatching = computed<boolean>( () => {
    if ( filteredAttributes.value.length === 0 ) {
      return false;
    }

    return filteredAttributes.value.every( ( attr ) => selectedAttributeIds.value.has( attr.id ) );
  } );

  const showSelectAllBanner = computed<boolean>( () => {
    const pageRows = paginatedAttributes.value;
    if ( pageRows.length === 0 || totalFiltered.value <= pageRows.length ) {
      return false;
    }

    return pageRows.every( ( attr ) => selectedAttributeIds.value.has( attr.id ) );
  } );

  const selectAllFiltered = () => {
    const next = new Set( selectedAttributeIds.value );
    for ( const attr of filteredAttributes.value ) {
      next.add( attr.id );
    }
    selectedAttributeIds.value = next;
  };

  const clearSelection = () => {
    selectedAttributeIds.value = new Set();
  };

  // Deletion impact & confirmation
  const deleteDialogOpen = computed<boolean>( {
    get: () => deleteTargetIds.value !== null,
    set: ( open: boolean ) => {
      if ( !open && !isDeleting.value ) {
        deleteImpactRequestId += 1;
        isAnalyzingDelete.value = false;
        deleteTargetIds.value = null;
        deleteImpactData.value = null;
      }
    }
  } );

  const deleteTargets = computed<AttributeDto[]>( () => {
    if ( !deleteTargetIds.value ) {
      return [];
    }

    const targetSet = new Set( deleteTargetIds.value );
    return attributes.value.filter( ( attr ) => targetSet.has( attr.id ) );
  } );

  const openDeleteAnalysis = async ( ids: number[] ): Promise<boolean> => {
    const uniqueIds = Array.from( new Set( ids ) );
    if ( uniqueIds.length === 0 ) {
      return false;
    }

    const requestId = ++deleteImpactRequestId;
    deleteTargetIds.value = uniqueIds;
    deleteImpactData.value = null;
    isAnalyzingDelete.value = true;

    try {
      const impact = await analyzeAttributeDeletionImpactApi( { ids: uniqueIds } );
      if ( requestId !== deleteImpactRequestId ) {
        return true;
      }

      deleteImpactData.value = impact;
      return true;
    } catch {
      if ( requestId === deleteImpactRequestId ) {
        deleteTargetIds.value = null;
        deleteImpactData.value = null;
      }
      return false;
    } finally {
      if ( requestId === deleteImpactRequestId ) {
        isAnalyzingDelete.value = false;
      }
    }
  };

  const openSingleDelete = ( attr: AttributeDto ): Promise<boolean> => {
    return openDeleteAnalysis( [ attr.id ] );
  };

  const openBulkDelete = async (): Promise<boolean> => {
    if ( selectedAttributeIds.value.size === 0 ) {
      return false;
    }

    return openDeleteAnalysis( Array.from( selectedAttributeIds.value ) );
  };

  const removeBlockedFromDeleteSelection = async (): Promise<boolean> => {
    if ( !deleteImpactData.value ) {
      return false;
    }

    const blockedSet = new Set( deleteImpactData.value.blockedAttributes.map( ( item ) => item.id ) );
    const nextSelected = new Set(
      Array.from( selectedAttributeIds.value ).filter( ( id ) => !blockedSet.has( id ) )
    );
    selectedAttributeIds.value = nextSelected;

    const deletableIds = deleteImpactData.value.deletableIds;
    if ( deletableIds.length === 0 ) {
      deleteTargetIds.value = null;
      deleteImpactData.value = null;
      return true;
    }

    return openDeleteAnalysis( deletableIds );
  };

  const confirmDelete = async (): Promise<ConfirmAttributeDeleteResult | null> => {
    if (
      !deleteImpactData.value
      || deleteImpactData.value.blockedAttributes.length > 0
      || deleteImpactData.value.deletableIds.length === 0
      || isDeleting.value
    ) {
      return null;
    }

    const idsToDelete = [ ...deleteImpactData.value.deletableIds ];
    isDeleting.value = true;
    try {
      const result = await deleteAttributesApi( { ids: idsToDelete } );
      deleteTargetIds.value = null;
      deleteImpactData.value = null;

      const deletedSet = new Set( idsToDelete );
      selectedAttributeIds.value = new Set(
        Array.from( selectedAttributeIds.value ).filter( ( id ) => !deletedSet.has( id ) )
      );
      if ( editingAttributeId.value !== null && deletedSet.has( editingAttributeId.value ) ) {
        resetToCreate( DEFAULT_TYPE );
      }

      const refreshed = await loadAttributes();
      return {
        ...result,
        refreshFailed: !refreshed
      };
    } finally {
      isDeleting.value = false;
    }
  };

  return { isLoading, isSubmitting, isAnalyzingUpdate, isAnalyzingDelete, isDeleting, loadAttributes, mode, editingAttributeId, editingAttribute, form, isSlugManual, validationErrors, isValueLocked, similarExistingAttribute, pendingUpdateContext, updateConfirmDialogOpen, activeType, searchQuery, sortBy, sortDirection, toggleSort, typeCounts, paginatedAttributes, totalFiltered, page, pageSize, pageRangeStart, pageRangeEnd, hasActiveFilters, clearFilters, selectedCount, isAttributeSelected, toggleAttributeSelection, pageSelectionState, togglePageSelection, selectAllMatching, showSelectAllBanner, selectAllFiltered, clearSelection, deleteTargets, deleteImpactData, deleteDialogOpen, openSingleDelete, openBulkDelete, removeBlockedFromDeleteSelection, confirmDelete, setType, startCreate, startEdit, cancelEdit, updateSlugManual, regenerateSlug, addValue, removeValue, submitForm, confirmUpdate };
};
