import { computed, nextTick, onBeforeUnmount, onMounted, reactive, ref, watch, type ComputedRef } from 'vue';
import { isNavigationFailure, NavigationFailureType, onBeforeRouteLeave, onBeforeRouteUpdate, useRouter, type RouteLocationRaw } from 'vue-router';
import { toast } from 'vue-sonner';
import { formatSimpleProductSku, formatVariantProductSku, normalizeImageFileSlug, PRODUCT_SLUG_MAX_LENGTH, slugifyText, type AttributeDto, type CategoryDto, type ProductDetailDto, type ProductStatus, type TagDto } from '@sagrada-familia/contracts';
import { useConfirmDialog, type ConfirmDialogItem } from '@/composables/useConfirmDialog';
import { useProductAvailability } from '@/composables/useProductAvailability';
import { extractApiErrorInfo } from '@/lib/api';
import { fetchAttributesApi } from '@/lib/attributes-api';
import { fetchCategoriesApi } from '@/lib/categories-api';
import { applyAutoImageNames, computeEffectiveProductStock, getEffectivePriceRangeCents, getImagesNeedingCrop, getInactiveVariationImages, getSavableImages, getVariantDisplayName, mapFormStateToSavePayload, mapProductDetailToFormState, validateProductForm, type ProductEditorState, type ProductEditorVariant } from '@/lib/product-editor';
import { cleanupStagedImages, ImageUploadError, isDefinitiveApiError, stagePendingImages, type StagedImages } from '@/lib/product-image-staging';
import { createProductApi, duplicateProductApi, fetchProductByIdApi, updateProductApi } from '@/lib/products-api';
import { getAiSettingsApi } from '@/lib/settings-api';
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

// Read-only server-assigned SKUs and image preview URLs are excluded from dirty-tracking.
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
    variants: state.variants.map( ( { sku: _sku, ...rest } ) => rest ),
    images: state.images.map( ( image ) => ( {
      id: image.id,
      persistedId: image.persistedId,
      alt: image.alt,
      isAltManual: image.isAltManual,
      fileSlug: image.fileSlug,
      isFileSlugManual: image.isFileSlugManual,
      storagePrefix: image.storagePrefix,
      variantKey: image.variantKey,
      hasPendingUpload: image.pendingUpload !== null
    } ) )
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
  const isAiKeyMissing = ref<boolean>( false );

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
  const imageUploadProgress = ref<{ done: number; total: number } | null>( null );
  const activePhotoReaders = ref<Set<string>>( new Set() );
  const isReadingPhotos = computed<boolean>( () => activePhotoReaders.value.size > 0 );
  // Set when a save got no response: saving again could duplicate photos if the first one was committed.
  const hasUnconfirmedSave = ref<boolean>( false );
  const { dialog: confirmDialog, confirm, accept: acceptConfirmDialog, cancel: cancelConfirmDialog } = useConfirmDialog();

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

  const setPhotoReading = ( source: string, reading: boolean ) => {
    const next = new Set( activePhotoReaders.value );
    if ( reading ) {
      next.add( source );
    } else {
      next.delete( source );
    }
    activePhotoReaders.value = next;
  };

  const assignFormState = async ( nextState: ProductEditorState ) => {
    const seq = ++assignSeq;
    isSuppressingSync.value = true;
    bypassLeaveGuard.value = false;
    resetAvailability();
    Object.assign( form, nextState );
    hasUnconfirmedSave.value = false;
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

      const [ categories, tags, attributes, aiSettings, product ] = await Promise.all( [
        fetchCategoriesApi(),
        fetchTagsApi(),
        fetchAttributesApi(),
        getAiSettingsApi().catch( () => null ),
        productPromise
      ] );

      if ( requestSeq !== loadRequestSeq ) {
        return;
      }

      // A failed lookup (null) keeps the generator enabled: the API explains a missing key when generating.
      isAiKeyMissing.value = aiSettings !== null && !aiSettings.apiKey?.trim();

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

  // Keep automatic image file names and alt texts in sync with the product / variation names.
  watch(
    () => [
      form.name,
      form.variants.map( ( variant ) => `${ variant.clientKey }|${ variant.nameOverride }|${ variant.optionSummary }` ),
      form.images.map( ( image ) => image.variantKey )
    ],
    () => {
      if ( isSuppressingSync.value ) {
        return;
      }

      form.images = applyAutoImageNames( form.images, form.name, form.variants );
    }
  );

  const revokeBlobUrls = ( urls: readonly string[] ) => {
    for ( const url of urls ) {
      if ( url.startsWith( 'blob:' ) ) {
        URL.revokeObjectURL( url );
      }
    }
  };

  watch( () => form.images, ( nextImages, previousImages ) => {
    const keptUrls = new Set( nextImages.map( ( image ) => image.url ) );
    revokeBlobUrls( previousImages.map( ( image ) => image.url ).filter( ( url ) => !keptUrls.has( url ) ) );
  } );

  watch( () => form.images, () => clearValidationErrors( 'images', 'variants' ) );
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

  const buildVariantMatrix = (): ProductEditorVariant[] => {
    const assignment = form.variantAttribute;
    if ( !assignment || assignment.selectedValues.length === 0 ) {
      return [];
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

    return nextVariants;
  };

  const restoreVariantSelection = () => {
    const firstVariant = form.variants[ 0 ];
    form.variantAttribute = firstVariant
      ? { attributeId: firstVariant.attributeId, selectedValues: form.variants.map( ( variant ) => variant.optionValue ) }
      : null;
  };

  // A removed variation takes its photos with it, so that is confirmed before anything changes.
  const syncVariantMatrix = async ( undoSelection: () => void = restoreVariantSelection ) => {
    const nextVariants = buildVariantMatrix();
    const nextKeys = new Set( nextVariants.map( ( variant ) => variant.clientKey ) );
    const removedVariants = form.variants.filter( ( variant ) => !nextKeys.has( variant.clientKey ) );
    const removedKeys = new Set( removedVariants.map( ( variant ) => variant.clientKey ) );
    const belongsToRemovedVariant = ( image: ProductEditorState[ 'images' ][ number ] ) => image.variantKey !== null && removedKeys.has( image.variantKey );
    const photoCount = form.images.filter( belongsToRemovedVariant ).length;

    if ( photoCount > 0 ) {
      const firstRemoved = removedVariants[ 0 ]!;
      const isAccepted = await confirm( {
        title: removedVariants.length === 1 ? `Remover a variação ${ firstRemoved.optionSummary }?` : `Remover ${ removedVariants.length } variações?`,
        description: `${ photoCount === 1 ? '1 foto' : `${ photoCount } fotos` } de ${ removedVariants.length === 1 ? getVariantDisplayName( form.name, firstRemoved ) : 'variações removidas' } ${ photoCount === 1 ? 'será excluída' : 'serão excluídas' }. A exclusão só é efetivada quando você salvar o produto.`,
        confirmLabel: photoCount === 1 ? 'Remover e excluir a foto' : 'Remover e excluir as fotos'
      } );
      if ( !isAccepted ) {
        undoSelection();
        return;
      }

      form.images = form.images.filter( ( image ) => !belongsToRemovedVariant( image ) );
    }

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
    const previousFilterAttributes = form.filterAttributes;
    const previousVariantAttribute = form.variantAttribute;
    form.filterAttributes = form.filterAttributes.filter( ( item ) => item.attributeId !== attributeId );

    form.variantAttribute = {
      attributeId,
      selectedValues: existingFilter ? [ ...existingFilter.textValues ] : []
    };

    void syncVariantMatrix( () => {
      form.filterAttributes = previousFilterAttributes;
      form.variantAttribute = previousVariantAttribute;
    } );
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

  // Slug and file-name changes of a published product change public URLs that may already be indexed or shared.
  const collectSeoImpact = (): ConfirmDialogItem[] => {
    const saved = loadedProduct.value;
    if ( !saved || saved.status !== 'active' ) {
      return [];
    }

    const nextSlug = form.slug.trim().toLowerCase();
    const slugChanges = nextSlug && nextSlug !== saved.slug
      ? [ { label: 'Endereço (slug)', detail: `${ saved.slug } → ${ nextSlug }` } ]
      : [];

    const renamedImageFiles = form.images.flatMap( ( image ) => {
      const savedImage = saved.images.find( ( item ) => item.id === image.persistedId );
      const nextFileSlug = normalizeImageFileSlug( image.fileSlug );
      return savedImage && nextFileSlug !== savedImage.fileSlug
        ? [ { label: 'Arquivo de imagem', detail: `${ savedImage.fileSlug } → ${ nextFileSlug }` } ]
        : [];
    } );

    return [ ...slugChanges, ...renamedImageFiles ];
  };

  const confirmPreSaveImpacts = async (): Promise<boolean> => {
    const inactiveImages = getInactiveVariationImages( form );
    if ( inactiveImages.length > 0 ) {
      const isDeletionAccepted = await confirm( {
        title: 'As fotos das variações serão excluídas',
        description: `As variações estão desligadas. Ao salvar, ${ inactiveImages.length === 1 ? '1 foto de variação será excluída' : `${ inactiveImages.length } fotos de variações serão excluídas` }. Para mantê-las, cancele e ligue as variações novamente.`,
        confirmLabel: 'Salvar e excluir'
      } );
      if ( !isDeletionAccepted ) {
        return false;
      }
    }

    const discardedCount = getImagesNeedingCrop( form.images.filter( ( image ) => !inactiveImages.includes( image ) ) ).length;
    if ( discardedCount > 0 ) {
      const isDiscardAccepted = await confirm( {
        title: discardedCount === 1 ? '1 foto ainda precisa de recorte' : `${ discardedCount } fotos ainda precisam de recorte`,
        description: 'Fotos que não são quadradas ou que são pequenas demais só podem ser salvas depois do recorte. Se continuar, elas serão descartadas.',
        confirmLabel: discardedCount === 1 ? 'Salvar sem ela' : 'Salvar sem elas'
      } );
      if ( !isDiscardAccepted ) {
        return false;
      }
    }

    const seoImpactItems = collectSeoImpact();
    if ( seoImpactItems.length === 0 ) {
      return true;
    }

    return confirm( {
      title: 'Alterar endereços de um produto publicado?',
      description: `O produto "${ form.name.trim() || 'atual' }" já está publicado. Mudar endereços e nomes de arquivo pode afetar o posicionamento nos buscadores e quebrar links já compartilhados.`,
      confirmLabel: 'Salvar mesmo assim',
      items: seoImpactItems
    } );
  };

  // A new product has no id to reload yet, so the way out is the product list, where it may already appear.
  const notifyUnconfirmedSave = () => {
    toast.error( 'Não foi possível confirmar o salvamento', {
      description: isEditMode.value
        ? 'Recarregue o produto para conferir se as alterações foram aplicadas antes de salvar de novo.'
        : 'Confira na lista de produtos se ele foi criado antes de tentar de novo.',
      action: isEditMode.value
        ? { label: 'Recarregar produto', onClick: () => void loadEditorContext() }
        : { label: 'Ver produtos', onClick: () => void navigateBypassingGuard( () => router.push( { name: 'products' } ) ) }
    } );
  };

  // Marks the failed photo in its gallery and returns the section that holds it.
  const reportFailedUpload = ( error: ImageUploadError ): string => {
    const failedImage = form.images.find( ( image ) => image.id === error.imageId );
    form.images = form.images.map( ( image ) => ( image.id === error.imageId ? { ...image, uploadError: error.message } : image ) );

    const variant = form.hasVariants ? form.variants.find( ( item ) => item.clientKey === failedImage?.variantKey ) : undefined;
    const photoName = failedImage?.alt || failedImage?.fileSlug || 'sem nome';
    const variantLabel = variant ? ` (variação ${ variant.optionSummary })` : '';
    toast.error( 'Nada foi salvo: uma foto não pôde ser enviada', {
      description: `Foto "${ photoName }"${ variantLabel }: ${ error.message } Ela está marcada em vermelho na galeria.`
    } );

    return variant ? 'section-variants' : 'section-gallery';
  };

  const persistPayload = async (
    targetStatus: ProductStatus
  ): Promise<{ saved: ProductDetailDto | null; firstInvalidSectionId: string | null }> => {
    const submittedSlug = form.slug.trim().toLowerCase();
    let staged: StagedImages = new Map();
    let isSaveRequestSent = false;
    isSaving.value = true;

    if ( form.images.some( ( image ) => image.uploadError ) ) {
      form.images = form.images.map( ( image ) => ( { ...image, uploadError: undefined } ) );
    }

    // Uncropped photos and photos of disabled variations were confirmed as discarded before saving.
    const savableState: ProductEditorState = { ...form, images: getSavableImages( form ) };

    try {
      staged = await stagePendingImages( savableState.images, ( done, total ) => {
        imageUploadProgress.value = { done, total };
      } );
      const payload = mapFormStateToSavePayload( savableState, targetStatus, staged );

      const targetId = activeProductId.value;
      isSaveRequestSent = true;
      const saved = targetId !== null
        ? await updateProductApi( targetId, payload )
        : await createProductApi( payload );

      return { saved, firstInvalidSectionId: null };
    } catch ( error ) {
      // Uploads failed before the product was sent; staging already removed the files it had created.
      if ( error instanceof ImageUploadError ) {
        return { saved: null, firstInvalidSectionId: reportFailedUpload( error ) };
      }

      // Without a server response the save may still be running or have committed, so its files must stay.
      const isOutcomeUnknown = isSaveRequestSent && !isDefinitiveApiError( error );
      if ( isOutcomeUnknown ) {
        hasUnconfirmedSave.value = true;
        notifyUnconfirmedSave();
        return { saved: null, firstInvalidSectionId: null };
      }

      await cleanupStagedImages( staged );
      const mapped = applyServerErrorToFields( error, submittedSlug );
      toast.error( 'Não foi possível salvar o produto', {
        description: mapped.message
      } );
      return { saved: null, firstInvalidSectionId: mapped.firstInvalidSectionId };
    } finally {
      isSaving.value = false;
      imageUploadProgress.value = null;
    }
  };

  const recordSavedProduct = async ( saved: ProductDetailDto ) => {
    loadedProduct.value = saved;
    isSlugManual.value = true;
    await assignFormState( mapProductDetailToFormState( saved ) );
  };

  const saveCurrentStatus = async (): Promise<{ saved: ProductDetailDto | null; firstInvalidSectionId: string | null }> => {
    if ( isSaving.value || isDuplicating.value || confirmDialog.value.open ) {
      return { saved: null, firstInvalidSectionId: null };
    }

    if ( isReadingPhotos.value ) {
      toast.info( 'Aguarde o carregamento das fotos terminar antes de salvar.' );
      return { saved: null, firstInvalidSectionId: null };
    }

    if ( hasUnconfirmedSave.value ) {
      notifyUnconfirmedSave();
      return { saved: null, firstInvalidSectionId: null };
    }

    const validation = validateForStatus( form.status );
    if ( !validation.valid ) {
      toast.error( 'Revise os campos obrigatórios', {
        description: Object.values( validationErrors.value )[ 0 ]
      } );
      return { saved: null, firstInvalidSectionId: validation.firstInvalidSectionId };
    }

    if ( !( await confirmPreSaveImpacts() ) ) {
      return { saved: null, firstInvalidSectionId: null };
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

    if ( isReadingPhotos.value ) {
      toast.info( 'Aguarde o carregamento das fotos terminar antes de salvar.' );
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
    if ( isSaving.value || isDuplicating.value || confirmDialog.value.open ) {
      return { firstInvalidSectionId: null };
    }

    if ( isReadingPhotos.value ) {
      toast.info( 'Aguarde o carregamento das fotos terminar antes de salvar.' );
      return { firstInvalidSectionId: null };
    }

    if ( hasUnconfirmedSave.value ) {
      leaveDialogOpen.value = false;
      notifyUnconfirmedSave();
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

    if ( !( await confirmPreSaveImpacts() ) ) {
      return { firstInvalidSectionId: null };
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
    revokeBlobUrls( form.images.map( ( image ) => image.url ) );
    window.removeEventListener( 'beforeunload', handleBeforeUnload );
  } );

  return {
    availableCategories,
    availableTags,
    availableAttributes,
    isAiKeyMissing,
    form,
    isEditMode,
    isLoading,
    isSaving,
    isDuplicating,
    isReadingPhotos,
    imageUploadProgress,
    hasUnconfirmedSave,
    confirmDialog,
    acceptConfirmDialog,
    cancelConfirmDialog,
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
    setPhotoReading,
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
