import { ref } from 'vue';
import { CATEGORY_SKU_PREFIX, createInitialAttributes, createInitialTags, slugifyText, toSkuSegment, type CatalogAttribute, type CatalogAttributeValue, type CatalogTag, type CatalogTagGroup } from '@/data/catalog-taxonomy';
import { cloneProductCollections, createMockProducts, getEffectiveProductStock, getPrimaryCategoryAssignment, getProductAllSkus, type AdminProduct, type ProductImageItem, type ProductVariant } from '@/data/products';

export type AdminProductInput = Omit<AdminProduct, 'id' | 'createdAt' | 'updatedAt'>;

// Module-level reactive catalog state shared across /produtos, ProductQuickEditSheet, and ProductEditorView
const products = ref<AdminProduct[]>( createMockProducts() );
const tags = ref<CatalogTag[]>( createInitialTags() );
const attributes = ref<CatalogAttribute[]>( createInitialAttributes() );

const cloneProductInput = ( source: AdminProductInput ): AdminProductInput => ( {
  ...source,
  ...cloneProductCollections( source )
} );

const collectAllExistingSkus = ( excludeProductId?: string ): Set<string> => {
  const used = new Set<string>();

  for ( const item of products.value ) {
    if ( excludeProductId && item.id === excludeProductId ) {
      continue;
    }

    for ( const sku of getProductAllSkus( item ) ) {
      used.add( sku.trim().toUpperCase() );
    }
  }

  return used;
};

const getNextNumericProductSequence = (): number => {
  let maxNumber = products.value.length;

  for ( const item of products.value ) {
    const idMatch = item.id.match( /(\d+)$/ );
    if ( idMatch ) {
      maxNumber = Math.max( maxNumber, Number( idMatch[ 1 ] ) );
    }

    for ( const sku of getProductAllSkus( item ) ) {
      const skuMatch = sku.match( /^SF-[A-Z]+-(\d+)/i );
      if ( skuMatch ) {
        maxNumber = Math.max( maxNumber, Number( skuMatch[ 1 ] ) );
      }
    }
  }

  return maxNumber + 1;
};

const createEntityId = ( prefix: string ): string => {
  return `${ prefix }-${ Date.now() }-${ Math.random().toString( 36 ).slice( 2, 7 ) }`;
};

export const useCatalogStore = () => {
  const getProductById = ( id: string ): AdminProduct | undefined => {
    return products.value.find( ( item ) => item.id === id );
  };

  const getTagById = ( id: string ): CatalogTag | undefined => {
    return tags.value.find( ( item ) => item.id === id );
  };

  const getAttributeById = ( id: string ): CatalogAttribute | undefined => {
    return attributes.value.find( ( item ) => item.id === id );
  };

  const isSlugAvailable = ( slug: string, excludeProductId?: string ): boolean => {
    const normalized = slugifyText( slug );
    if ( !normalized ) {
      return false;
    }

    return !products.value.some( ( item ) => (
      item.id !== excludeProductId && item.slug.toLowerCase() === normalized
    ) );
  };

  const isSkuAvailable = ( sku: string, excludeProductId?: string, excludeVariantId?: string ): boolean => {
    const normalized = sku.trim().toUpperCase();
    if ( !normalized ) {
      return false;
    }

    for ( const item of products.value ) {
      if ( !item.hasVariants ) {
        if ( item.id !== excludeProductId && item.sku?.trim().toUpperCase() === normalized ) {
          return false;
        }
        continue;
      }

      for ( const variant of item.variants ) {
        if ( item.id === excludeProductId && variant.id === excludeVariantId ) {
          continue;
        }

        if ( variant.sku.trim().toUpperCase() === normalized ) {
          return false;
        }
      }
    }

    return true;
  };

  const generateUniqueSlug = ( baseSlug: string, excludeProductId?: string ): string => {
    const cleanBase = slugifyText( baseSlug ) || 'produto';
    if ( isSlugAvailable( cleanBase, excludeProductId ) ) {
      return cleanBase;
    }

    let counter = 2;
    let candidate = `${ cleanBase }-${ counter }`;
    while ( !isSlugAvailable( candidate, excludeProductId ) ) {
      counter += 1;
      candidate = `${ cleanBase }-${ counter }`;
    }

    return candidate;
  };

  const generateSkuBasePrefix = ( primaryCategorySlug?: string ): string => {
    const categoryPrefix = primaryCategorySlug
      ? ( CATEGORY_SKU_PREFIX[ primaryCategorySlug ] ?? 'PRD' )
      : 'PRD';
    const seq = String( getNextNumericProductSequence() ).padStart( 3, '0' );
    return `SF-${ categoryPrefix }-${ seq }`;
  };

  const generateNextSimpleSku = ( primaryCategorySlug?: string ): string => {
    const categoryPrefix = primaryCategorySlug
      ? ( CATEGORY_SKU_PREFIX[ primaryCategorySlug ] ?? 'PRD' )
      : 'PRD';
    let sequence = getNextNumericProductSequence();
    const usedSkus = collectAllExistingSkus();

    let candidate = `SF-${ categoryPrefix }-${ String( sequence ).padStart( 3, '0' ) }`;
    while ( usedSkus.has( candidate.toUpperCase() ) ) {
      sequence += 1;
      candidate = `SF-${ categoryPrefix }-${ String( sequence ).padStart( 3, '0' ) }`;
    }

    return candidate;
  };

  const generateVariantSku = ( basePrefix: string, optionLabels: string[], usedSkus: Set<string> = new Set() ): string => {
    const cleanBase = basePrefix.trim().toUpperCase() || generateSkuBasePrefix();
    const segments = optionLabels.map( ( label ) => toSkuSegment( label, 5 ) );
    const suffix = segments.length > 0 ? segments.join( '-' ) : 'VAR';
    const existingGlobalSkus = collectAllExistingSkus();

    let candidate = `${ cleanBase }-${ suffix }`;
    let counter = 2;

    while ( usedSkus.has( candidate.toUpperCase() ) || existingGlobalSkus.has( candidate.toUpperCase() ) ) {
      candidate = `${ cleanBase }-${ suffix }-${ counter }`;
      counter += 1;
    }

    return candidate;
  };

  const normalizeProductForSave = ( input: AdminProductInput ): AdminProductInput => {
    const cloned = cloneProductInput( input );
    const resolvedSlug = cloned.slug.trim()
      ? slugifyText( cloned.slug )
      : slugifyText( cloned.name ) || `produto-${ Date.now() }`;

    return {
      ...cloned,
      name: cloned.name.trim(),
      slug: resolvedSlug,
      // Parent products with variants never carry their own SKU
      sku: cloned.hasVariants ? undefined : ( cloned.sku?.trim() || generateNextSimpleSku( getPrimaryCategoryAssignment( cloned )?.categorySlug ) ),
      stock: getEffectiveProductStock( cloned )
    };
  };

  const createProduct = ( input: AdminProductInput ): AdminProduct => {
    const normalized = normalizeProductForSave( input );
    const nowIso = new Date().toISOString();
    const created: AdminProduct = {
      ...normalized,
      id: `prod-${ String( getNextNumericProductSequence() ).padStart( 2, '0' ) }-${ Math.random().toString( 36 ).slice( 2, 5 ) }`,
      createdAt: nowIso,
      updatedAt: nowIso
    };

    products.value = [ created, ...products.value ];
    return created;
  };

  const updateProduct = ( id: string, input: AdminProductInput ): AdminProduct | null => {
    const existing = getProductById( id );
    if ( !existing ) {
      return null;
    }

    const normalized = normalizeProductForSave( input );
    const nowIso = new Date().toISOString();
    const updated: AdminProduct = {
      ...normalized,
      id: existing.id,
      createdAt: existing.createdAt,
      updatedAt: nowIso
    };

    products.value = products.value.map( ( item ) => (
      item.id === id ? updated : item
    ) );

    return updated;
  };

  const patchProduct = ( id: string, updater: ( item: AdminProduct, nowIso: string ) => AdminProduct ): AdminProduct | null => {
    const target = getProductById( id );
    if ( !target ) {
      return null;
    }

    const nowIso = new Date().toISOString();
    const next = updater( target, nowIso );

    products.value = products.value.map( ( item ) => (
      item.id === id ? next : item
    ) );

    return next;
  };

  const duplicateProductFromDraft = ( sourceInput: AdminProductInput ): AdminProduct => {
    const cloned = cloneProductInput( sourceInput );
    const primaryCategorySlug = getPrimaryCategoryAssignment( cloned )?.categorySlug;
    const baseName = cloned.name.trim() || 'Produto sem nome';
    const nextName = baseName.endsWith( '(Cópia)' ) ? baseName : `${ baseName } (Cópia)`;
    const nextSlug = generateUniqueSlug( `${ cloned.slug || slugifyText( baseName ) }-copia` );
    const nowIso = new Date().toISOString();
    const newProductId = `prod-${ String( getNextNumericProductSequence() ).padStart( 2, '0' ) }-${ Math.random().toString( 36 ).slice( 2, 5 ) }`;

    const variantIdMap = new Map<string, string>();
    const usedSkus = collectAllExistingSkus();
    const baseSkuPrefix = generateSkuBasePrefix( primaryCategorySlug );

    const remappedVariants: ProductVariant[] = cloned.variants.map( ( variant, index ) => {
      const nextVariantId = `${ newProductId }-var-${ index + 1 }`;
      variantIdMap.set( variant.id, nextVariantId );

      const optionLabels = variant.optionSummary
        ? variant.optionSummary.split( '/' ).map( ( part ) => part.trim() )
        : [ String( index + 1 ) ];
      const nextVariantSku = generateVariantSku( baseSkuPrefix, optionLabels, usedSkus );
      usedSkus.add( nextVariantSku.toUpperCase() );

      return {
        ...variant,
        id: nextVariantId,
        sku: nextVariantSku
      };
    } );

    const remappedImages: ProductImageItem[] = cloned.images.map( ( img, index ) => ( {
      ...img,
      id: `${ newProductId }-img-${ index + 1 }`,
      variantId: img.variantId ? ( variantIdMap.get( img.variantId ) ?? null ) : null
    } ) );

    const nextSimpleSku = cloned.hasVariants ? undefined : generateNextSimpleSku( primaryCategorySlug );

    const copy: AdminProduct = {
      ...cloned,
      id: newProductId,
      name: nextName,
      slug: nextSlug,
      status: 'draft',
      sku: nextSimpleSku,
      images: remappedImages,
      variants: remappedVariants,
      stock: getEffectiveProductStock( {
        hasVariants: cloned.hasVariants,
        variants: remappedVariants,
        stock: cloned.stock
      } ),
      createdAt: nowIso,
      updatedAt: nowIso
    };

    products.value = [ copy, ...products.value ];
    return copy;
  };

  const duplicateProductById = ( id: string ): AdminProduct | null => {
    const source = getProductById( id );
    if ( !source ) {
      return null;
    }

    const { id: _id, createdAt: _createdAt, updatedAt: _updatedAt, ...rest } = source;
    return duplicateProductFromDraft( rest );
  };

  const deleteProduct = ( id: string ): AdminProduct | null => {
    const target = getProductById( id );
    if ( !target ) {
      return null;
    }

    products.value = products.value.filter( ( item ) => item.id !== id );
    return target;
  };

  const deleteProductsByIds = ( ids: Set<string> ): number => {
    const previousLength = products.value.length;
    products.value = products.value.filter( ( item ) => !ids.has( item.id ) );
    return previousLength - products.value.length;
  };

  // Inline taxonomy creation
  const createTag = ( name: string, group: CatalogTagGroup = 'custom' ): CatalogTag => {
    const trimmedName = name.trim();
    const baseSlug = slugifyText( trimmedName ) || `tag-${ Date.now() }`;
    const existing = tags.value.find( ( tag ) => tag.slug === baseSlug || tag.name.toLowerCase() === trimmedName.toLowerCase() );
    if ( existing ) {
      return existing;
    }

    const created: CatalogTag = {
      id: baseSlug,
      name: trimmedName,
      slug: baseSlug,
      group
    };

    tags.value = [ ...tags.value, created ];
    return created;
  };

  const createAttribute = ( name: string ): CatalogAttribute => {
    const trimmedName = name.trim();
    const baseSlug = slugifyText( trimmedName ) || createEntityId( 'attr' );
    const existing = attributes.value.find( ( attr ) => attr.slug === baseSlug || attr.name.toLowerCase() === trimmedName.toLowerCase() );
    if ( existing ) {
      return existing;
    }

    const created: CatalogAttribute = {
      id: baseSlug,
      name: trimmedName,
      slug: baseSlug,
      values: []
    };

    attributes.value = [ ...attributes.value, created ];
    return created;
  };

  const addAttributeValue = ( attributeId: string, label: string ): CatalogAttributeValue | null => {
    const targetAttribute = getAttributeById( attributeId );
    const trimmedLabel = label.trim();
    if ( !targetAttribute || !trimmedLabel ) {
      return null;
    }

    const valSlug = slugifyText( trimmedLabel ) || createEntityId( 'val' );
    const existing = targetAttribute.values.find( ( val ) => (
      val.slug === valSlug || val.label.toLowerCase() === trimmedLabel.toLowerCase()
    ) );
    if ( existing ) {
      return existing;
    }

    const createdValue: CatalogAttributeValue = {
      id: `${ targetAttribute.id }:${ valSlug }`,
      label: trimmedLabel,
      slug: valSlug
    };

    attributes.value = attributes.value.map( ( attr ) => (
      attr.id === attributeId
        ? { ...attr, values: [ ...attr.values, createdValue ] }
        : attr
    ) );

    return createdValue;
  };

  return {
    products,
    tags,
    attributes,
    getProductById,
    getTagById,
    getAttributeById,
    isSlugAvailable,
    isSkuAvailable,
    generateUniqueSlug,
    generateSkuBasePrefix,
    generateNextSimpleSku,
    generateVariantSku,
    createProduct,
    updateProduct,
    patchProduct,
    duplicateProductFromDraft,
    duplicateProductById,
    deleteProduct,
    deleteProductsByIds,
    createTag,
    createAttribute,
    addAttributeValue
  };
};
