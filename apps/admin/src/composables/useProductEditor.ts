import { computed, nextTick, onBeforeUnmount, onMounted, reactive, ref, watch, type ComputedRef } from 'vue';
import { isNavigationFailure, NavigationFailureType, onBeforeRouteLeave, onBeforeRouteUpdate, useRouter, type RouteLocationRaw } from 'vue-router';
import { toast } from 'vue-sonner';
import { formatSimpleProductSku, formatVariantProductSku, PRODUCT_SLUG_MAX_LENGTH, slugifyText, type AttributeDto, type CategoryDto, type ProductDetailDto, type ProductStatus, type TagDto } from '@sagrada-familia/contracts';
import { useProductAvailability } from '@/composables/useProductAvailability';
import { extractApiErrorInfo } from '@/lib/api';
import { fetchAttributesApi } from '@/lib/attributes-api';
import { fetchCategoriesApi } from '@/lib/categories-api';
import { computeEffectiveProductStock, getEffectivePriceRangeCents, mapFormStateToSavePayload, mapProductDetailToFormState, validateProductForm, type ProductEditorState, type ProductEditorVariant } from '@/lib/product-editor';
import { createProductApi, duplicateProductApi, fetchProductByIdApi, updateProductApi } from '@/lib/products-api';
import { fetchTagsApi } from '@/lib/tags-api';

const PRODUCT_NOT_FOUND = Symbol( 'PRODUCT_NOT_FOUND' );

const STATUS_TOAST_CLASS: Record<ProductStatus, string> = {
  active: '!border-emerald-600/35 !bg-emerald-50 !text-emerald-950 [&_[data-icon]]:text-emerald-600 [&_[data-description]]:!text-emerald-800',
  draft: '!border-indigo-500/40 !bg-indigo-50 !text-indigo-950 [&_[data-icon]]:text-indigo-600 [&_[data-description]]:!text-indigo-800',
  archived: '!border-slate-400/50 !bg-slate-100 !text-slate-900 [&_[data-icon]]:text-slate-600 [&_[data-description]]:!text-slate-700'
};

const resolveSaveToastTitle = ( nextStatus: ProductStatus, previousStatus?: ProductStatus ): string => {
  if ( nextStatus === 'draft' ) {
    return 'Rascunho salvo com sucesso';
  }

  if ( nextStatus === 'archived' ) {
    return previousStatus === 'archived' ? 'Produto salvo com sucesso' : 'Produto arquivado com sucesso';
  }

  return previousStatus === 'active' ? 'Produto salvo com sucesso' : 'Produto publicado com sucesso';
};

const clampSlug = ( value: string ): string => {
  return slugifyText( value ).slice( 0, PRODUCT_SLUG_MAX_LENGTH ).replace( /-+$/, '' );
};

const extractTrailingVariantSeq = ( sku: string ): number => {
  const match = sku.trim().match( /-(\d{1,6})$/ );
  return match ? Number( match[ 1 ] ) : 0;
};

const buildEmptyState = (): ProductEditorState => ( {
  name: '',
  slug: '',
  status: 'draft',
  sku: '',
  shortDescription: '',
  longDescriptionHtml: '',
  seoTitle: '',
  seoDescription: '',
  priceCents: null,
  compareAtPriceCents: null,
  stock: null,
  trackStock: false,
  images: [],
  categories: [],
  tagIds: [],
  filterAttributes: [],
  hasVariants: false,
  variantAttribute: null,
  variants: []
} );

// Images and read-only server-assigned SKUs are excluded from dirty-tracking.
const serializeFormSnapshot = ( state: ProductEditorState ): string => {
  return JSON.stringify( {
    name: state.name,
    slug: state.slug,
    status: state.status,
    shortDescription: state.shortDescription,
    longDescriptionHtml: state.longDescriptionHtml,
    seoTitle: state.seoTitle,
    seoDescription: state.seoDescription,
    priceCents: state.priceCents,
    compareAtPriceCents: state.compareAtPriceCents,
    stock: state.hasVariants ? null : state.stock,
    trackStock: state.trackStock,
    categories: state.categories,
    tagIds: state.tagIds,
    filterAttributes: state.filterAttributes,
    hasVariants: state.hasVariants,
    variantAttribute: state.variantAttribute,
    variants: state.variants.map( ( { sku: _sku, ...rest } ) => rest )
  } );
};

export const useProductEditor = (
  productId: ComputedRef<number | null>,
  isInvalidId: ComputedRef<boolean>
) => {
  const router = useRouter();

  const availableCategories = ref<CategoryDto[]>( [] );
  const availableTags = ref<TagDto[]>( [] );
  const availableAttributes = ref<AttributeDto[]>( [] );

  const form = reactive<ProductEditorState>( buildEmptyState() );
  const isSlugManual = ref<boolean>( false );
  const isLoading = ref<boolean>( false );
  const isSaving = ref<boolean>( false );
  const isDuplicating = ref<boolean>( false );
  const loadError = ref<string | null>( null );
  const notFound = ref<boolean>( false );
  const loadedProduct = ref<ProductDetailDto | null>( null );
  const savedSnapshot = ref<string>( serializeFormSnapshot( form ) );
  const validationErrors = ref<Record<string, string>>( {} );
  const isSuppressingSync = ref<boolean>( false );

  // Unsaved changes leave & duplicate guard state
  const leaveDialogOpen = ref<boolean>( false );
  const duplicateDialogOpen = ref<boolean>( false );
  const pendingRoute = ref<RouteLocationRaw | null>( null );
  const bypassLeaveGuard = ref<boolean>( false );

  let loadRequestSeq = 0;
  let assignSeq = 0;
  let skipNextRouteLoadId: number | null = null;
  let isUnmounted = false;

  const activeProductId = computed<number | null>( () => productId.value ?? loadedProduct.value?.id ?? null );
  const isEditMode = computed<boolean>( () => activeProductId.value !== null );

  const {
    slugAvailability,
    clearTimers,
    reset: resetAvailability
  } = useProductAvailability( {
    form,
    productId: activeProductId,
    loadedProduct,
    isLoading,
    notFound,
    isSuppressingSync
  } );

  const assignFormState = async ( nextState: ProductEditorState ) => {
    const seq = ++assignSeq;
    isSuppressingSync.value = true;
    bypassLeaveGuard.value = false;
    resetAvailability();
    Object.assign( form, nextState );
    savedSnapshot.value = serializeFormSnapshot( form );
    validationErrors.value = {};
    await nextTick();
    if ( seq === assignSeq ) {
      isSuppressingSync.value = false;
    }
  };

  const loadEditorContext = async () => {
    clearTimers();
    const requestSeq = ++loadRequestSeq;

    if ( isInvalidId.value ) {
      notFound.value = true;
      loadError.value = null;
      isLoading.value = false;
      loadedProduct.value = null;
      await assignFormState( buildEmptyState() );
      return;
    }

    isLoading.value = true;
    loadError.value = null;
    notFound.value = false;

    try {
      const id = productId.value;
      const productPromise = id !== null
        ? fetchProductByIdApi( id ).catch( ( error: unknown ) => {
          const info = extractApiErrorInfo( error, 'Não foi possível carregar os dados do editor.' );
          if ( info.status === 404 ) {
            return PRODUCT_NOT_FOUND;
          }
          throw error;
        } )
        : Promise.resolve( null );

      const [ categories, tags, attributes, product ] = await Promise.all( [
        fetchCategoriesApi(),
        fetchTagsApi(),
        fetchAttributesApi(),
        productPromise
      ] );

      if ( requestSeq !== loadRequestSeq ) {
        return;
      }

      if ( product === PRODUCT_NOT_FOUND ) {
        notFound.value = true;
        loadedProduct.value = null;
        await assignFormState( buildEmptyState() );
        return;
      }

      availableCategories.value = categories;
      availableTags.value = tags;
      availableAttributes.value = attributes;

      if ( id === null ) {
        loadedProduct.value = null;
        isSlugManual.value = false;
        await assignFormState( buildEmptyState() );
        return;
      }

      const detail = product as ProductDetailDto;
      loadedProduct.value = detail;
      isSlugManual.value = true;

      await assignFormState( mapProductDetailToFormState( detail ) );
    } catch ( error ) {
      if ( requestSeq !== loadRequestSeq ) {
        return;
      }

      const info = extractApiErrorInfo( error, 'Não foi possível carregar os dados do editor.' );
      loadError.value = info.message;
    } finally {
      if ( requestSeq === loadRequestSeq ) {
        isLoading.value = false;
      }
    }
  };

  watch( [ productId, isInvalidId ], ( [ nextId ] ) => {
    if ( nextId !== null && nextId === skipNextRouteLoadId ) {
      skipNextRouteLoadId = null;
      return;
    }

    void loadEditorContext();
  }, { immediate: true } );

  const clearValidationErrors = ( ...keys: string[] ) => {
    const hasAny = keys.some( ( key ) => Boolean( validationErrors.value[ key ] ) );
    if ( !hasAny ) {
      return;
    }

    const nextErrors = { ...validationErrors.value };
    for ( const key of keys ) {
      delete nextErrors[ key ];
    }
    validationErrors.value = nextErrors;
  };

  // Auto-generate slug when typing product name unless edited manually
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

  watch( () => form.shortDescription, () => clearValidationErrors( 'shortDescription' ) );

  watch( () => form.categories.some( ( cat ) => cat.isPrimary ), ( hasPrimary ) => {
    if ( hasPrimary ) {
      clearValidationErrors( 'categories' );
    }
  } );

  watch( () => form.slug, () => clearValidationErrors( 'slug' ) );

  watch( () => form.priceCents, ( nextPrice ) => {
    if ( nextPrice !== null && nextPrice > 0 ) {
      clearValidationErrors( 'priceCents' );
    }
  } );

  watch( () => form.compareAtPriceCents, () => clearValidationErrors( 'compareAtPriceCents' ) );
  watch( () => form.stock, ( nextStock ) => {
    clearValidationErrors( 'stock' );
    if ( !isSuppressingSync.value && !form.hasVariants ) {
      form.trackStock = nextStock !== null;
    }
  } );
  watch( () => form.variants, () => clearValidationErrors( 'variants' ), { deep: true } );

  // Enforce parent SKU absence when variants are active
  watch( () => form.hasVariants, ( hasVariants ) => {
    if ( isSuppressingSync.value ) {
      return;
    }

    if ( hasVariants ) {
      form.sku = '';
      if ( form.variants.length > 0 ) {
        const hasTrackedVariant = form.variants.some( ( variant ) => variant.stock !== null );
        form.trackStock = form.stock !== null || hasTrackedVariant;
        form.variants = form.variants.map( ( variant ) => ( {
          ...variant,
          stock: form.trackStock ? Math.max( 0, Math.round( variant.stock ?? form.stock ?? 0 ) ) : null
        } ) );
      } else {
        form.trackStock = form.stock !== null;
      }
      clearValidationErrors( 'priceCents', 'compareAtPriceCents', 'stock' );
      return;
    }

    clearValidationErrors( 'variants' );

    if ( !form.trackStock ) {
      form.stock = null;
    } else if ( form.stock === null ) {
      form.stock = effectiveStock.value ?? 0;
    }

    const savedId = activeProductId.value;
    form.sku = loadedProduct.value?.sku ?? ( savedId !== null ? formatSimpleProductSku( savedId ) : '' );
  } );

  const setSlugManual = ( value: string ) => {
    isSlugManual.value = true;
    form.slug = value.slice( 0, PRODUCT_SLUG_MAX_LENGTH );
  };

  const regenerateSlug = () => {
    isSlugManual.value = false;
    form.slug = clampSlug( form.name );
  };

  const syncVariantMatrix = () => {
    const assignment = form.variantAttribute;
    if ( !assignment || assignment.selectedValues.length === 0 ) {
      form.images = form.images.map( ( img ) => ( { ...img, variantKey: null } ) );
      form.variants = [];
      return;
    }

    const preservedByValue = new Map<string, ProductEditorVariant>();

    for ( const variant of form.variants ) {
      if ( variant.attributeId === assignment.attributeId ) {
        preservedByValue.set( variant.optionValue, variant );
      }
    }

    const savedId = activeProductId.value;
    let nextPreviewSeq = savedId !== null
      ? Math.max(
        loadedProduct.value?.lastVariantSeq ?? 0,
        loadedProduct.value?.variants.length ?? 0,
        ...( loadedProduct.value?.variants ?? [] ).map( ( v ) => extractTrailingVariantSeq( v.sku ) ),
        ...form.variants.map( ( v ) => extractTrailingVariantSeq( v.sku ) )
      )
      : 0;

    const nextVariants: ProductEditorVariant[] = assignment.selectedValues.map( ( optionValue, index ) => {
      const preserved = preservedByValue.get( optionValue );
      if ( preserved ) {
        return {
          ...preserved,
          optionSummary: optionValue
        };
      }

      const previewSku = savedId !== null
        ? formatVariantProductSku( savedId, ++nextPreviewSeq )
        : '';

      return {
        clientKey: `var-${ Date.now() }-${ index + 1 }-${ Math.random().toString( 36 ).slice( 2, 5 ) }`,
        attributeId: assignment.attributeId,
        optionValue,
        optionSummary: optionValue,
        nameOverride: null,
        sku: previewSku,
        priceCents: form.priceCents !== null && form.priceCents > 0 ? form.priceCents : null,
        compareAtPriceCents: form.compareAtPriceCents !== null && form.compareAtPriceCents > 0 ? form.compareAtPriceCents : null,
        stock: form.trackStock ? Math.max( 0, Math.round( form.stock ?? 0 ) ) : null,
        isActive: true
      };
    } );

    const validClientKeys = new Set( nextVariants.map( ( item ) => item.clientKey ) );
    form.images = form.images.map( ( img ) => (
      img.variantKey && !validClientKeys.has( img.variantKey )
        ? { ...img, variantKey: null }
        : img
    ) );
    form.variants = nextVariants;
  };

  const applyPriceToAllVariants = ( priceCents: number ) => {
    const safePrice = Math.max( 0, Math.round( priceCents ) );
    form.variants = form.variants.map( ( variant ) => ( {
      ...variant,
      priceCents: safePrice
    } ) );
  };

  const setTrackStock = ( enabled: boolean ) => {
    form.trackStock = enabled;

    if ( form.hasVariants ) {
      form.variants = form.variants.map( ( variant ) => ( {
        ...variant,
        stock: enabled ? Math.max( 0, Math.round( variant.stock ?? 0 ) ) : null
      } ) );
      clearValidationErrors( 'variants' );
      return;
    }

    if ( enabled && form.stock === null ) {
      form.stock = 0;
    } else if ( !enabled ) {
      form.stock = null;
    }
    clearValidationErrors( 'stock' );
  };

  const applyStockToAllVariants = ( stock: number ) => {
    const safeStock = Math.max( 0, Math.round( stock ) );
    form.trackStock = true;
    form.variants = form.variants.map( ( variant ) => ( {
      ...variant,
      stock: safeStock
    } ) );
  };

  const setAllVariantsActive = ( active: boolean ) => {
    form.variants = form.variants.map( ( variant ) => ( {
      ...variant,
      isActive: active
    } ) );
  };

  const moveAttributeFromFilterToVariant = ( attributeId: number ) => {
    const existingFilter = form.filterAttributes.find( ( item ) => item.attributeId === attributeId );
    form.filterAttributes = form.filterAttributes.filter( ( item ) => item.attributeId !== attributeId );

    form.variantAttribute = {
      attributeId,
      selectedValues: existingFilter ? [ ...existingFilter.textValues ] : []
    };

    syncVariantMatrix();
  };

  const effectiveStock = computed<number | null>( () => {
    if ( form.hasVariants && !form.trackStock ) {
      return null;
    }

    return computeEffectiveProductStock( form.hasVariants, form.variants, form.stock );
  } );

  const effectivePriceRangeCents = computed( () => getEffectivePriceRangeCents( form ) );

  const normalizedSlug = computed<string>( () => slugifyText( form.slug ) );

  const canSaveDraft = computed<boolean>( () => {
    return form.name.trim().length > 0;
  } );

  const isDirty = computed<boolean>( () => {
    if ( notFound.value || isLoading.value || loadError.value !== null ) {
      return false;
    }

    return serializeFormSnapshot( form ) !== savedSnapshot.value;
  } );

  const validateForStatus = ( targetStatus: ProductStatus ): { valid: boolean; firstInvalidSectionId: string | null } => {
    const result = validateProductForm( {
      form,
      targetStatus,
      slugAvailability: slugAvailability.value
    } );
    validationErrors.value = result.errors;
    return {
      valid: Object.keys( result.errors ).length === 0,
      firstInvalidSectionId: result.firstInvalidSectionId
    };
  };

  const applyServerErrorToFields = (
    error: unknown,
    submittedSlug: string
  ): { firstInvalidSectionId: string | null; message: string } => {
    const info = extractApiErrorInfo( error, 'Não foi possível salvar o produto.' );

    if ( info.status === 409 && info.field === 'slug' ) {
      if ( form.slug.trim().toLowerCase() === submittedSlug.trim().toLowerCase() ) {
        clearTimers();
        slugAvailability.value = 'taken';
        validationErrors.value = { ...validationErrors.value, slug: info.message };
      }
      return { firstInvalidSectionId: 'section-identity', message: info.message };
    }

    return { firstInvalidSectionId: null, message: info.message };
  };

  const persistPayload = async (
    targetStatus: ProductStatus
  ): Promise<{ saved: ProductDetailDto | null; firstInvalidSectionId: string | null }> => {
    const payload = mapFormStateToSavePayload( form, targetStatus );
    const submittedSlug = payload.slug ?? '';
    isSaving.value = true;

    try {
      const targetId = activeProductId.value;
      const saved = targetId !== null
        ? await updateProductApi( targetId, payload )
        : await createProductApi( payload );

      return { saved, firstInvalidSectionId: null };
    } catch ( error ) {
      const mapped = applyServerErrorToFields( error, submittedSlug );
      toast.error( 'Não foi possível salvar o produto', {
        description: mapped.message
      } );
      return { saved: null, firstInvalidSectionId: mapped.firstInvalidSectionId };
    } finally {
      isSaving.value = false;
    }
  };

  const mapDetailPreservingLocalImages = (
    detail: ProductDetailDto,
    currentImages: ProductEditorState[ 'images' ]
  ): ProductEditorState => {
    const mapped = mapProductDetailToFormState( detail );
    if ( mapped.images.length === 0 && currentImages.length > 0 ) {
      mapped.images = currentImages;
    }
    return mapped;
  };

  const recordSavedProduct = async ( saved: ProductDetailDto ) => {
    loadedProduct.value = saved;
    isSlugManual.value = true;
    await assignFormState( mapDetailPreservingLocalImages( saved, form.images ) );
  };

  const saveCurrentStatus = async (): Promise<{ saved: ProductDetailDto | null; firstInvalidSectionId: string | null }> => {
    if ( isSaving.value || isDuplicating.value ) {
      return { saved: null, firstInvalidSectionId: null };
    }

    const validation = validateForStatus( form.status );
    if ( !validation.valid ) {
      toast.error( 'Revise os campos obrigatórios', {
        description: Object.values( validationErrors.value )[ 0 ]
      } );
      return { saved: null, firstInvalidSectionId: validation.firstInvalidSectionId };
    }

    const previousStatus = loadedProduct.value?.status;
    const result = await persistPayload( form.status );
    if ( !result.saved ) {
      return result;
    }

    const saved = result.saved;
    await recordSavedProduct( saved );

    toast.success(
      resolveSaveToastTitle( saved.status, previousStatus ),
      {
        description: saved.name,
        class: STATUS_TOAST_CLASS[ saved.status ]
      }
    );

    if ( productId.value === null ) {
      skipNextRouteLoadId = saved.id;
      const navigated = await navigateBypassingGuard( () =>
        router.replace( { name: 'product-edit', params: { id: String( saved.id ) } } )
      );
      if ( !navigated ) {
        skipNextRouteLoadId = null;
      }
    }

    return { saved, firstInvalidSectionId: null };
  };

  const executeDuplicate = async ( sourceId: number ) => {
    const startedLoadSeq = loadRequestSeq;
    isDuplicating.value = true;
    try {
      const copy = await duplicateProductApi( sourceId );
      toast.success( 'Produto duplicado como rascunho', {
        description: copy.hasVariants
          ? `${ copy.name } (${ copy.variantCount } variações)`
          : `${ copy.name } (${ copy.sku ?? '' })`
      } );
      if ( !isUnmounted && startedLoadSeq === loadRequestSeq ) {
        await navigateBypassingGuard( () => router.push( { name: 'product-edit', params: { id: String( copy.id ) } } ) );
      }
    } catch ( error ) {
      const info = extractApiErrorInfo( error, 'Não foi possível duplicar o produto.' );
      toast.error( 'Erro ao duplicar produto', { description: info.message } );
    } finally {
      isDuplicating.value = false;
    }
  };

  const requestDuplicate = async () => {
    if ( !isEditMode.value || activeProductId.value === null || isSaving.value || isDuplicating.value ) {
      return;
    }

    if ( isDirty.value ) {
      duplicateDialogOpen.value = true;
      return;
    }

    await executeDuplicate( activeProductId.value );
  };

  const cancelDuplicate = () => {
    duplicateDialogOpen.value = false;
  };

  const duplicateSavedVersion = async () => {
    if ( activeProductId.value === null || isDuplicating.value ) {
      return;
    }

    duplicateDialogOpen.value = false;
    await executeDuplicate( activeProductId.value );
  };

  const saveAndDuplicate = async (): Promise<{ firstInvalidSectionId: string | null }> => {
    if ( activeProductId.value === null || isSaving.value || isDuplicating.value ) {
      return { firstInvalidSectionId: null };
    }

    duplicateDialogOpen.value = false;
    const result = await saveCurrentStatus();
    if ( result.saved ) {
      await executeDuplicate( result.saved.id );
      return { firstInvalidSectionId: null };
    }

    return { firstInvalidSectionId: result.firstInvalidSectionId };
  };

  const navigateBypassingGuard = async ( navigate: () => Promise<unknown> ): Promise<boolean> => {
    bypassLeaveGuard.value = true;
    try {
      const failure = await navigate();
      if ( isNavigationFailure( failure ) && !isNavigationFailure( failure, NavigationFailureType.duplicated ) ) {
        return false;
      }
      return true;
    } catch {
      return false;
    } finally {
      bypassLeaveGuard.value = false;
    }
  };

  const guardUnsavedNavigation = ( to: RouteLocationRaw ): boolean => {
    if ( bypassLeaveGuard.value ) {
      bypassLeaveGuard.value = false;
      return true;
    }

    if ( !isDirty.value ) {
      return true;
    }

    pendingRoute.value = to;
    leaveDialogOpen.value = true;
    return false;
  };

  onBeforeRouteLeave( ( to ) => guardUnsavedNavigation( to ) );

  onBeforeRouteUpdate( ( to, from ) => {
    if ( to.name === from.name && to.params.id === from.params.id ) {
      return true;
    }

    return guardUnsavedNavigation( to );
  } );

  const cancelLeave = () => {
    leaveDialogOpen.value = false;
    pendingRoute.value = null;
  };

  const confirmLeaveWithoutSaving = async () => {
    const destination = pendingRoute.value;
    leaveDialogOpen.value = false;
    pendingRoute.value = null;
    if ( !destination ) {
      return;
    }

    await navigateBypassingGuard( () => router.push( destination ) );
  };

  const saveAndLeave = async (): Promise<{ firstInvalidSectionId: string | null }> => {
    if ( isSaving.value || isDuplicating.value ) {
      return { firstInvalidSectionId: null };
    }

    const destination = pendingRoute.value;

    // If changes were already saved (e.g. retrying after a failed navigation), only retry navigation.
    if ( !isDirty.value && loadedProduct.value !== null ) {
      if ( destination ) {
        const navigated = await navigateBypassingGuard( () => router.push( destination ) );
        if ( !navigated ) {
          toast.error( 'Não foi possível sair da página', {
            description: 'O produto já foi salvo, mas a navegação falhou. Tente novamente.'
          } );
          return { firstInvalidSectionId: null };
        }
      }

      leaveDialogOpen.value = false;
      pendingRoute.value = null;
      return { firstInvalidSectionId: null };
    }

    const targetStatus: ProductStatus = isEditMode.value ? form.status : 'draft';
    const validation = validateForStatus( targetStatus );
    if ( !validation.valid ) {
      leaveDialogOpen.value = false;
      toast.error( 'Revise os campos antes de sair', {
        description: Object.values( validationErrors.value )[ 0 ]
      } );
      return { firstInvalidSectionId: validation.firstInvalidSectionId };
    }

    const result = await persistPayload( targetStatus );
    if ( !result.saved ) {
      leaveDialogOpen.value = false;
      return { firstInvalidSectionId: result.firstInvalidSectionId };
    }

    await recordSavedProduct( result.saved );
    toast.success( targetStatus === 'draft' ? 'Rascunho salvo antes de sair' : 'Alterações salvas antes de sair' );

    if ( destination ) {
      const navigated = await navigateBypassingGuard( () => router.push( destination ) );
      if ( !navigated ) {
        toast.error( 'Não foi possível sair da página', {
          description: 'O produto foi salvo, mas a navegação foi cancelada. Tente novamente.'
        } );
        return { firstInvalidSectionId: null };
      }
    }

    leaveDialogOpen.value = false;
    pendingRoute.value = null;
    return { firstInvalidSectionId: null };
  };

  const handleBeforeUnload = ( event: BeforeUnloadEvent ) => {
    if ( isDirty.value ) {
      event.preventDefault();
      event.returnValue = '';
    }
  };

  onMounted( () => {
    window.addEventListener( 'beforeunload', handleBeforeUnload );
  } );

  onBeforeUnmount( () => {
    isUnmounted = true;
    window.removeEventListener( 'beforeunload', handleBeforeUnload );
  } );

  return {
    availableCategories,
    availableTags,
    availableAttributes,
    form,
    isEditMode,
    isLoading,
    isSaving,
    isDuplicating,
    loadError,
    notFound,
    loadedProduct,
    isSlugManual,
    slugAvailability,
    validationErrors,
    canSaveDraft,
    isDirty,
    effectiveStock,
    effectivePriceRangeCents,
    normalizedSlug,
    leaveDialogOpen,
    duplicateDialogOpen,
    reload: loadEditorContext,
    setSlugManual,
    regenerateSlug,
    syncVariantMatrix,
    setTrackStock,
    applyPriceToAllVariants,
    applyStockToAllVariants,
    setAllVariantsActive,
    moveAttributeFromFilterToVariant,
    saveCurrentStatus,
    requestDuplicate,
    cancelDuplicate,
    duplicateSavedVersion,
    saveAndDuplicate,
    cancelLeave,
    confirmLeaveWithoutSaving,
    saveAndLeave
  };
};
