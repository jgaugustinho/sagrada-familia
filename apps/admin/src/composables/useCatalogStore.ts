import { ref } from 'vue';
import { CATEGORY_SKU_PREFIX, createInitialAttributes, createInitialTags, slugifyText, toSkuSegment, type CatalogAttribute, type CatalogAttributeValue, type CatalogTag, type CatalogTagGroup } from '@/data/catalog-taxonomy';
import { createInitialCategories, findCategoryBySlug, findSubCategoryBySlug, type AdminCategory, type AdminCategoryInput, type AdminSubCategory, type AdminSubCategoryInput } from '@/data/categories';
import { cloneProductCollections, createMockProducts, getEffectiveProductStock, getPrimaryCategoryAssignment, getProductAllSkus, type AdminProduct, type ProductCategoryAssignment, type ProductImageItem, type ProductVariant } from '@/data/products';

export type AdminProductInput = Omit<AdminProduct, 'id' | 'createdAt' | 'updatedAt'>;

export interface CategoryDeletionSelection {
  categoryIds: string[];
  subCategoryIds: string[];
}

export interface CategoryDeletionImpact {
  deletedCategories: AdminCategory[];
  cascadedSubCategoriesCount: number;
  standaloneDeletedSubCategories: { parent: AdminCategory; sub: AdminSubCategory }[];
  remainingCategories: AdminCategory[];
  exclusiveProducts: AdminProduct[];
  multiCategoryProducts: AdminProduct[];
  subcategoryOnlyAffectedProducts: AdminProduct[];
  requiresReassignment: boolean;
  cannotReassign: boolean;
}

export interface CategoryReassignmentTarget {
  categorySlug: string;
  subCategorySlug?: string;
}

// Module-level reactive catalog state shared across /produtos, /categorias, ProductQuickEditSheet, and ProductEditorView
const products = ref<AdminProduct[]>( createMockProducts() );
const categories = ref<AdminCategory[]>( createInitialCategories() );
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

  // Category & Subcategory lookups and CRUD
  const getCategoryById = ( id: string ): AdminCategory | undefined => {
    return categories.value.find( ( category ) => category.id === id );
  };

  const getCategoryBySlug = ( slug: string ): AdminCategory | undefined => {
    return findCategoryBySlug( categories.value, slug );
  };

  const getSubCategoryById = ( subId: string ): { parent: AdminCategory; sub: AdminSubCategory } | undefined => {
    for ( const parent of categories.value ) {
      const found = parent.subCategories.find( ( sub ) => sub.id === subId );
      if ( found ) {
        return { parent, sub: found };
      }
    }

    return undefined;
  };

  const getSubCategoryBySlug = ( categorySlug: string, subCategorySlug: string ): AdminSubCategory | undefined => {
    return findSubCategoryBySlug( categories.value, categorySlug, subCategorySlug );
  };

  const isCategorySlugAvailable = ( slug: string, excludeCategoryId?: string ): boolean => {
    const normalized = slugifyText( slug );
    if ( !normalized ) {
      return false;
    }

    return !categories.value.some( ( category ) => (
      category.id !== excludeCategoryId && category.slug.toLowerCase() === normalized
    ) );
  };

  const isSubCategorySlugAvailable = (
    parentId: string,
    slug: string,
    excludeSubCategoryId?: string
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

  const getCategoryProductCount = ( categorySlug: string ): number => {
    return products.value.filter( ( product ) => (
      product.categories.some( ( assignment ) => assignment.categorySlug === categorySlug )
    ) ).length;
  };

  const getSubCategoryProductCount = ( categorySlug: string, subCategorySlug: string ): number => {
    return products.value.filter( ( product ) => (
      product.categories.some( ( assignment ) => (
        assignment.categorySlug === categorySlug && assignment.subCategorySlugs.includes( subCategorySlug )
      ) )
    ) ).length;
  };

  const normalizeCategorySlug = ( rawSlug: string, fallbackName: string ): string => {
    return slugifyText( rawSlug ) || slugifyText( fallbackName ) || `categoria-${ Date.now() }`;
  };

  const createCategory = ( input: AdminCategoryInput ): AdminCategory => {
    const nowIso = new Date().toISOString();
    const created: AdminCategory = {
      id: createEntityId( 'cat' ),
      name: input.name.trim(),
      slug: normalizeCategorySlug( input.slug, input.name ),
      eyebrow: input.eyebrow.trim(),
      description: input.description.trim(),
      megaMenuImageUrl: input.megaMenuImageUrl.trim(),
      seoTitle: input.seoTitle?.trim() || undefined,
      seoDescription: input.seoDescription?.trim() || undefined,
      subCategories: [],
      createdAt: nowIso,
      updatedAt: nowIso
    };

    categories.value = [ created, ...categories.value ];
    return created;
  };

  const createSubCategory = ( parentId: string, input: AdminSubCategoryInput ): AdminSubCategory | null => {
    const parent = getCategoryById( parentId );
    if ( !parent ) {
      return null;
    }

    const nowIso = new Date().toISOString();
    const created: AdminSubCategory = {
      id: createEntityId( 'sub' ),
      parentId: parent.id,
      name: input.name.trim(),
      slug: normalizeCategorySlug( input.slug, input.name ),
      seoTitle: input.seoTitle?.trim() || undefined,
      seoDescription: input.seoDescription?.trim() || undefined,
      createdAt: nowIso,
      updatedAt: nowIso
    };

    categories.value = categories.value.map( ( category ) => (
      category.id === parent.id
        ? { ...category, subCategories: [ ...category.subCategories, created ], updatedAt: nowIso }
        : category
    ) );

    return created;
  };

  const updateCategory = ( id: string, input: AdminCategoryInput ): AdminCategory | null => {
    const existing = getCategoryById( id );
    if ( !existing ) {
      return null;
    }

    const nowIso = new Date().toISOString();
    const oldSlug = existing.slug;
    const nextSlug = normalizeCategorySlug( input.slug, input.name );

    const updated: AdminCategory = {
      ...existing,
      name: input.name.trim(),
      slug: nextSlug,
      eyebrow: input.eyebrow.trim(),
      description: input.description.trim(),
      megaMenuImageUrl: input.megaMenuImageUrl.trim(),
      seoTitle: input.seoTitle?.trim() || undefined,
      seoDescription: input.seoDescription?.trim() || undefined,
      updatedAt: nowIso
    };

    categories.value = categories.value.map( ( category ) => (
      category.id === id ? updated : category
    ) );

    if ( nextSlug !== oldSlug ) {
      products.value = products.value.map( ( product ) => {
        const hasMatch = product.categories.some( ( assignment ) => assignment.categorySlug === oldSlug );
        if ( !hasMatch ) {
          return product;
        }

        return {
          ...product,
          categories: product.categories.map( ( assignment ) => (
            assignment.categorySlug === oldSlug
              ? { ...assignment, categorySlug: nextSlug }
              : assignment
          ) ),
          updatedAt: nowIso
        };
      } );
    }

    return updated;
  };

  const updateSubCategory = (
    subId: string,
    targetParentId: string,
    input: AdminSubCategoryInput
  ): { parent: AdminCategory; sub: AdminSubCategory } | null => {
    const located = getSubCategoryById( subId );
    const targetParent = getCategoryById( targetParentId );
    if ( !located || !targetParent ) {
      return null;
    }

    const { parent: oldParent, sub: oldSub } = located;
    const nowIso = new Date().toISOString();
    const oldSubSlug = oldSub.slug;
    const nextSubSlug = normalizeCategorySlug( input.slug, input.name );

    const updatedSub: AdminSubCategory = {
      ...oldSub,
      parentId: targetParent.id,
      name: input.name.trim(),
      slug: nextSubSlug,
      seoTitle: input.seoTitle?.trim() || undefined,
      seoDescription: input.seoDescription?.trim() || undefined,
      updatedAt: nowIso
    };

    if ( oldParent.id === targetParent.id ) {
      categories.value = categories.value.map( ( category ) => (
        category.id === oldParent.id
          ? {
            ...category,
            subCategories: category.subCategories.map( ( sub ) => ( sub.id === subId ? updatedSub : sub ) ),
            updatedAt: nowIso
          }
          : category
      ) );

      if ( nextSubSlug !== oldSubSlug ) {
        products.value = products.value.map( ( product ) => {
          const hasMatch = product.categories.some( ( assignment ) => (
            assignment.categorySlug === oldParent.slug && assignment.subCategorySlugs.includes( oldSubSlug )
          ) );
          if ( !hasMatch ) {
            return product;
          }

          return {
            ...product,
            categories: product.categories.map( ( assignment ) => {
              if ( assignment.categorySlug !== oldParent.slug ) {
                return assignment;
              }

              const replaced = assignment.subCategorySlugs.map( ( slug ) => ( slug === oldSubSlug ? nextSubSlug : slug ) );
              const uniqueSubs = Array.from( new Set( replaced ) );
              return {
                ...assignment,
                subCategorySlugs: uniqueSubs,
                primarySubCategorySlug: assignment.primarySubCategorySlug === oldSubSlug
                  ? nextSubSlug
                  : assignment.primarySubCategorySlug
              };
            } ),
            updatedAt: nowIso
          };
        } );
      }

      const refreshedParent = getCategoryById( targetParent.id ) ?? targetParent;
      return { parent: refreshedParent, sub: updatedSub };
    }

    // Move subcategory to a different parent category
    categories.value = categories.value.map( ( category ) => {
      if ( category.id === oldParent.id ) {
        return {
          ...category,
          subCategories: category.subCategories.filter( ( sub ) => sub.id !== subId ),
          updatedAt: nowIso
        };
      }

      if ( category.id === targetParent.id ) {
        return {
          ...category,
          subCategories: [ ...category.subCategories, updatedSub ],
          updatedAt: nowIso
        };
      }

      return category;
    } );

    products.value = products.value.map( ( product ) => {
      const oldAssignment = product.categories.find( ( assignment ) => (
        assignment.categorySlug === oldParent.slug && assignment.subCategorySlugs.includes( oldSubSlug )
      ) );
      if ( !oldAssignment ) {
        return product;
      }

      const remainingOldSubs = oldAssignment.subCategorySlugs.filter( ( slug ) => slug !== oldSubSlug );
      const movedPrimary = oldAssignment.isPrimary && (
        oldAssignment.primarySubCategorySlug === oldSubSlug || remainingOldSubs.length === 0
      );

      let nextCategories: ProductCategoryAssignment[] = [];
      for ( const assignment of product.categories ) {
        if ( assignment.categorySlug === oldParent.slug ) {
          if ( remainingOldSubs.length > 0 ) {
            nextCategories.push( {
              ...assignment,
              subCategorySlugs: remainingOldSubs,
              isPrimary: movedPrimary ? false : assignment.isPrimary,
              primarySubCategorySlug: movedPrimary ? undefined : assignment.primarySubCategorySlug
            } );
          }
          continue;
        }

        nextCategories.push( {
          ...assignment,
          subCategorySlugs: [ ...assignment.subCategorySlugs ],
          isPrimary: movedPrimary ? false : assignment.isPrimary,
          primarySubCategorySlug: movedPrimary ? undefined : assignment.primarySubCategorySlug
        } );
      }

      const existingTargetIndex = nextCategories.findIndex( ( item ) => item.categorySlug === targetParent.slug );
      if ( existingTargetIndex >= 0 ) {
        const target = nextCategories[ existingTargetIndex ]!;
        const mergedSubs = target.subCategorySlugs.includes( nextSubSlug )
          ? target.subCategorySlugs
          : [ ...target.subCategorySlugs, nextSubSlug ];
        nextCategories[ existingTargetIndex ] = {
          ...target,
          subCategorySlugs: mergedSubs,
          isPrimary: movedPrimary || target.isPrimary,
          primarySubCategorySlug: movedPrimary
            ? nextSubSlug
            : ( target.isPrimary ? ( target.primarySubCategorySlug ?? nextSubSlug ) : target.primarySubCategorySlug )
        };
      } else {
        nextCategories = [
          ...nextCategories,
          {
            categorySlug: targetParent.slug,
            subCategorySlugs: [ nextSubSlug ],
            isPrimary: movedPrimary || nextCategories.length === 0,
            primarySubCategorySlug: ( movedPrimary || nextCategories.length === 0 ) ? nextSubSlug : undefined
          }
        ];
      }

      return {
        ...product,
        categories: nextCategories,
        updatedAt: nowIso
      };
    } );

    const refreshedParent = getCategoryById( targetParent.id ) ?? targetParent;
    return { parent: refreshedParent, sub: updatedSub };
  };

  const promoteSubCategoryToCategory = ( subId: string, input: AdminCategoryInput ): AdminCategory | null => {
    const located = getSubCategoryById( subId );
    if ( !located ) {
      return null;
    }

    const { parent: oldParent, sub: oldSub } = located;
    const nowIso = new Date().toISOString();
    const nextSlug = normalizeCategorySlug( input.slug, input.name );

    const promotedCategory: AdminCategory = {
      id: createEntityId( 'cat' ),
      name: input.name.trim(),
      slug: nextSlug,
      eyebrow: input.eyebrow.trim(),
      description: input.description.trim(),
      megaMenuImageUrl: input.megaMenuImageUrl.trim(),
      seoTitle: input.seoTitle?.trim() || undefined,
      seoDescription: input.seoDescription?.trim() || undefined,
      subCategories: [],
      createdAt: oldSub.createdAt,
      updatedAt: nowIso
    };

    categories.value = [
      promotedCategory,
      ...categories.value.map( ( category ) => (
        category.id === oldParent.id
          ? {
            ...category,
            subCategories: category.subCategories.filter( ( sub ) => sub.id !== subId ),
            updatedAt: nowIso
          }
          : category
      ) )
    ];

    products.value = products.value.map( ( product ) => {
      const oldAssignment = product.categories.find( ( assignment ) => (
        assignment.categorySlug === oldParent.slug && assignment.subCategorySlugs.includes( oldSub.slug )
      ) );
      if ( !oldAssignment ) {
        return product;
      }

      const remainingOldSubs = oldAssignment.subCategorySlugs.filter( ( slug ) => slug !== oldSub.slug );
      const shouldBecomePrimary = oldAssignment.isPrimary && (
        oldAssignment.primarySubCategorySlug === oldSub.slug || remainingOldSubs.length === 0
      );

      const nextCategories: ProductCategoryAssignment[] = [];
      for ( const assignment of product.categories ) {
        if ( assignment.categorySlug === oldParent.slug ) {
          if ( remainingOldSubs.length > 0 ) {
            nextCategories.push( {
              ...assignment,
              subCategorySlugs: remainingOldSubs,
              isPrimary: shouldBecomePrimary ? false : assignment.isPrimary,
              primarySubCategorySlug: shouldBecomePrimary ? undefined : assignment.primarySubCategorySlug
            } );
          }
          continue;
        }

        nextCategories.push( {
          ...assignment,
          subCategorySlugs: [ ...assignment.subCategorySlugs ],
          isPrimary: shouldBecomePrimary ? false : assignment.isPrimary,
          primarySubCategorySlug: shouldBecomePrimary ? undefined : assignment.primarySubCategorySlug
        } );
      }

      const newAssignment: ProductCategoryAssignment = {
        categorySlug: promotedCategory.slug,
        subCategorySlugs: [],
        isPrimary: shouldBecomePrimary || nextCategories.length === 0,
        primarySubCategorySlug: undefined
      };

      return {
        ...product,
        categories: [ ...nextCategories, newAssignment ],
        updatedAt: nowIso
      };
    } );

    return promotedCategory;
  };

  const demoteCategoryToSubCategory = (
    categoryId: string,
    targetParentId: string,
    input: AdminSubCategoryInput
  ): { parent: AdminCategory; sub: AdminSubCategory } | null => {
    const sourceCategory = getCategoryById( categoryId );
    const targetParent = getCategoryById( targetParentId );
    if (
      !sourceCategory
      || !targetParent
      || sourceCategory.id === targetParent.id
      || sourceCategory.subCategories.length > 0
    ) {
      return null;
    }

    const nowIso = new Date().toISOString();
    const nextSubSlug = normalizeCategorySlug( input.slug, input.name );

    const createdSub: AdminSubCategory = {
      id: createEntityId( 'sub' ),
      parentId: targetParent.id,
      name: input.name.trim(),
      slug: nextSubSlug,
      seoTitle: input.seoTitle?.trim() || undefined,
      seoDescription: input.seoDescription?.trim() || undefined,
      createdAt: sourceCategory.createdAt,
      updatedAt: nowIso
    };

    categories.value = categories.value
      .filter( ( category ) => category.id !== sourceCategory.id )
      .map( ( category ) => (
        category.id === targetParent.id
          ? { ...category, subCategories: [ ...category.subCategories, createdSub ], updatedAt: nowIso }
          : category
      ) );

    products.value = products.value.map( ( product ) => {
      const oldAssignment = product.categories.find( ( assignment ) => assignment.categorySlug === sourceCategory.slug );
      if ( !oldAssignment ) {
        return product;
      }

      const wasPrimary = oldAssignment.isPrimary;
      let nextCategories: ProductCategoryAssignment[] = product.categories
        .filter( ( assignment ) => assignment.categorySlug !== sourceCategory.slug )
        .map( ( assignment ) => ( {
          ...assignment,
          subCategorySlugs: [ ...assignment.subCategorySlugs ],
          isPrimary: wasPrimary ? false : assignment.isPrimary,
          primarySubCategorySlug: wasPrimary ? undefined : assignment.primarySubCategorySlug
        } ) );

      const existingTargetIndex = nextCategories.findIndex( ( item ) => item.categorySlug === targetParent.slug );
      if ( existingTargetIndex >= 0 ) {
        const target = nextCategories[ existingTargetIndex ]!;
        const mergedSubs = target.subCategorySlugs.includes( nextSubSlug )
          ? target.subCategorySlugs
          : [ ...target.subCategorySlugs, nextSubSlug ];
        nextCategories[ existingTargetIndex ] = {
          ...target,
          subCategorySlugs: mergedSubs,
          isPrimary: wasPrimary || target.isPrimary,
          primarySubCategorySlug: wasPrimary
            ? nextSubSlug
            : ( target.isPrimary ? ( target.primarySubCategorySlug ?? nextSubSlug ) : target.primarySubCategorySlug )
        };
      } else {
        nextCategories = [
          ...nextCategories,
          {
            categorySlug: targetParent.slug,
            subCategorySlugs: [ nextSubSlug ],
            isPrimary: wasPrimary || nextCategories.length === 0,
            primarySubCategorySlug: ( wasPrimary || nextCategories.length === 0 ) ? nextSubSlug : undefined
          }
        ];
      }

      return {
        ...product,
        categories: nextCategories,
        updatedAt: nowIso
      };
    } );

    const refreshedParent = getCategoryById( targetParent.id ) ?? targetParent;
    return { parent: refreshedParent, sub: createdSub };
  };

  const analyzeCategoryDeletion = ( selection: CategoryDeletionSelection ): CategoryDeletionImpact => {
    const deletedCategoryIdSet = new Set( selection.categoryIds );
    const deletedCategories = categories.value.filter( ( category ) => deletedCategoryIdSet.has( category.id ) );
    const deletedCategorySlugSet = new Set( deletedCategories.map( ( category ) => category.slug ) );
    const cascadedSubCategoriesCount = deletedCategories.reduce(
      ( sum, category ) => sum + category.subCategories.length,
      0
    );

    const standaloneDeletedSubCategories: { parent: AdminCategory; sub: AdminSubCategory }[] = [];
    const seenStandaloneSubIds = new Set<string>();
    for ( const subId of selection.subCategoryIds ) {
      if ( seenStandaloneSubIds.has( subId ) ) {
        continue;
      }

      const located = getSubCategoryById( subId );
      if ( located && !deletedCategoryIdSet.has( located.parent.id ) ) {
        seenStandaloneSubIds.add( subId );
        standaloneDeletedSubCategories.push( located );
      }
    }

    const standaloneSubKeys = new Set(
      standaloneDeletedSubCategories.map( ( entry ) => `${ entry.parent.slug }:${ entry.sub.slug }` )
    );

    const remainingCategories = categories.value.filter( ( category ) => !deletedCategoryIdSet.has( category.id ) );

    const exclusiveProducts: AdminProduct[] = [];
    const multiCategoryProducts: AdminProduct[] = [];
    const subcategoryOnlyAffectedProducts: AdminProduct[] = [];

    for ( const product of products.value ) {
      const hasDeletedTopCategory = product.categories.some( ( assignment ) => (
        deletedCategorySlugSet.has( assignment.categorySlug )
      ) );

      if ( hasDeletedTopCategory ) {
        const survivingAssignments = product.categories.filter( ( assignment ) => (
          !deletedCategorySlugSet.has( assignment.categorySlug )
        ) );

        if ( survivingAssignments.length === 0 ) {
          exclusiveProducts.push( product );
        } else {
          multiCategoryProducts.push( product );
        }
        continue;
      }

      const hasStandaloneDeletedSub = product.categories.some( ( assignment ) => (
        assignment.subCategorySlugs.some( ( subSlug ) => (
          standaloneSubKeys.has( `${ assignment.categorySlug }:${ subSlug }` )
        ) )
      ) );

      if ( hasStandaloneDeletedSub ) {
        subcategoryOnlyAffectedProducts.push( product );
      }
    }

    const requiresReassignment = exclusiveProducts.length > 0;
    const cannotReassign = requiresReassignment && remainingCategories.length === 0;

    return {
      deletedCategories,
      cascadedSubCategoriesCount,
      standaloneDeletedSubCategories,
      remainingCategories,
      exclusiveProducts,
      multiCategoryProducts,
      subcategoryOnlyAffectedProducts,
      requiresReassignment,
      cannotReassign
    };
  };

  const deleteCategoriesAndSubCategories = (
    selection: CategoryDeletionSelection,
    reassignment?: CategoryReassignmentTarget
  ): { deletedCategoriesCount: number; deletedSubCategoriesCount: number; reassignedProductsCount: number } | null => {
    const impact = analyzeCategoryDeletion( selection );
    if ( impact.cannotReassign ) {
      return null;
    }

    let destinationCategory: AdminCategory | undefined;
    let destinationSubCategory: AdminSubCategory | undefined;

    if ( impact.requiresReassignment ) {
      if ( !reassignment?.categorySlug ) {
        return null;
      }

      destinationCategory = impact.remainingCategories.find( ( category ) => category.slug === reassignment.categorySlug );
      if ( !destinationCategory ) {
        return null;
      }

      if ( reassignment.subCategorySlug ) {
        const standaloneSubIdSet = new Set( impact.standaloneDeletedSubCategories.map( ( entry ) => entry.sub.id ) );
        destinationSubCategory = destinationCategory.subCategories.find( ( sub ) => (
          sub.slug === reassignment.subCategorySlug && !standaloneSubIdSet.has( sub.id )
        ) );
      }
    }

    const nowIso = new Date().toISOString();
    const deletedCategoryIdSet = new Set( impact.deletedCategories.map( ( category ) => category.id ) );
    const deletedCategorySlugSet = new Set( impact.deletedCategories.map( ( category ) => category.slug ) );
    const standaloneDeletedSubIdSet = new Set( impact.standaloneDeletedSubCategories.map( ( entry ) => entry.sub.id ) );
    const standaloneSubMap = new Map<string, Set<string>>();

    for ( const { parent, sub } of impact.standaloneDeletedSubCategories ) {
      const existingSet = standaloneSubMap.get( parent.slug ) ?? new Set<string>();
      existingSet.add( sub.slug );
      standaloneSubMap.set( parent.slug, existingSet );
    }

    const exclusiveProductIdSet = new Set( impact.exclusiveProducts.map( ( product ) => product.id ) );
    const multiCategoryProductIdSet = new Set( impact.multiCategoryProducts.map( ( product ) => product.id ) );
    const subOnlyProductIdSet = new Set( impact.subcategoryOnlyAffectedProducts.map( ( product ) => product.id ) );

    products.value = products.value.map( ( product ) => {
      if ( exclusiveProductIdSet.has( product.id ) && destinationCategory ) {
        const reassignedAssignment: ProductCategoryAssignment = {
          categorySlug: destinationCategory.slug,
          subCategorySlugs: destinationSubCategory ? [ destinationSubCategory.slug ] : [],
          isPrimary: true,
          primarySubCategorySlug: destinationSubCategory?.slug
        };

        return {
          ...product,
          categories: [ reassignedAssignment ],
          updatedAt: nowIso
        };
      }

      if ( multiCategoryProductIdSet.has( product.id ) || subOnlyProductIdSet.has( product.id ) ) {
        const cleanedAssignments: ProductCategoryAssignment[] = product.categories
          .filter( ( assignment ) => !deletedCategorySlugSet.has( assignment.categorySlug ) )
          .map( ( assignment ) => {
            const removedSubs = standaloneSubMap.get( assignment.categorySlug );
            if ( !removedSubs || removedSubs.size === 0 ) {
              return { ...assignment, subCategorySlugs: [ ...assignment.subCategorySlugs ] };
            }

            const nextSubs = assignment.subCategorySlugs.filter( ( slug ) => !removedSubs.has( slug ) );
            const nextPrimarySub = assignment.primarySubCategorySlug && removedSubs.has( assignment.primarySubCategorySlug )
              ? nextSubs[ 0 ]
              : assignment.primarySubCategorySlug;

            return {
              ...assignment,
              subCategorySlugs: nextSubs,
              primarySubCategorySlug: nextPrimarySub
            };
          } );

        if ( cleanedAssignments.length > 0 && !cleanedAssignments.some( ( item ) => item.isPrimary ) ) {
          const first = cleanedAssignments[ 0 ]!;
          cleanedAssignments[ 0 ] = {
            ...first,
            isPrimary: true,
            primarySubCategorySlug: first.primarySubCategorySlug ?? first.subCategorySlugs[ 0 ]
          };
        }

        return {
          ...product,
          categories: cleanedAssignments,
          updatedAt: nowIso
        };
      }

      return product;
    } );

    categories.value = categories.value
      .filter( ( category ) => !deletedCategoryIdSet.has( category.id ) )
      .map( ( category ) => {
        const hasStandaloneRemoved = category.subCategories.some( ( sub ) => standaloneDeletedSubIdSet.has( sub.id ) );
        if ( !hasStandaloneRemoved ) {
          return category;
        }

        return {
          ...category,
          subCategories: category.subCategories.filter( ( sub ) => !standaloneDeletedSubIdSet.has( sub.id ) ),
          updatedAt: nowIso
        };
      } );

    return {
      deletedCategoriesCount: impact.deletedCategories.length,
      deletedSubCategoriesCount: impact.cascadedSubCategoriesCount + impact.standaloneDeletedSubCategories.length,
      reassignedProductsCount: impact.exclusiveProducts.length
    };
  };

  return {
    products,
    categories,
    tags,
    attributes,
    getProductById,
    getTagById,
    getAttributeById,
    getCategoryById,
    getCategoryBySlug,
    getSubCategoryById,
    getSubCategoryBySlug,
    isSlugAvailable,
    isSkuAvailable,
    isCategorySlugAvailable,
    isSubCategorySlugAvailable,
    getCategoryProductCount,
    getSubCategoryProductCount,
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
    addAttributeValue,
    createCategory,
    createSubCategory,
    updateCategory,
    updateSubCategory,
    promoteSubCategoryToCategory,
    demoteCategoryToSubCategory,
    analyzeCategoryDeletion,
    deleteCategoriesAndSubCategories
  };
};
