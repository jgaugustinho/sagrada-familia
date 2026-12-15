import { computeEffectiveProductStock, getEffectivePriceRangeCents, normalizeBasicSearchText, normalizeImageFileSlug, PRODUCT_IMAGE_ALT_MAX_LENGTH, PRODUCT_IMAGE_MAX_PER_VARIANT_COUNT, PRODUCT_IMAGE_MAX_SHARED_COUNT, PRODUCT_IMAGE_MIN_SOURCE_PX, PRODUCT_NAME_MAX_LENGTH, PRODUCT_SHORT_DESCRIPTION_MAX_LENGTH, PRODUCT_SLUG_MAX_LENGTH, PRODUCT_SLUG_REGEX, slugifyText, type AttributeDto, type CategoryDto, type ProductAttributeValueInput, type ProductCategoryAssignmentDto, type ProductDetailDto, type ProductImageInput, type ProductStatus, type ProductVariantInput, type SaveProductRequest, type UploadedProductImageDto } from '@sagrada-familia/contracts';
import { isSquareEnough, LOW_RESOLUTION_PX, type ImageSize } from '@/lib/square-crop';

export { computeEffectiveProductStock, getEffectivePriceRangeCents };

export type AvailabilityState = 'idle' | 'checking' | 'available' | 'taken';

export const UNNAMED_PRODUCT_LABEL = 'Produto sem nome';

// `processed: null` marks a raw photo that was selected but never adjusted in the cropper.
export interface PendingImageUpload {
  processed: Blob | null;
  original: File | null;
}

export interface ProductEditorImageItem {
  id: string;
  persistedId: number | null;
  url: string;
  alt: string;
  isAltManual: boolean;
  fileSlug: string;
  isFileSlugManual: boolean;
  storagePrefix: string | null;
  widths: number[];
  variantKey: string | null;
  pendingUpload: PendingImageUpload | null;
  sourceSize: ImageSize | null;
  // Reason why the last save could not upload this photo.
  uploadError?: string;
}

export type ProductImageReadiness = 'needs-crop' | 'original' | 'adjusted';

type ImageReadinessInput = Pick<ProductEditorImageItem, 'pendingUpload' | 'sourceSize'>;

// Raw square photos are publishable as-is (cropped automatically on save); anything else raw must be cropped first.
export const getImageReadiness = ( image: ImageReadinessInput ): ProductImageReadiness => {
  const isRaw = image.pendingUpload !== null && image.pendingUpload.processed === null;
  if ( !isRaw ) {
    return 'adjusted';
  }

  const size = image.sourceSize;
  if ( !size || Math.min( size.width, size.height ) < PRODUCT_IMAGE_MIN_SOURCE_PX || !isSquareEnough( size ) ) {
    return 'needs-crop';
  }

  return 'original';
};

export const isLowResolutionImage = ( image: ImageReadinessInput ): boolean => {
  const size = image.sourceSize;
  return getImageReadiness( image ) === 'original' && size !== null && Math.min( size.width, size.height ) < LOW_RESOLUTION_PX;
};

// Even fitted with white margins at 100% zoom, such a photo cannot reach the minimum size.
export const isTooSmallImage = ( image: ImageReadinessInput ): boolean => {
  const size = image.sourceSize;
  return getImageReadiness( image ) === 'needs-crop' && size !== null && Math.max( size.width, size.height ) < PRODUCT_IMAGE_MIN_SOURCE_PX;
};

export const getImagesNeedingCrop = <T extends ImageReadinessInput>( images: readonly T[] ): T[] => {
  return images.filter( ( image ) => getImageReadiness( image ) === 'needs-crop' );
};

export interface ProductEditorAttributeAssignment {
  attributeId: number;
  textValue: string;
  textValues: string[];
  numericValue: number | null;
  booleanValue: boolean | null;
}

export interface ProductEditorVariantAttribute {
  attributeId: number;
  selectedValues: string[];
}

export interface ProductEditorVariant {
  clientKey: string;
  persistedId?: number;
  attributeId: number;
  optionValue: string;
  optionSummary: string;
  nameOverride: string | null;
  sku: string;
  priceCents: number | null;
  compareAtPriceCents: number | null;
  stock: number | null;
  isActive: boolean;
}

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
  images: ProductEditorImageItem[];
  categories: ProductCategoryAssignmentDto[];
  tagIds: number[];
  filterAttributes: ProductEditorAttributeAssignment[];
  hasVariants: boolean;
  variantAttribute: ProductEditorVariantAttribute | null;
  variants: ProductEditorVariant[];
}

export const getCoverImageUrl = ( product: Pick<ProductEditorState, 'images'> ): string => {
  const sharedCover = product.images.find( ( img ) => img.variantKey === null );
  return sharedCover?.url ?? product.images[ 0 ]?.url ?? '';
};

export const getVariantDisplayName = (
  productName: string,
  variant: Pick<ProductEditorVariant, 'nameOverride' | 'optionSummary'>
): string => {
  const custom = variant.nameOverride?.trim();
  if ( custom ) {
    return custom;
  }

  const baseName = productName.trim() || UNNAMED_PRODUCT_LABEL;
  return variant.optionSummary ? `${ baseName } - ${ variant.optionSummary }` : baseName;
};

const resolveImageNameSource = (
  productName: string,
  variants: readonly Pick<ProductEditorVariant, 'clientKey' | 'nameOverride' | 'optionSummary'>[],
  variantKey: string | null
): string => {
  const variant = variantKey === null ? undefined : variants.find( ( item ) => item.clientKey === variantKey );
  if ( variant ) {
    return getVariantDisplayName( productName, variant );
  }

  return productName.trim() || UNNAMED_PRODUCT_LABEL;
};

export const buildAutoImageAlt = ( nameSource: string ): string => {
  return nameSource.slice( 0, PRODUCT_IMAGE_ALT_MAX_LENGTH ).trim();
};

export const buildAutoImageFileSlug = ( nameSource: string ): string => {
  return normalizeImageFileSlug( nameSource );
};

export interface ProductImageNames {
  fileSlug: string;
  isFileSlugManual: boolean;
  alt: string;
  isAltManual: boolean;
}

export const buildAutoImageNames = ( nameSource: string ): ProductImageNames => ( {
  fileSlug: buildAutoImageFileSlug( nameSource ),
  isFileSlugManual: false,
  alt: buildAutoImageAlt( nameSource ),
  isAltManual: false
} );

// Recomputes only the automatic names; returns the same array when nothing changed.
export const applyAutoImageNames = (
  images: ProductEditorImageItem[],
  productName: string,
  variants: readonly Pick<ProductEditorVariant, 'clientKey' | 'nameOverride' | 'optionSummary'>[]
): ProductEditorImageItem[] => {
  let hasChanges = false;

  const nextImages = images.map( ( image ) => {
    if ( image.isAltManual && image.isFileSlugManual ) {
      return image;
    }

    const nameSource = resolveImageNameSource( productName, variants, image.variantKey );
    const alt = image.isAltManual ? image.alt : buildAutoImageAlt( nameSource );
    const fileSlug = image.isFileSlugManual ? image.fileSlug : buildAutoImageFileSlug( nameSource );
    if ( alt === image.alt && fileSlug === image.fileSlug ) {
      return image;
    }

    hasChanges = true;
    return { ...image, alt, fileSlug };
  } );

  return hasChanges ? nextImages : images;
};

export const getVariantGalleryImages = (
  images: readonly ProductEditorImageItem[],
  variantKey: string
): ProductEditorImageItem[] => {
  const variantExtras = images.filter( ( img ) => img.variantKey === variantKey );
  const sharedImages = images.filter( ( img ) => img.variantKey === null );
  return [ ...variantExtras, ...sharedImages ];
};

export const findExactCatalogItem = <T extends { name: string; slug: string }>(
  items: readonly T[],
  query: string
): T | undefined => {
  const trimmed = query.trim();
  if ( !trimmed ) {
    return undefined;
  }

  const targetSlug = slugifyText( trimmed );
  const normalized = normalizeBasicSearchText( trimmed );
  return items.find( ( item ) => item.slug === targetSlug || normalizeBasicSearchText( item.name ) === normalized );
};

export const getPrimaryCategoryAssignment = (
  categories: readonly ProductCategoryAssignmentDto[]
): ProductCategoryAssignmentDto | undefined => {
  return categories.find( ( item ) => item.isPrimary ) ?? categories[ 0 ];
};

export const getPrimaryCategoryDisplayLabel = (
  assignments: readonly ProductCategoryAssignmentDto[],
  availableCategories: readonly CategoryDto[]
): string | null => {
  const primary = assignments.find( ( item ) => item.isPrimary );
  if ( !primary ) {
    return null;
  }

  const category = availableCategories.find( ( item ) => item.id === primary.categoryId );
  if ( !category ) {
    return null;
  }

  if ( primary.primarySubCategoryId !== null ) {
    const sub = category.subCategories.find( ( item ) => item.id === primary.primarySubCategoryId );
    if ( sub ) {
      return `${ category.name } › ${ sub.name }`;
    }
  }

  return category.name;
};

export const createEmptyAttributeAssignment = ( attribute: AttributeDto ): ProductEditorAttributeAssignment => ( {
  attributeId: attribute.id,
  textValue: '',
  textValues: [],
  numericValue: null,
  booleanValue: null
} );

export const mapProductDetailToFormState = ( detail: ProductDetailDto ): ProductEditorState => {
  const variantKeyByPersistedId = new Map<number, string>();
  const firstVariantAttr = detail.variants[ 0 ]?.attributeValues[ 0 ];
  const selectedValues: string[] = [];

  const variants: ProductEditorVariant[] = detail.variants.map( ( variant ) => {
    const clientKey = `persisted-${ variant.id }`;
    variantKeyByPersistedId.set( variant.id, clientKey );

    const primaryAttr = variant.attributeValues[ 0 ];
    const optionValue = primaryAttr?.textValue?.trim() || variant.optionSummary;
    if ( optionValue && !selectedValues.includes( optionValue ) ) {
      selectedValues.push( optionValue );
    }

    return {
      clientKey,
      persistedId: variant.id,
      attributeId: primaryAttr?.attributeId ?? firstVariantAttr?.attributeId ?? 0,
      optionValue,
      optionSummary: variant.optionSummary,
      nameOverride: variant.name,
      sku: variant.sku,
      priceCents: variant.priceCents,
      compareAtPriceCents: variant.compareAtPriceCents,
      stock: variant.stock,
      isActive: variant.isActive
    };
  } );

  const variantAttribute: ProductEditorVariantAttribute | null = detail.hasVariants && firstVariantAttr
    ? { attributeId: firstVariantAttr.attributeId, selectedValues }
    : null;

  const trackStock = detail.hasVariants
    ? ( variants.length > 0 ? variants.some( ( variant ) => variant.stock !== null ) : detail.stock !== null )
    : detail.stock !== null;

  return {
    name: detail.name,
    slug: detail.slug,
    status: detail.status,
    sku: detail.sku ?? '',
    shortDescription: detail.shortDescription,
    longDescriptionHtml: detail.longDescriptionHtml,
    seoTitle: detail.seoTitle ?? '',
    seoDescription: detail.seoDescription ?? '',
    priceCents: detail.priceCents,
    compareAtPriceCents: detail.compareAtPriceCents,
    stock: detail.stock,
    trackStock,
    images: detail.images.map( ( img ) => ( {
      id: `persisted-img-${ img.id }`,
      persistedId: img.id,
      url: img.url,
      alt: img.alt,
      isAltManual: img.isAltManual,
      fileSlug: img.fileSlug,
      isFileSlugManual: img.isFileSlugManual,
      storagePrefix: img.storagePrefix,
      widths: [ ...img.widths ],
      variantKey: img.variantId !== null ? ( variantKeyByPersistedId.get( img.variantId ) ?? null ) : null,
      pendingUpload: null,
      sourceSize: null
    } ) ),
    categories: detail.categories.map( ( cat ) => ( {
      categoryId: cat.categoryId,
      subCategoryIds: [ ...cat.subCategoryIds ],
      isPrimary: cat.isPrimary,
      primarySubCategoryId: cat.primarySubCategoryId
    } ) ),
    tagIds: [ ...detail.tagIds ],
    filterAttributes: detail.attributeValues.map( ( av ) => ( {
      attributeId: av.attributeId,
      textValue: av.textValue ?? '',
      textValues: [ ...av.textValues ],
      numericValue: av.numericValue,
      booleanValue: av.booleanValue
    } ) ),
    hasVariants: detail.hasVariants,
    variantAttribute,
    variants
  };
};

const mapImagesToSavePayload = (
  state: ProductEditorState,
  stagedById: ReadonlyMap<string, UploadedProductImageDto>
): ProductImageInput[] => {
  const variantKeys = new Set( state.hasVariants ? state.variants.map( ( variant ) => variant.clientKey ) : [] );

  return state.images.map( ( image ) => {
    const staged = stagedById.get( image.id );
    const storagePrefix = staged?.storagePrefix ?? image.storagePrefix;
    if ( !storagePrefix ) {
      throw new Error( `Image ${ image.id } has no uploaded file to save` );
    }

    return {
      ...( image.persistedId !== null ? { id: image.persistedId } : {} ),
      ...( image.variantKey !== null && variantKeys.has( image.variantKey ) ? { variantClientKey: image.variantKey } : {} ),
      storagePrefix,
      ...( staged?.originalKey ? { originalKey: staged.originalKey } : {} ),
      fileSlug: image.fileSlug,
      isFileSlugManual: image.isFileSlugManual,
      alt: image.alt,
      isAltManual: image.isAltManual,
      widths: staged?.widths ?? image.widths
    };
  } );
};

export const mapFormStateToSavePayload = (
  state: ProductEditorState,
  targetStatus: ProductStatus,
  stagedById: ReadonlyMap<string, UploadedProductImageDto> = new Map()
): SaveProductRequest => {
  const categories: ProductCategoryAssignmentDto[] = state.categories.map( ( cat ) => ( {
    categoryId: cat.categoryId,
    isPrimary: cat.isPrimary,
    subCategoryIds: [ ...cat.subCategoryIds ],
    primarySubCategoryId: cat.isPrimary ? cat.primarySubCategoryId : null
  } ) );

  const attributeValues: ProductAttributeValueInput[] = state.filterAttributes.map( ( attr ) => ( {
    attributeId: attr.attributeId,
    textValue: attr.textValue.trim() || null,
    textValues: [ ...attr.textValues ],
    numericValue: attr.numericValue,
    booleanValue: attr.booleanValue
  } ) );

  const variants: ProductVariantInput[] = state.hasVariants
    ? state.variants.map( ( variant ) => ( {
      ...( variant.persistedId !== undefined ? { id: variant.persistedId } : {} ),
      clientKey: variant.clientKey,
      name: variant.nameOverride?.trim() || null,
      priceCents: variant.priceCents ?? 0,
      compareAtPriceCents: variant.compareAtPriceCents && variant.priceCents && variant.compareAtPriceCents > variant.priceCents
        ? variant.compareAtPriceCents
        : null,
      stock: state.trackStock ? Math.max( 0, Math.round( variant.stock ?? 0 ) ) : null,
      isActive: variant.isActive,
      attributeId: variant.attributeId,
      optionValue: variant.optionValue
    } ) )
    : [];

  const simplePriceCents = state.priceCents !== null && state.priceCents >= 0 ? state.priceCents : 0;
  const simpleCompareAtCents = !state.hasVariants
    && state.compareAtPriceCents !== null
    && simplePriceCents > 0
    && state.compareAtPriceCents > simplePriceCents
    ? state.compareAtPriceCents
    : null;

  return {
    name: state.name.trim(),
    slug: state.slug.trim().toLowerCase() || null,
    status: targetStatus,
    shortDescription: state.shortDescription.trim(),
    longDescriptionHtml: state.longDescriptionHtml,
    seoTitle: state.seoTitle.trim() || null,
    seoDescription: state.seoDescription.trim() || null,
    priceCents: state.hasVariants ? 0 : simplePriceCents,
    compareAtPriceCents: state.hasVariants ? null : simpleCompareAtCents,
    stock: state.hasVariants ? null : ( state.trackStock ? Math.max( 0, Math.round( state.stock ?? 0 ) ) : null ),
    hasVariants: state.hasVariants,
    categories,
    tagIds: [ ...state.tagIds ],
    attributeValues,
    variants,
    images: mapImagesToSavePayload( state, stagedById )
  };
};

// Photos of a variation that no longer applies (variations turned off) are deleted on save, not moved elsewhere.
export const getInactiveVariationImages = ( form: Pick<ProductEditorState, 'images' | 'variants' | 'hasVariants'> ): ProductEditorImageItem[] => {
  const activeKeys = new Set( form.hasVariants ? form.variants.map( ( variant ) => variant.clientKey ) : [] );
  return form.images.filter( ( image ) => image.variantKey !== null && !activeKeys.has( image.variantKey ) );
};

// The photos that will actually be saved: cropped or publishable ones that still belong somewhere.
export const getSavableImages = ( form: Pick<ProductEditorState, 'images' | 'variants' | 'hasVariants'> ): ProductEditorImageItem[] => {
  const inactiveImages = new Set( getInactiveVariationImages( form ) );
  return form.images.filter( ( image ) => !inactiveImages.has( image ) && getImageReadiness( image ) !== 'needs-crop' );
};

const findImageLimitError = ( form: ProductEditorState ): { key: string; message: string; sectionId: string } | null => {
  const savableImages = getSavableImages( form );
  const variants = form.hasVariants ? form.variants : [];

  const sharedCount = savableImages.filter( ( image ) => image.variantKey === null ).length;
  if ( sharedCount > PRODUCT_IMAGE_MAX_SHARED_COUNT ) {
    return { key: 'images', message: `A galeria geral aceita no máximo ${ PRODUCT_IMAGE_MAX_SHARED_COUNT } fotos (há ${ sharedCount }).`, sectionId: 'section-gallery' };
  }

  const crowdedVariant = variants.find( ( variant ) => savableImages.filter( ( image ) => image.variantKey === variant.clientKey ).length > PRODUCT_IMAGE_MAX_PER_VARIANT_COUNT );
  if ( crowdedVariant ) {
    return { key: 'variants', message: `A variação ${ crowdedVariant.optionSummary } aceita no máximo ${ PRODUCT_IMAGE_MAX_PER_VARIANT_COUNT } fotos.`, sectionId: 'section-variants' };
  }

  return null;
};

export interface ProductValidationParams {
  form: ProductEditorState;
  targetStatus: ProductStatus;
  slugAvailability: AvailabilityState;
}

export function validateProductForm( {
  form,
  targetStatus,
  slugAvailability
}: ProductValidationParams ): { errors: Record<string, string>; firstInvalidSectionId: string | null } {
  const errors: Record<string, string> = {};
  let firstInvalidSectionId: string | null = null;

  const recordError = ( key: string, message: string, sectionId: string ) => {
    if ( !errors[ key ] ) {
      errors[ key ] = message;
    }
    if ( !firstInvalidSectionId ) {
      firstInvalidSectionId = sectionId;
    }
  };

  const trimmedName = form.name.trim();
  if ( trimmedName.length === 0 ) {
    recordError( 'name', 'Informe o nome do produto para salvar.', 'section-identity' );
  } else if ( trimmedName.length > PRODUCT_NAME_MAX_LENGTH ) {
    recordError( 'name', `O nome do produto deve ter no máximo ${ PRODUCT_NAME_MAX_LENGTH } caracteres.`, 'section-identity' );
  }

  if ( form.shortDescription.trim().length > PRODUCT_SHORT_DESCRIPTION_MAX_LENGTH ) {
    recordError(
      'shortDescription',
      `A descrição curta deve ter no máximo ${ PRODUCT_SHORT_DESCRIPTION_MAX_LENGTH } caracteres.`,
      'section-identity'
    );
  }

  const rawSlug = form.slug.trim().toLowerCase();
  if ( rawSlug ) {
    if ( rawSlug.length > PRODUCT_SLUG_MAX_LENGTH ) {
      recordError( 'slug', `O slug deve ter no máximo ${ PRODUCT_SLUG_MAX_LENGTH } caracteres.`, 'section-identity' );
    } else if ( !PRODUCT_SLUG_REGEX.test( rawSlug ) ) {
      recordError( 'slug', 'Use apenas letras minúsculas sem acento, números e hífens.', 'section-identity' );
    } else if ( slugAvailability === 'taken' ) {
      recordError( 'slug', 'Este slug já está sendo usado por outro produto.', 'section-identity' );
    }
  } else if ( targetStatus === 'active' ) {
    recordError( 'slug', 'Informe um slug para publicar o produto.', 'section-identity' );
  }

  if ( !form.hasVariants ) {
    if (
      form.priceCents !== null
      && form.priceCents > 0
      && form.compareAtPriceCents !== null
      && form.compareAtPriceCents <= form.priceCents
    ) {
      recordError( 'compareAtPriceCents', 'O preço antigo (De) deve ser maior que o preço atual.', 'section-pricing' );
    }
  } else {
    for ( const variant of form.variants ) {
      if (
        variant.priceCents !== null
        && variant.priceCents > 0
        && variant.compareAtPriceCents !== null
        && variant.compareAtPriceCents <= variant.priceCents
      ) {
        recordError( 'variants', `Preço antigo inválido em ${ variant.optionSummary }.`, 'section-variants' );
        break;
      }
    }
  }

  const imageLimitError = findImageLimitError( form );
  if ( imageLimitError ) {
    recordError( imageLimitError.key, imageLimitError.message, imageLimitError.sectionId );
  }

  if ( targetStatus !== 'active' ) {
    return { errors, firstInvalidSectionId };
  }

  const savableSharedImages = getSavableImages( form ).filter( ( image ) => image.variantKey === null );
  if ( savableSharedImages.length === 0 ) {
    const hasSharedImages = form.images.some( ( image ) => image.variantKey === null );
    const message = hasSharedImages
      ? 'Recorte ao menos uma foto na galeria geral para publicar o produto.'
      : ( form.hasVariants
        ? 'Adicione ao menos uma foto geral do produto para publicar.'
        : 'Adicione ao menos uma foto para publicar o produto.' );
    recordError( 'images', message, 'section-gallery' );
  }

  const primaryCat = form.categories.find( ( cat ) => cat.isPrimary );
  if ( !primaryCat ) {
    recordError( 'categories', 'Selecione pelo menos uma categoria e defina a principal.', 'section-categories' );
  } else if ( primaryCat.subCategoryIds.length > 0 && primaryCat.primarySubCategoryId === null ) {
    recordError( 'categories', 'Escolha uma subcategoria como principal na categoria selecionada.', 'section-categories' );
  }

  if ( !form.hasVariants ) {
    if ( form.priceCents === null || form.priceCents <= 0 ) {
      recordError( 'priceCents', 'Informe um preço de venda maior que R$ 0,00.', 'section-pricing' );
    }

    if ( form.stock !== null && ( form.stock < 0 || !Number.isFinite( form.stock ) ) ) {
      recordError( 'stock', 'Informe um estoque válido (0 ou maior) ou deixe sem controle.', 'section-pricing' );
    }
  } else if ( !errors.variants ) {
    const activeVariants = form.variants.filter( ( variant ) => variant.isActive );
    if ( activeVariants.length === 0 ) {
      recordError( 'variants', 'Ative ao menos 1 variação com preço.', 'section-variants' );
    } else {
      for ( const variant of activeVariants ) {
        if ( variant.priceCents === null || variant.priceCents <= 0 ) {
          recordError( 'variants', `Informe o preço de venda em ${ variant.optionSummary }.`, 'section-variants' );
          break;
        }

        if ( form.trackStock && ( variant.stock === null || !Number.isFinite( variant.stock ) || variant.stock < 0 ) ) {
          recordError( 'variants', `Informe um estoque válido (0 ou maior) em ${ variant.optionSummary }.`, 'section-variants' );
          break;
        }
      }
    }
  }

  return { errors, firstInvalidSectionId };
}
