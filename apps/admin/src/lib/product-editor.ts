import { computeEffectiveProductStock, getEffectivePriceRangeCents, normalizeBasicSearchText, PRODUCT_NAME_MAX_LENGTH, PRODUCT_SHORT_DESCRIPTION_MAX_LENGTH, PRODUCT_SLUG_MAX_LENGTH, PRODUCT_SLUG_REGEX, slugifyText, type AttributeDto, type CategoryDto, type ProductAttributeValueInput, type ProductCategoryAssignmentDto, type ProductDetailDto, type ProductStatus, type ProductVariantInput, type SaveProductRequest } from '@sagrada-familia/contracts';

export { computeEffectiveProductStock, getEffectivePriceRangeCents };

export type AvailabilityState = 'idle' | 'checking' | 'available' | 'taken';

export interface ProductEditorImageItem {
  id: string;
  url: string;
  alt: string;
  backgroundRemoved: boolean;
  variantKey: string | null;
}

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

  const baseName = productName.trim() || 'Produto sem nome';
  return variant.optionSummary ? `${ baseName } - ${ variant.optionSummary }` : baseName;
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
      url: img.url,
      alt: img.alt,
      backgroundRemoved: img.backgroundRemoved,
      variantKey: img.variantId !== null ? ( variantKeyByPersistedId.get( img.variantId ) ?? null ) : null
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

export const mapFormStateToSavePayload = (
  state: ProductEditorState,
  targetStatus: ProductStatus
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
    variants
  };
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

  if ( targetStatus !== 'active' ) {
    return { errors, firstInvalidSectionId };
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
