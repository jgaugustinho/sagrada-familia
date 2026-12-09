import { computed, onBeforeUnmount, onMounted, reactive, ref, watch, type ComputedRef } from 'vue';
import { onBeforeRouteLeave, useRouter, type RouteLocationRaw } from 'vue-router';
import { toast } from 'vue-sonner';
import { useCatalogStore, type AdminProductInput } from '@/composables/useCatalogStore';
import { slugifyText } from '@/data/catalog-taxonomy';
import { cloneProductCollections, getEffectivePriceRangeCents, getEffectiveProductStock, getPrimaryCategoryAssignment, PRODUCT_STATUS_META, resolveLowestVariantPricing, type AdminProduct, type ProductAttributeAssignment, type ProductCategoryAssignment, type ProductImageItem, type ProductStatus, type ProductVariant } from '@/data/products';

export interface ProductEditorState {
  name: string;
  slug: string;
  status: ProductStatus;
  sku: string;
  shortDescription: string;
  longDescriptionHtml: string;
  seoTitle: string;
  seoDescription: string;
  priceCents: number | null;
  compareAtPriceCents: number | null;
  stock: number | null;
  trackStock: boolean;
  images: ProductImageItem[];
  categories: ProductCategoryAssignment[];
  tagIds: string[];
  filterAttributes: ProductAttributeAssignment[];
  hasVariants: boolean;
  variantAttributes: ProductAttributeAssignment[];
  variants: ProductVariant[];
}

export const PRODUCT_NAME_MAX_LENGTH = 120;
export const PRODUCT_SLUG_MAX_LENGTH = 120;

const SLUG_REGEX = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

const clampSlug = ( value: string ): string => {
  return slugifyText( value ).slice( 0, PRODUCT_SLUG_MAX_LENGTH ).replace( /-+$/, '' );
};

const buildEmptyState = ( defaultSku: string ): ProductEditorState => ( {
  name: '',
  slug: '',
  status: 'draft',
  sku: defaultSku,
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
  variantAttributes: [],
  variants: []
} );

const cloneStateFromProduct = ( product: AdminProduct ): ProductEditorState => {
  const collections = cloneProductCollections( product );

  return {
    name: product.name,
    slug: product.slug,
    status: product.status,
    sku: product.sku ?? '',
    shortDescription: product.shortDescription,
    longDescriptionHtml: product.longDescriptionHtml,
    seoTitle: product.seoTitle ?? '',
    seoDescription: product.seoDescription ?? '',
    priceCents: product.priceCents,
    compareAtPriceCents: product.compareAtPriceCents ?? null,
    stock: product.stock,
    trackStock: product.hasVariants
      ? ( product.variants.length > 0 ? product.variants.some( ( variant ) => variant.stock !== null ) : product.stock !== null )
      : product.stock !== null,
    hasVariants: product.hasVariants,
    ...collections,
    variants: collections.variants.map( ( variant ) => ( {
      ...variant,
      priceCentsOverride: product.hasVariants ? ( variant.priceCentsOverride ?? product.priceCents ) : variant.priceCentsOverride,
      compareAtPriceCentsOverride: product.hasVariants ? ( variant.compareAtPriceCentsOverride ?? product.compareAtPriceCents ?? null ) : variant.compareAtPriceCentsOverride
    } ) )
  };
};

const serializeFormSnapshot = ( state: ProductEditorState ): string => {
  return JSON.stringify( {
    name: state.name,
    slug: state.slug,
    status: state.status,
    sku: state.hasVariants ? '' : state.sku,
    shortDescription: state.shortDescription,
    longDescriptionHtml: state.longDescriptionHtml,
    seoTitle: state.seoTitle,
    seoDescription: state.seoDescription,
    priceCents: state.priceCents,
    compareAtPriceCents: state.compareAtPriceCents,
    stock: state.hasVariants ? null : state.stock,
    trackStock: state.trackStock,
    images: state.images,
    categories: state.categories,
    tagIds: state.tagIds,
    filterAttributes: state.filterAttributes,
    hasVariants: state.hasVariants,
    variantAttributes: state.variantAttributes,
    variants: state.variants
  } );
};

export const useProductEditor = ( productId: ComputedRef<string | null> ) => {
  const router = useRouter();
  const store = useCatalogStore();

  const form = reactive<ProductEditorState>( buildEmptyState( store.generateNextSimpleSku() ) );
  const isSlugManual = ref<boolean>( false );
  const isSkuManual = ref<boolean>( false );
  const skuBasePrefix = ref<string>( form.sku );
  const notFound = ref<boolean>( false );
  const loadedProduct = ref<AdminProduct | null>( null );
  const savedSnapshot = ref<string>( serializeFormSnapshot( form ) );
  const validationErrors = ref<Record<string, string>>( {} );
  const isSuppressingSync = ref<boolean>( false );

  // Unsaved changes leave guard state
  const leaveDialogOpen = ref<boolean>( false );
  const pendingRoute = ref<RouteLocationRaw | null>( null );
  const bypassLeaveGuard = ref<boolean>( false );

  const isEditMode = computed<boolean>( () => productId.value !== null );

  const assignFormState = ( nextState: ProductEditorState ) => {
    isSuppressingSync.value = true;
    Object.assign( form, nextState );
    savedSnapshot.value = serializeFormSnapshot( form );
    validationErrors.value = {};
    isSuppressingSync.value = false;
  };

  const loadFromProductId = ( id: string | null ) => {
    if ( !id ) {
      notFound.value = false;
      loadedProduct.value = null;
      const freshSku = store.generateNextSimpleSku();
      isSlugManual.value = false;
      isSkuManual.value = false;
      skuBasePrefix.value = freshSku;
      assignFormState( buildEmptyState( freshSku ) );
      return;
    }

    const existing = store.getProductById( id );
    if ( !existing ) {
      notFound.value = true;
      loadedProduct.value = null;
      assignFormState( buildEmptyState( '' ) );
      return;
    }

    notFound.value = false;
    loadedProduct.value = existing;
    isSlugManual.value = true;
    isSkuManual.value = true;
    const primaryCatSlug = getPrimaryCategoryAssignment( existing )?.categorySlug;
    skuBasePrefix.value = existing.sku || store.generateSkuBasePrefix( primaryCatSlug );
    assignFormState( cloneStateFromProduct( existing ) );
  };

  watch( productId, ( nextId ) => {
    loadFromProductId( nextId );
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

  watch( () => form.images.length, ( count ) => {
    if ( count > 0 ) {
      clearValidationErrors( 'images' );
    }
  } );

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
  watch( () => form.sku, () => clearValidationErrors( 'sku' ) );
  watch( () => form.stock, ( nextStock ) => {
    clearValidationErrors( 'stock' );
    if ( !isSuppressingSync.value && !form.hasVariants ) {
      form.trackStock = nextStock !== null;
    }
  } );
  watch( () => form.variants, () => clearValidationErrors( 'variants' ), { deep: true } );

  const primaryCategorySlug = computed<string | undefined>( () => {
    return getPrimaryCategoryAssignment( form )?.categorySlug;
  } );

  // Keep auto SKU prefix aligned with primary category until manually edited
  watch( primaryCategorySlug, ( nextCategorySlug ) => {
    if ( isSuppressingSync.value || isSkuManual.value ) {
      return;
    }

    const nextSku = store.generateNextSimpleSku( nextCategorySlug );
    skuBasePrefix.value = nextSku;
    if ( !form.hasVariants ) {
      form.sku = nextSku;
    }
  } );

  // Enforce parent SKU absence when variants are active
  watch( () => form.hasVariants, ( hasVariants ) => {
    if ( isSuppressingSync.value ) {
      return;
    }

    if ( hasVariants ) {
      if ( form.sku.trim().length > 0 ) {
        skuBasePrefix.value = form.sku.trim();
      } else if ( !skuBasePrefix.value ) {
        skuBasePrefix.value = store.generateSkuBasePrefix( primaryCategorySlug.value );
      }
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
      clearValidationErrors( 'priceCents', 'compareAtPriceCents', 'sku', 'stock' );
      return;
    }

    clearValidationErrors( 'variants' );

    if ( !form.trackStock ) {
      form.stock = null;
    } else if ( form.stock === null ) {
      form.stock = effectiveStock.value ?? 0;
    }

    if ( !form.sku.trim() ) {
      form.sku = skuBasePrefix.value || store.generateNextSimpleSku( primaryCategorySlug.value );
    }
  } );

  const setSlugManual = ( value: string ) => {
    isSlugManual.value = true;
    form.slug = value.slice( 0, PRODUCT_SLUG_MAX_LENGTH );
  };

  const regenerateSlug = () => {
    isSlugManual.value = false;
    form.slug = clampSlug( form.name );
  };

  const setSkuManual = ( value: string ) => {
    isSkuManual.value = true;
    form.sku = value;
  };

  const regenerateSimpleSku = () => {
    isSkuManual.value = false;
    const nextSku = store.generateNextSimpleSku( primaryCategorySlug.value );
    skuBasePrefix.value = nextSku;
    form.sku = nextSku;
  };

  const syncVariantMatrix = () => {
    const assignment = form.variantAttributes[ 0 ];
    if ( !assignment || assignment.valueIds.length === 0 ) {
      form.images = form.images.map( ( img ) => ( { ...img, variantId: null } ) );
      form.variants = [];
      return;
    }

    const attribute = store.getAttributeById( assignment.attributeId );
    const usedSkus = new Set<string>();
    const basePrefix = skuBasePrefix.value || store.generateSkuBasePrefix( primaryCategorySlug.value );

    const nextVariants: ProductVariant[] = assignment.valueIds.map( ( valueId, index ) => {
      const label = attribute?.values.find( ( item ) => item.id === valueId )?.label ?? valueId;
      const optionValueIds = { [ assignment.attributeId ]: valueId };
      const preserved = form.variants.find(
        ( variant ) => variant.optionValueIds[ assignment.attributeId ] === valueId
      );

      if ( preserved ) {
        if ( preserved.sku.trim() ) {
          usedSkus.add( preserved.sku.trim().toUpperCase() );
        }

        return {
          ...preserved,
          optionValueIds,
          optionSummary: label
        };
      }

      const generatedSku = store.generateVariantSku( basePrefix, [ label ], usedSkus );
      usedSkus.add( generatedSku.toUpperCase() );

      return {
        id: `var-${ Date.now() }-${ index + 1 }-${ Math.random().toString( 36 ).slice( 2, 5 ) }`,
        optionValueIds,
        optionSummary: label,
        nameOverride: null,
        sku: generatedSku,
        priceCentsOverride: form.priceCents !== null && form.priceCents > 0 ? form.priceCents : null,
        compareAtPriceCentsOverride: form.compareAtPriceCents !== null && form.compareAtPriceCents > 0 ? form.compareAtPriceCents : null,
        stock: form.trackStock ? Math.max( 0, Math.round( form.stock ?? 0 ) ) : null,
        isActive: true
      };
    } );

    const validVariantIds = new Set( nextVariants.map( ( item ) => item.id ) );
    form.images = form.images.map( ( img ) => (
      img.variantId && !validVariantIds.has( img.variantId )
        ? { ...img, variantId: null }
        : img
    ) );
    form.variants = nextVariants;
  };

  const applyPriceToAllVariants = ( priceCents: number ) => {
    const safePrice = Math.max( 0, Math.round( priceCents ) );
    form.variants = form.variants.map( ( variant ) => ( {
      ...variant,
      priceCentsOverride: safePrice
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

  const moveAttributeFromFilterToVariant = ( attributeId: string ) => {
    const existingFilter = form.filterAttributes.find( ( item ) => item.attributeId === attributeId );
    form.filterAttributes = form.filterAttributes.filter( ( item ) => item.attributeId !== attributeId );

    form.variantAttributes = [
      {
        attributeId,
        valueIds: existingFilter ? [ ...existingFilter.valueIds ] : []
      }
    ];

    syncVariantMatrix();
  };

  const effectiveStock = computed<number | null>( () => {
    if ( form.hasVariants && !form.trackStock ) {
      return null;
    }

    return getEffectiveProductStock( {
      hasVariants: form.hasVariants,
      variants: form.variants,
      stock: form.stock
    } );
  } );

  const effectivePriceRangeCents = computed( () => getEffectivePriceRangeCents( form ) );

  const normalizedSlug = computed<string>( () => slugifyText( form.slug ) );

  const isCompareAtPriceValid = computed<boolean>( () => {
    if ( form.compareAtPriceCents === null ) {
      return true;
    }

    if ( form.priceCents === null || form.priceCents <= 0 ) {
      return false;
    }

    return form.compareAtPriceCents > form.priceCents;
  } );

  const isSkuOrVariantsValid = computed<{ passed: boolean; detail: string }>( () => {
    const excludeId = productId.value ?? undefined;

    if ( !form.hasVariants ) {
      const trimmedSku = form.sku.trim();
      if ( !trimmedSku ) {
        return { passed: false, detail: 'Informe o SKU do produto simples' };
      }

      if ( !store.isSkuAvailable( trimmedSku, excludeId ) ) {
        return { passed: false, detail: 'Este SKU já está em uso em outro item' };
      }

      if ( form.stock !== null && ( form.stock < 0 || !Number.isFinite( form.stock ) ) ) {
        return { passed: false, detail: 'Estoque deve ser zero ou maior' };
      }

      return { passed: true, detail: trimmedSku };
    }

    const activeVariants = form.variants.filter( ( variant ) => variant.isActive );
    if ( activeVariants.length === 0 ) {
      return { passed: false, detail: 'Ative ao menos 1 variação com SKU e preço' };
    }

    const seenSkus = new Set<string>();
    for ( const variant of activeVariants ) {
      const vSku = variant.sku.trim().toUpperCase();
      if ( !vSku ) {
        return { passed: false, detail: 'Todas as variações ativas precisam de SKU' };
      }

      if ( seenSkus.has( vSku ) || !store.isSkuAvailable( vSku, excludeId, variant.id ) ) {
        return { passed: false, detail: `SKU duplicado nas variações (${ variant.sku })` };
      }

      seenSkus.add( vSku );

      const directPrice = variant.priceCentsOverride;
      if ( directPrice === null || directPrice <= 0 ) {
        return { passed: false, detail: `Informe o preço de venda em ${ variant.optionSummary }` };
      }

      const directCompareAt = variant.compareAtPriceCentsOverride;
      if ( directCompareAt !== undefined && directCompareAt !== null && directCompareAt <= directPrice ) {
        return { passed: false, detail: `Preço antigo inválido em ${ variant.optionSummary }` };
      }

      if ( form.trackStock && ( variant.stock === null || !Number.isFinite( variant.stock ) || variant.stock < 0 ) ) {
        return { passed: false, detail: `Informe um estoque válido (0 ou maior) em ${ variant.optionSummary }` };
      }
    }

    return {
      passed: true,
      detail: `${ activeVariants.length } ${ activeVariants.length === 1 ? 'variação ativa' : 'variações ativas' }`
    };
  } );

  const canSaveDraft = computed<boolean>( () => {
    return form.name.trim().length > 0;
  } );

  const isDirty = computed<boolean>( () => {
    if ( notFound.value ) {
      return false;
    }

    return serializeFormSnapshot( form ) !== savedSnapshot.value;
  } );

  const validateForStatus = ( targetStatus: ProductStatus ): { valid: boolean; firstInvalidSectionId: string | null } => {
    const errors: Record<string, string> = {};
    let firstInvalidSectionId: string | null = null;

    const recordError = ( key: string, message: string, sectionId: string ) => {
      errors[ key ] = message;
      if ( !firstInvalidSectionId ) {
        firstInvalidSectionId = sectionId;
      }
    };

    if ( form.name.trim().length === 0 ) {
      recordError( 'name', 'Informe o nome do produto para salvar.', 'section-identity' );
    } else if ( form.name.trim().length > PRODUCT_NAME_MAX_LENGTH ) {
      recordError( 'name', `O nome do produto deve ter no máximo ${ PRODUCT_NAME_MAX_LENGTH } caracteres.`, 'section-identity' );
    }

    if ( targetStatus !== 'active' ) {
      validationErrors.value = errors;
      return {
        valid: Object.keys( errors ).length === 0,
        firstInvalidSectionId
      };
    }

    const excludeId = productId.value ?? undefined;
    const rawSlug = form.slug.trim();

    if ( !rawSlug ) {
      recordError( 'slug', 'Informe um slug para publicar o produto.', 'section-identity' );
    } else if ( rawSlug.length > PRODUCT_SLUG_MAX_LENGTH ) {
      recordError( 'slug', `O slug deve ter no máximo ${ PRODUCT_SLUG_MAX_LENGTH } caracteres.`, 'section-identity' );
    } else if ( !SLUG_REGEX.test( rawSlug ) ) {
      recordError( 'slug', 'Use apenas letras minúsculas sem acento, números e hífens.', 'section-identity' );
    } else if ( !store.isSlugAvailable( rawSlug, excludeId ) ) {
      recordError( 'slug', 'Este slug já está sendo usado por outro produto.', 'section-identity' );
    }

    if ( form.images.length === 0 ) {
      recordError( 'images', 'Adicione pelo menos 1 foto de capa antes de publicar.', 'section-gallery' );
    }

    if ( !form.categories.some( ( cat ) => cat.isPrimary ) ) {
      recordError( 'categories', 'Selecione pelo menos uma categoria e defina a principal.', 'section-categories' );
    }

    if ( !form.hasVariants ) {
      if ( form.priceCents === null || form.priceCents <= 0 ) {
        recordError( 'priceCents', 'Informe um preço de venda maior que R$ 0,00.', 'section-pricing' );
      } else if ( !isCompareAtPriceValid.value ) {
        recordError( 'compareAtPriceCents', 'O preço antigo (De) deve ser maior que o preço atual.', 'section-pricing' );
      }

      const trimmedSku = form.sku.trim();
      if ( !trimmedSku ) {
        recordError( 'sku', 'Informe o SKU do produto antes de publicar.', 'section-pricing' );
      } else if ( !store.isSkuAvailable( trimmedSku, excludeId ) ) {
        recordError( 'sku', 'Este SKU já está cadastrado em outro produto.', 'section-pricing' );
      }

      if ( form.stock !== null && ( form.stock < 0 || !Number.isFinite( form.stock ) ) ) {
        recordError( 'stock', 'Informe um estoque válido (0 ou maior) ou deixe sem controle.', 'section-pricing' );
      }
    } else if ( !isSkuOrVariantsValid.value.passed ) {
      recordError( 'variants', isSkuOrVariantsValid.value.detail, 'section-variants' );
    }

    validationErrors.value = errors;
    return {
      valid: Object.keys( errors ).length === 0,
      firstInvalidSectionId
    };
  };

  const buildPayload = ( targetStatus: ProductStatus ): AdminProductInput => {
    const resolvedSlug = form.slug.trim()
      ? clampSlug( form.slug )
      : store.generateUniqueSlug( form.name || 'produto', productId.value ?? undefined ).slice( 0, PRODUCT_SLUG_MAX_LENGTH );

    const simplePriceCents = form.priceCents !== null && form.priceCents >= 0 ? form.priceCents : 0;
    const simpleCompareAtCents = form.compareAtPriceCents !== null && form.compareAtPriceCents > simplePriceCents
      ? form.compareAtPriceCents
      : undefined;

    const variantPricing = form.hasVariants ? resolveLowestVariantPricing( form.variants ) : null;
    const collections = cloneProductCollections( form );

    return {
      name: form.name.trim(),
      slug: resolvedSlug,
      status: targetStatus,
      sku: form.hasVariants ? undefined : ( form.sku.trim() || store.generateNextSimpleSku( primaryCategorySlug.value ) ),
      shortDescription: form.shortDescription.trim(),
      longDescriptionHtml: form.longDescriptionHtml,
      seoTitle: form.seoTitle.trim() || undefined,
      seoDescription: form.seoDescription.trim() || undefined,
      priceCents: variantPricing ? variantPricing.priceCents : simplePriceCents,
      compareAtPriceCents: variantPricing ? variantPricing.compareAtPriceCents : simpleCompareAtCents,
      stock: effectiveStock.value,
      hasVariants: form.hasVariants,
      ...collections,
      variantAttributes: form.hasVariants ? collections.variantAttributes : [],
      variants: form.hasVariants ? collections.variants : []
    };
  };

  const persistPayload = ( payload: AdminProductInput ): AdminProduct => {
    if ( isEditMode.value && productId.value ) {
      const updated = store.updateProduct( productId.value, payload );
      if ( updated ) {
        return updated;
      }
    }

    return store.createProduct( payload );
  };

  const saveCurrentStatus = async (): Promise<{ saved: AdminProduct | null; firstInvalidSectionId: string | null }> => {
    const validation = validateForStatus( form.status );
    if ( !validation.valid ) {
      toast.error( 'Revise os campos obrigatórios', {
        description: Object.values( validationErrors.value )[ 0 ]
      } );
      return { saved: null, firstInvalidSectionId: validation.firstInvalidSectionId };
    }

    const wasCreating = !( isEditMode.value && productId.value );
    const saved = persistPayload( buildPayload( form.status ) );
    loadedProduct.value = saved;
    assignFormState( cloneStateFromProduct( saved ) );

    if ( wasCreating ) {
      bypassLeaveGuard.value = true;
      toast.success(
        saved.status === 'active' ? 'Produto publicado no catálogo' : 'Rascunho salvo no catálogo',
        { description: saved.name }
      );
      await router.replace( { name: 'product-edit', params: { id: saved.id } } );
    } else {
      toast.success( `${ PRODUCT_STATUS_META[ saved.status ].label } salvo com sucesso`, {
        description: saved.name
      } );
    }

    return { saved, firstInvalidSectionId: null };
  };

  const duplicateCurrentForm = async (): Promise<AdminProduct | null> => {
    if ( form.name.trim().length === 0 ) {
      validateForStatus( 'draft' );
      toast.error( 'Informe o nome antes de duplicar', {
        description: 'Preencha ao menos o nome do produto para gerar uma cópia.'
      } );
      return null;
    }

    const copy = store.duplicateProductFromDraft( buildPayload( 'draft' ) );
    bypassLeaveGuard.value = true;
    toast.success( 'Produto duplicado como rascunho', {
      description: copy.hasVariants
        ? `${ copy.name } (${ copy.variants.length } variações)`
        : `${ copy.name } (${ copy.sku })`
    } );
    await router.push( { name: 'product-edit', params: { id: copy.id } } );
    return copy;
  };

  onBeforeRouteLeave( ( to ) => {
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

    bypassLeaveGuard.value = true;
    await router.push( destination );
  };

  const saveDraftAndLeave = async () => {
    const destination = pendingRoute.value;
    const validation = validateForStatus( 'draft' );
    if ( !validation.valid ) {
      leaveDialogOpen.value = false;
      toast.error( 'Não foi possível salvar o rascunho', {
        description: validationErrors.value.name
      } );
      return;
    }

    persistPayload( buildPayload( 'draft' ) );

    toast.success( 'Rascunho salvo antes de sair' );
    leaveDialogOpen.value = false;
    pendingRoute.value = null;

    if ( destination ) {
      bypassLeaveGuard.value = true;
      await router.push( destination );
    }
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
    window.removeEventListener( 'beforeunload', handleBeforeUnload );
  } );

  return {
    form,
    isEditMode,
    notFound,
    loadedProduct,
    isSlugManual,
    isSkuManual,
    validationErrors,
    canSaveDraft,
    isDirty,
    effectiveStock,
    effectivePriceRangeCents,
    normalizedSlug,
    leaveDialogOpen,
    setSlugManual,
    regenerateSlug,
    setSkuManual,
    regenerateSimpleSku,
    syncVariantMatrix,
    setTrackStock,
    applyPriceToAllVariants,
    applyStockToAllVariants,
    setAllVariantsActive,
    moveAttributeFromFilterToVariant,
    saveCurrentStatus,
    duplicateCurrentForm,
    cancelLeave,
    confirmLeaveWithoutSaving,
    saveDraftAndLeave
  };
};
