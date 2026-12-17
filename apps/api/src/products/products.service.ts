import { BadRequestException, ConflictException, Injectable, NotFoundException, StreamableFile } from '@nestjs/common';
import { and } from '@prisma/orm-postgres/orm-client';
import { calculateNextPriceCents, calculateNextPromotionPricing, calculateNextStock, formatSimpleProductSku, formatVariantProductSku, normalizeBasicSearchText, PRODUCT_MAX_PRICE_CENTS, PRODUCT_NAME_MAX_LENGTH, type BulkDeleteProductsRequest, type BulkProductsMutationResultDto, type BulkUpdateProductCategoryRequest, type BulkUpdateProductPriceRequest, type BulkUpdateProductPromotionRequest, type BulkUpdateProductStatusRequest, type BulkUpdateProductStockRequest, type CreateProductRequest, type ProductAvailabilityResponseDto, type ProductBulkSelection, type ProductCategoryAssignmentDto, type ProductDetailDto, type ProductListItemDto, type ProductListResponseDto, type ProductListStatusCountsDto, type ProductStatus, type QuickUpdateProductRequest, type SaveProductRequest, type UpdateProductRequest } from '@sagrada-familia/contracts';
import { getUniqueViolationConstraint, isUniqueViolation } from '../prisma/pg-errors.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { buildUniqueProductSlug, computeEffectiveProductStock, computeKpiStats, filterProductRecords, resolveLowestVariantPricing, sortProductRecords, toProductDetailDto, toProductListItemDto, type LoadedProductListRecord, type LoadedVariantAttributeRow } from './products.helpers.js';
import { ProductImagesService, type ProductVariantReferences } from './product-images.service.js';
import type { CheckAvailabilityQueryInput, ProductListQueryInput } from './products.schemas.js';

type PrismaOrm = PrismaService[ 'db' ][ 'orm' ];

const PRODUCT_IMAGE_CONSTRAINT_PREFIX = 'ProductImage_';
const PHOTO_REQUIRED_MESSAGE = 'Adicione ao menos uma foto geral do produto para publicar.';

const NO_VARIANT_REFERENCES: ProductVariantReferences = {
  variantIdByClientKey: new Map(),
  validVariantIds: new Set()
};

interface NormalizedAttributeValueRecord {
  attributeId: number;
  textValue: string | null;
  textValues: string[];
  numericValue: number | null;
  booleanValue: boolean | null;
}

interface NormalizedVariantRecord {
  id?: number;
  clientKey?: string;
  name: string | null;
  priceCents: number;
  compareAtPriceCents: number | null;
  stock: number | null;
  isActive: boolean;
  attributeId: number;
  optionValue: string;
}

interface NormalizedProductSaveContext {
  name: string;
  slug: string;
  status: ProductStatus;
  shortDescription: string;
  longDescriptionHtml: string;
  seoTitle: string | null;
  seoDescription: string | null;
  priceCents: number;
  compareAtPriceCents: number | null;
  stock: number | null;
  hasVariants: boolean;
  categories: ProductCategoryAssignmentDto[];
  tagIds: number[];
  attributeValues: NormalizedAttributeValueRecord[];
  variants: NormalizedVariantRecord[];
}

function buildCopyName( sourceName: string ): string {
  const trimmed = sourceName.trim() || 'Produto sem nome';
  if ( trimmed.endsWith( '(Cópia)' ) ) {
    return trimmed.slice( 0, PRODUCT_NAME_MAX_LENGTH );
  }

  const suffix = ' (Cópia)';
  const maxBaseLength = PRODUCT_NAME_MAX_LENGTH - suffix.length;
  return `${ trimmed.slice( 0, maxBaseLength ).trimEnd() }${ suffix }`;
}

function buildUniqueSlug( baseSlug: string, usedSlugs: ReadonlySet<string> ): string {
  const candidateBase = `${ baseSlug }-copia`;
  if ( !usedSlugs.has( candidateBase ) ) {
    return candidateBase;
  }

  let counter = 2;
  let candidate = `${ candidateBase }-${ counter }`;
  while ( usedSlugs.has( candidate ) ) {
    counter += 1;
    candidate = `${ candidateBase }-${ counter }`;
  }

  return candidate;
}

function mapProductSaveError( error: unknown ): unknown {
  if ( !isUniqueViolation( error ) ) {
    return error;
  }

  const isImageConflict = getUniqueViolationConstraint( error )?.startsWith( PRODUCT_IMAGE_CONSTRAINT_PREFIX ) ?? false;
  return new ConflictException( isImageConflict
    ? 'One or more image files are already used by another image'
    : 'A product with this slug already exists' );
}

function extractTrailingVariantSeq( sku: string ): number {
  const match = sku.trim().match( /-(\d{1,6})$/ );
  return match ? Number( match[ 1 ] ) : 0;
}

@Injectable()
export class ProductsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly productImages: ProductImagesService
  ) { }

  async findAll( query: ProductListQueryInput ): Promise<ProductListResponseDto> {
    const [ records, selectedSubParentIds ] = await Promise.all( [
      this.loadProductListRecords( this.prisma.db.orm, undefined, false ),
      this.resolveSubCategoryParentIds( this.prisma.db.orm, query.subCategoryIds )
    ] );

    const kpi = computeKpiStats( records );

    const nonStatusFiltered = filterProductRecords( records, query, selectedSubParentIds, false );

    const statusCounts: ProductListStatusCountsDto = {
      all: nonStatusFiltered.length,
      active: 0,
      draft: 0,
      archived: 0
    };

    for ( const record of nonStatusFiltered ) {
      statusCounts[ record.status ] += 1;
    }

    const fullyFiltered = query.status
      ? nonStatusFiltered.filter( ( record ) => record.status === query.status )
      : nonStatusFiltered;

    const sorted = sortProductRecords( fullyFiltered, query.sortBy, query.sortDirection );
    const total = sorted.length;
    const totalPages = Math.max( 1, Math.ceil( total / query.pageSize ) );
    const page = Math.min( query.page, totalPages );
    const startIndex = ( page - 1 ) * query.pageSize;
    const pageRecords = sorted.slice( startIndex, startIndex + query.pageSize );
    const hydratedPage = await this.hydrateProductPreviews( this.prisma.db.orm, pageRecords );
    const items = hydratedPage.map( ( record ) => toProductListItemDto( record, this.productImages.resolveVariants ) );

    return {
      items,
      total,
      page,
      pageSize: query.pageSize,
      statusCounts,
      kpi
    };
  }

  async checkAvailability( query: CheckAvailabilityQueryInput ): Promise<ProductAvailabilityResponseDto> {
    const needsSlugCheck = query.slug !== undefined && query.slug.length > 0;
    if ( !needsSlugCheck ) {
      return {};
    }

    const excludeId = query.excludeProductId;
    const normalizedSlug = query.slug!.trim().toLowerCase();

    const existing = await this.prisma.db.orm.public.Product
      .where( ( p ) => and(
        p.slug.eq( normalizedSlug ),
        ...( excludeId !== undefined ? [ p.id.neq( excludeId ) ] : [] )
      ) )
      .select( 'slug' )
      .first();

    return {
      slugAvailable: existing === null
    };
  }

  async findOne( id: number ): Promise<ProductDetailDto> {
    return this.loadProductDetailOrThrow( this.prisma.db.orm, id );
  }

  async createProduct( input: CreateProductRequest, actorUserId: number ): Promise<ProductDetailDto> {
    const imageChanges = input.images === undefined ? null : await this.productImages.prepareChanges( null, input.images );

    try {
      return await this.commitWithImageCleanup( imageChanges, () => this.prisma.db.transaction( async ( tx ) => {
        const ctx = await this.validateAndNormalizeSaveContext( tx.orm, input );

        const created = await tx.orm.public.Product.create( {
          name: ctx.name,
          slug: ctx.slug,
          status: ctx.status,
          sku: null,
          shortDescription: ctx.shortDescription,
          longDescriptionHtml: ctx.longDescriptionHtml,
          seoTitle: ctx.seoTitle,
          seoDescription: ctx.seoDescription,
          priceCents: ctx.priceCents,
          compareAtPriceCents: ctx.compareAtPriceCents,
          stock: ctx.stock,
          hasVariants: ctx.hasVariants,
          lastVariantSeq: 0,
          updatedById: actorUserId
        } );

        if ( !ctx.hasVariants ) {
          await tx.orm.public.Product
            .where( { id: created.id } )
            .update( { sku: formatSimpleProductSku( created.id ) } );
        }

        const variantReferences = await this.syncProductRelations( tx.orm, created.id, ctx, 0, imageChanges !== null );

        if ( imageChanges ) {
          await this.productImages.syncProductImages( tx.orm, created.id, imageChanges, variantReferences );
        }
        await this.assertPhotosToPublish( tx.orm, [ created.id ], ctx.status );

        return this.loadProductDetailOrThrow( tx.orm, created.id );
      } ) );
    } catch ( error ) {
      throw mapProductSaveError( error );
    }
  }

  async updateProduct( id: number, input: UpdateProductRequest, actorUserId: number ): Promise<ProductDetailDto> {
    const imageChanges = input.images === undefined ? null : await this.productImages.prepareChanges( id, input.images );

    // Files of removed variations, only known inside the transaction when the request does not list images.
    let removedVariationImageKeys: string[] = [];

    try {
      const detail = await this.commitWithImageCleanup( imageChanges, () => this.prisma.db.transaction( async ( tx ) => {
        const existing = await tx.orm.public.Product
          .where( { id } )
          .forUpdate()
          .first();

        if ( !existing ) {
          throw new NotFoundException( 'Product not found' );
        }

        const ctx = await this.validateAndNormalizeSaveContext( tx.orm, input, id );
        const nextSimpleSku = ctx.hasVariants ? null : ( existing.sku ?? formatSimpleProductSku( id ) );

        await tx.orm.public.Product.where( { id } ).update( {
          name: ctx.name,
          slug: ctx.slug,
          status: ctx.status,
          sku: nextSimpleSku,
          shortDescription: ctx.shortDescription,
          longDescriptionHtml: ctx.longDescriptionHtml,
          seoTitle: ctx.seoTitle,
          seoDescription: ctx.seoDescription,
          priceCents: ctx.priceCents,
          compareAtPriceCents: ctx.compareAtPriceCents,
          stock: ctx.stock,
          hasVariants: ctx.hasVariants,
          updatedAt: new Date(),
          updatedById: actorUserId
        } );

        const variantReferences = await this.syncProductRelations( tx.orm, id, ctx, existing.lastVariantSeq, imageChanges !== null );
        removedVariationImageKeys = variantReferences.removedImageKeys;

        if ( imageChanges ) {
          await this.productImages.syncProductImages( tx.orm, id, imageChanges, variantReferences );
        }
        await this.assertPhotosToPublish( tx.orm, [ id ], ctx.status );

        return this.loadProductDetailOrThrow( tx.orm, id );
      } ) );

      await this.productImages.deleteAssets( removedVariationImageKeys );
      return detail;
    } catch ( error ) {
      throw mapProductSaveError( error );
    }
  }

  async quickUpdateProduct( id: number, input: QuickUpdateProductRequest, actorUserId: number ): Promise<ProductListItemDto> {
    return this.prisma.db.transaction( async ( tx ) => {
      const existing = await tx.orm.public.Product
        .where( { id } )
        .forUpdate()
        .first();

      if ( !existing ) {
        throw new NotFoundException( 'Product not found' );
      }

      await this.validateCategoryTarget( tx.orm, input.categoryId, input.subCategoryId );
      await this.assertPhotosToPublish( tx.orm, [ id ], input.status );

      if ( !existing.hasVariants ) {
        if ( input.priceCents === undefined ) {
          throw new BadRequestException( 'Price is required for simple products' );
        }

        const nextCompareAt = input.compareAtPriceCents !== undefined && input.compareAtPriceCents !== null && input.compareAtPriceCents > input.priceCents
          ? input.compareAtPriceCents
          : null;

        await tx.orm.public.Product.where( { id } ).update( {
          name: input.name,
          priceCents: input.priceCents,
          compareAtPriceCents: nextCompareAt,
          stock: input.stock === undefined ? existing.stock : input.stock,
          status: input.status,
          updatedAt: new Date(),
          updatedById: actorUserId
        } );
      } else {
        await tx.orm.public.Product.where( { id } ).update( {
          name: input.name,
          status: input.status,
          updatedAt: new Date(),
          updatedById: actorUserId
        } );
      }

      await this.reassignPrimaryCategory( tx.orm, id, input.categoryId, input.subCategoryId );

      return this.getProductListItemOrThrow( tx.orm, id );
    } );
  }

  async updateStatus( id: number, status: ProductStatus, actorUserId: number ): Promise<ProductListItemDto> {
    return this.prisma.db.transaction( async ( tx ) => {
      const existing = await tx.orm.public.Product
        .where( { id } )
        .select( 'id' )
        .forUpdate()
        .first();

      if ( !existing ) {
        throw new NotFoundException( 'Product not found' );
      }

      await this.assertPhotosToPublish( tx.orm, [ id ], status );
      await tx.orm.public.Product
        .where( { id } )
        .update( { status, updatedAt: new Date(), updatedById: actorUserId } );

      return this.getProductListItemOrThrow( tx.orm, id );
    } );
  }

  async duplicateProduct( id: number, actorUserId: number ): Promise<ProductListItemDto> {
    const duplicatedImages = await this.productImages.cloneAssetsForDuplicate( id );

    return this.commitWithImageCleanup( { createdKeys: duplicatedImages.createdKeys, obsoleteKeys: [] }, () => this.prisma.db.transaction( async ( tx ) => {
      const source = await tx.orm.public.Product
        .where( { id } )
        .include( 'variants', ( v ) => v.orderBy( ( item ) => item.id.asc() ) )
        .include( 'categories' )
        .include( 'subCategories' )
        .include( 'tags' )
        .include( 'attributeValues' )
        .first();

      if ( !source ) {
        throw new NotFoundException( 'Product not found' );
      }

      const existingProducts = await tx.orm.public.Product.select( 'slug' ).all();

      const usedSlugs = new Set<string>();
      for ( const row of existingProducts ) {
        usedSlugs.add( row.slug.toLowerCase() );
      }

      const nextSlug = buildUniqueSlug( source.slug, usedSlugs );

      const createdProduct = await tx.orm.public.Product.create( {
        name: buildCopyName( source.name ),
        slug: nextSlug,
        status: 'draft',
        sku: null,
        shortDescription: source.shortDescription,
        longDescriptionHtml: source.longDescriptionHtml,
        seoTitle: source.seoTitle,
        seoDescription: source.seoDescription,
        priceCents: source.priceCents,
        compareAtPriceCents: source.compareAtPriceCents,
        stock: source.stock,
        hasVariants: source.hasVariants,
        lastVariantSeq: source.hasVariants ? source.variants.length : 0,
        updatedById: actorUserId
      } );

      if ( !source.hasVariants ) {
        await tx.orm.public.Product
          .where( { id: createdProduct.id } )
          .update( { sku: formatSimpleProductSku( createdProduct.id ) } );
      }

      const variantIdMap = new Map<number, number>();
      const sourceVariantIds = source.variants.map( ( v ) => v.id );
      const sourceVariantAttrs = sourceVariantIds.length > 0
        ? await tx.orm.public.ProductVariantAttributeValue
          .where( ( pv ) => pv.variantId.in( sourceVariantIds ) )
          .all()
        : [];

      for ( const [ index, variant ] of source.variants.entries() ) {
        const createdVariant = await tx.orm.public.ProductVariant.create( {
          productId: createdProduct.id,
          sku: formatVariantProductSku( createdProduct.id, index + 1 ),
          name: variant.name,
          priceCents: variant.priceCents,
          compareAtPriceCents: variant.compareAtPriceCents,
          stock: variant.stock,
          isActive: variant.isActive
        } );
        variantIdMap.set( variant.id, createdVariant.id );
      }

      for ( const attr of sourceVariantAttrs ) {
        const mappedVariantId = variantIdMap.get( attr.variantId );
        if ( mappedVariantId === undefined ) {
          continue;
        }
        await tx.orm.public.ProductVariantAttributeValue.create( {
          variantId: mappedVariantId,
          attributeId: attr.attributeId,
          textValue: attr.textValue,
          numericValue: attr.numericValue,
          booleanValue: attr.booleanValue
        } );
      }

      await this.productImages.insertDuplicatedImages( tx.orm, createdProduct.id, duplicatedImages, variantIdMap );

      for ( const cat of source.categories ) {
        await tx.orm.public.ProductCategory.create( {
          productId: createdProduct.id,
          categoryId: cat.categoryId,
          isPrimary: cat.isPrimary
        } );
      }

      for ( const sub of source.subCategories ) {
        await tx.orm.public.ProductSubCategory.create( {
          productId: createdProduct.id,
          subCategoryId: sub.subCategoryId,
          isPrimary: sub.isPrimary
        } );
      }

      for ( const tag of source.tags ) {
        await tx.orm.public.ProductTag.create( {
          productId: createdProduct.id,
          tagId: tag.tagId
        } );
      }

      for ( const attr of source.attributeValues ) {
        await tx.orm.public.ProductAttributeValue.create( {
          productId: createdProduct.id,
          attributeId: attr.attributeId,
          textValue: attr.textValue,
          textValues: [ ...attr.textValues ],
          numericValue: attr.numericValue,
          booleanValue: attr.booleanValue
        } );
      }

      return this.getProductListItemOrThrow( tx.orm, createdProduct.id );
    } ) );
  }

  async deleteProduct( id: number ): Promise<void> {
    const existing = await this.prisma.db.orm.public.Product
      .where( { id } )
      .select( 'id' )
      .first();

    if ( !existing ) {
      throw new NotFoundException( 'Product not found' );
    }

    const assetKeys = await this.prisma.db.transaction( async ( tx ) => {
      const keys = await this.productImages.collectAssetKeys( tx.orm, [ id ] );
      await tx.orm.public.Product.where( { id } ).delete();
      return keys;
    } );

    await this.productImages.deleteAssets( assetKeys );
  }

  getOriginalImageStream( imageId: number ): Promise<StreamableFile> {
    return this.productImages.getOriginalStream( imageId );
  }

  async bulkUpdateStatus( input: BulkUpdateProductStatusRequest, actorUserId: number ): Promise<BulkProductsMutationResultDto> {
    return this.prisma.db.transaction( async ( tx ) => {
      const targetIds = await this.resolveTargetProductIds( tx.orm, input.selection );
      if ( targetIds.length === 0 ) {
        return { affectedCount: 0 };
      }

      const lockedProducts = await tx.orm.public.Product
        .where( ( p ) => p.id.in( targetIds ) )
        .orderBy( ( p ) => p.id.asc() )
        .select( 'id' )
        .forUpdate()
        .all();
      const lockedIds = lockedProducts.map( ( row ) => row.id );
      if ( lockedIds.length === 0 ) {
        return { affectedCount: 0 };
      }

      await this.assertPhotosToPublish( tx.orm, lockedIds, input.status );
      await tx.orm.public.Product
        .where( ( p ) => p.id.in( lockedIds ) )
        .updateAll( { status: input.status, updatedAt: new Date(), updatedById: actorUserId } );

      return { affectedCount: lockedIds.length };
    } );
  }

  async bulkUpdatePrice( input: BulkUpdateProductPriceRequest, actorUserId: number ): Promise<BulkProductsMutationResultDto> {
    return this.applyBulkPricingTransform( input.selection, actorUserId, ( priceCents, compareAtPriceCents ) => {
      const nextPriceCents = calculateNextPriceCents( priceCents, input.mode, input.value );
      const nextCompareAt = compareAtPriceCents !== null && compareAtPriceCents > nextPriceCents
        ? compareAtPriceCents
        : null;
      return { priceCents: nextPriceCents, compareAtPriceCents: nextCompareAt };
    } );
  }

  async bulkUpdatePromotion( input: BulkUpdateProductPromotionRequest, actorUserId: number ): Promise<BulkProductsMutationResultDto> {
    return this.applyBulkPricingTransform( input.selection, actorUserId, ( priceCents, compareAtPriceCents ) => (
      calculateNextPromotionPricing( priceCents, compareAtPriceCents, input.mode, input.discountPercent )
    ) );
  }

  async bulkUpdateStock( input: BulkUpdateProductStockRequest, actorUserId: number ): Promise<BulkProductsMutationResultDto> {
    return this.prisma.db.transaction( async ( tx ) => {
      const targetIds = await this.resolveTargetProductIds( tx.orm, input.selection );
      if ( targetIds.length === 0 ) {
        return { affectedCount: 0 };
      }

      const products = await tx.orm.public.Product
        .where( ( p ) => p.id.in( targetIds ) )
        .select( 'id', 'hasVariants', 'stock' )
        .include( 'variants', ( v ) => v.select( 'id', 'stock', 'isActive' ) )
        .all();

      const now = new Date();
      for ( const product of products ) {
        if ( !product.hasVariants || product.variants.length === 0 ) {
          const nextStock = calculateNextStock( product.stock, input.mode, input.value );
          await tx.orm.public.Product
            .where( { id: product.id } )
            .update( { stock: nextStock, updatedAt: now, updatedById: actorUserId } );
          continue;
        }

        const updatedVariants: { stock: number | null; isActive: boolean }[] = [];
        for ( const variant of product.variants ) {
          const nextStock = calculateNextStock( variant.stock, input.mode, input.value );
          await tx.orm.public.ProductVariant
            .where( { id: variant.id } )
            .update( { stock: nextStock } );

          updatedVariants.push( { stock: nextStock, isActive: variant.isActive } );
        }

        const effectiveStock = computeEffectiveProductStock(
          true,
          updatedVariants,
          input.mode === 'untracked' ? null : 0
        );
        await tx.orm.public.Product
          .where( { id: product.id } )
          .update( { stock: effectiveStock, updatedAt: now, updatedById: actorUserId } );
      }

      return { affectedCount: products.length };
    } );
  }

  private async applyBulkPricingTransform(
    selection: ProductBulkSelection,
    actorUserId: number,
    transform: (
      priceCents: number,
      compareAtPriceCents: number | null
    ) => { priceCents: number; compareAtPriceCents: number | null }
  ): Promise<BulkProductsMutationResultDto> {
    return this.prisma.db.transaction( async ( tx ) => {
      const targetIds = await this.resolveTargetProductIds( tx.orm, selection );
      if ( targetIds.length === 0 ) {
        return { affectedCount: 0 };
      }

      const products = await tx.orm.public.Product
        .where( ( p ) => p.id.in( targetIds ) )
        .select( 'id', 'hasVariants', 'priceCents', 'compareAtPriceCents' )
        .include( 'variants', ( v ) => v.select( 'id', 'priceCents', 'compareAtPriceCents', 'isActive' ) )
        .all();

      const assertValidPricing = ( next: { priceCents: number; compareAtPriceCents: number | null } ) => {
        if (
          !Number.isSafeInteger( next.priceCents )
          || next.priceCents < 1
          || next.priceCents > PRODUCT_MAX_PRICE_CENTS
          || ( next.compareAtPriceCents !== null && (
            !Number.isSafeInteger( next.compareAtPriceCents )
            || next.compareAtPriceCents < 1
            || next.compareAtPriceCents > PRODUCT_MAX_PRICE_CENTS
          ) )
        ) {
          throw new BadRequestException( 'Adjusted price exceeds supported range' );
        }
      };

      const now = new Date();
      for ( const product of products ) {
        if ( !product.hasVariants || product.variants.length === 0 ) {
          const next = transform( product.priceCents, product.compareAtPriceCents );
          assertValidPricing( next );
          await tx.orm.public.Product
            .where( { id: product.id } )
            .update( {
              priceCents: next.priceCents,
              compareAtPriceCents: next.compareAtPriceCents,
              updatedAt: now,
              updatedById: actorUserId
            } );
          continue;
        }

        const updatedVariants: { priceCents: number; compareAtPriceCents: number | null; isActive: boolean }[] = [];
        for ( const variant of product.variants ) {
          const next = transform( variant.priceCents, variant.compareAtPriceCents );
          assertValidPricing( next );
          await tx.orm.public.ProductVariant
            .where( { id: variant.id } )
            .update( {
              priceCents: next.priceCents,
              compareAtPriceCents: next.compareAtPriceCents
            } );

          updatedVariants.push( {
            priceCents: next.priceCents,
            compareAtPriceCents: next.compareAtPriceCents,
            isActive: variant.isActive
          } );
        }

        const lowest = resolveLowestVariantPricing( updatedVariants, product.priceCents );
        await tx.orm.public.Product
          .where( { id: product.id } )
          .update( {
            priceCents: lowest.priceCents,
            compareAtPriceCents: lowest.compareAtPriceCents,
            updatedAt: now,
            updatedById: actorUserId
          } );
      }

      return { affectedCount: products.length };
    } );
  }

  async bulkUpdateCategory( input: BulkUpdateProductCategoryRequest, actorUserId: number ): Promise<BulkProductsMutationResultDto> {
    return this.prisma.db.transaction( async ( tx ) => {
      await this.validateCategoryTarget( tx.orm, input.categoryId, input.subCategoryId );

      const targetIds = await this.resolveTargetProductIds( tx.orm, input.selection );
      if ( targetIds.length === 0 ) {
        return { affectedCount: 0 };
      }

      await tx.orm.public.Product
        .where( ( p ) => p.id.in( targetIds ) )
        .updateAll( { updatedAt: new Date(), updatedById: actorUserId } );

      const sortedIds = [ ...targetIds ].sort( ( a, b ) => a - b );
      for ( const productId of sortedIds ) {
        await this.reassignPrimaryCategory( tx.orm, productId, input.categoryId, input.subCategoryId );
      }

      return { affectedCount: targetIds.length };
    } );
  }

  async bulkDelete( input: BulkDeleteProductsRequest ): Promise<BulkProductsMutationResultDto> {
    const { affectedCount, assetKeys } = await this.prisma.db.transaction( async ( tx ) => {
      const targetIds = await this.resolveTargetProductIds( tx.orm, input.selection );
      if ( targetIds.length === 0 ) {
        return { affectedCount: 0, assetKeys: [] };
      }

      const keys = await this.productImages.collectAssetKeys( tx.orm, targetIds );

      await tx.orm.public.Product
        .where( ( p ) => p.id.in( targetIds ) )
        .deleteAll();

      return { affectedCount: targetIds.length, assetKeys: keys };
    } );

    await this.productImages.deleteAssets( assetKeys );

    return { affectedCount };
  }

  // Every path that can publish goes through here: editor, quick edit, status change and bulk action.
  private async assertPhotosToPublish( orm: PrismaOrm, productIds: number[], status: ProductStatus ): Promise<void> {
    if ( status !== 'active' ) {
      return;
    }

    const images = await orm.public.ProductImage
      .where( ( img ) => img.productId.in( productIds ) )
      .select( 'productId', 'variantId' )
      .all();
    const productIdsWithSharedPhotos = new Set(
      images
        .filter( ( image ) => image.variantId === null )
        .map( ( image ) => image.productId )
    );
    const missingCount = productIds.filter( ( productId ) => !productIdsWithSharedPhotos.has( productId ) ).length;
    if ( missingCount === 0 ) {
      return;
    }

    throw new BadRequestException( productIds.length === 1
      ? PHOTO_REQUIRED_MESSAGE
      : `Há ${ missingCount } produto(s) sem foto geral na seleção. Adicione ao menos uma foto geral a cada um para publicar.` );
  }

  private async commitWithImageCleanup<T>(
    keys: { createdKeys: readonly string[]; obsoleteKeys: readonly string[] } | null,
    commit: () => Promise<T>
  ): Promise<T> {
    let result: T;

    try {
      result = await commit();
    } catch ( error ) {
      await this.productImages.deleteAssets( keys?.createdKeys ?? [] );
      throw error;
    }

    await this.productImages.deleteAssets( keys?.obsoleteKeys ?? [] );
    return result;
  }

  private async resolveTargetProductIds( orm: PrismaOrm, selection: ProductBulkSelection ): Promise<number[]> {
    if ( selection.mode === 'ids' ) {
      const uniqueIds = Array.from( new Set( selection.ids ) );
      if ( uniqueIds.length === 0 ) {
        return [];
      }

      const existing = await orm.public.Product
        .where( ( p ) => p.id.in( uniqueIds ) )
        .select( 'id' )
        .all();

      return existing.map( ( row ) => row.id );
    }

    const excludedSet = new Set( selection.excludedIds ?? [] );
    const [ records, selectedSubParentIds ] = await Promise.all( [
      this.loadProductListRecords( orm, undefined, false ),
      this.resolveSubCategoryParentIds( orm, selection.filters.subCategoryIds )
    ] );

    return filterProductRecords( records, selection.filters, selectedSubParentIds, true )
      .filter( ( record ) => !excludedSet.has( record.id ) )
      .map( ( record ) => record.id );
  }

  private async validateCategoryTarget(
    orm: PrismaOrm,
    categoryId: number,
    subCategoryId: number | null
  ): Promise<void> {
    const category = await orm.public.Category.first( { id: categoryId } );
    if ( !category ) {
      throw new NotFoundException( 'Category not found' );
    }

    if ( subCategoryId !== null ) {
      const subCategory = await orm.public.SubCategory.first( { id: subCategoryId } );
      if ( !subCategory || subCategory.categoryId !== categoryId ) {
        throw new BadRequestException( 'Subcategory does not belong to the selected category' );
      }
    }
  }

  private async reassignPrimaryCategory(
    orm: PrismaOrm,
    productId: number,
    categoryId: number,
    subCategoryId: number | null
  ): Promise<void> {
    const [ existingCategories, existingSubs ] = await Promise.all( [
      orm.public.ProductCategory
        .where( { productId } )
        .all(),
      orm.public.ProductSubCategory
        .where( { productId } )
        .include( 'subCategory', ( s ) => s.select( 'categoryId' ) )
        .all()
    ] );

    const oldPrimary = existingCategories.find( ( cat ) => cat.isPrimary );
    const oldPrimarySub = existingSubs.find( ( sub ) => sub.isPrimary );

    if (
      oldPrimary?.categoryId === categoryId
      && ( oldPrimarySub?.subCategoryId ?? null ) === subCategoryId
    ) {
      return;
    }

    if ( oldPrimary && oldPrimary.categoryId !== categoryId ) {
      await orm.public.ProductCategory
        .where( { productId, categoryId: oldPrimary.categoryId } )
        .delete();

      const oldPrimarySubIds = existingSubs
        .filter( ( sub ) => sub.subCategory?.categoryId === oldPrimary.categoryId )
        .map( ( sub ) => sub.subCategoryId );

      if ( oldPrimarySubIds.length > 0 ) {
        await orm.public.ProductSubCategory
          .where( ( ps ) => and( ps.productId.eq( productId ), ps.subCategoryId.in( oldPrimarySubIds ) ) )
          .deleteAll();
      }
    }

    await orm.public.ProductCategory
      .where( { productId } )
      .updateAll( { isPrimary: false } );
    await orm.public.ProductSubCategory
      .where( { productId } )
      .updateAll( { isPrimary: false } );

    const hasTargetCategory = existingCategories.some( ( cat ) => cat.categoryId === categoryId );
    if ( hasTargetCategory ) {
      await orm.public.ProductCategory
        .where( { productId, categoryId } )
        .update( { isPrimary: true } );
    } else {
      await orm.public.ProductCategory.create( {
        productId,
        categoryId,
        isPrimary: true
      } );
    }

    if ( subCategoryId !== null ) {
      const hasTargetSub = existingSubs.some( ( sub ) => sub.subCategoryId === subCategoryId );
      if ( hasTargetSub ) {
        await orm.public.ProductSubCategory
          .where( { productId, subCategoryId } )
          .update( { isPrimary: true } );
      } else {
        await orm.public.ProductSubCategory.create( {
          productId,
          subCategoryId,
          isPrimary: true
        } );
      }
    }
  }

  private async getProductListItemOrThrow( orm: PrismaOrm, id: number ): Promise<ProductListItemDto> {
    const records = await this.loadProductListRecords( orm, [ id ] );
    const record = records[ 0 ];
    if ( !record ) {
      throw new NotFoundException( 'Product not found' );
    }
    return toProductListItemDto( record, this.productImages.resolveVariants );
  }

  private async loadProductDetailOrThrow( orm: PrismaOrm, id: number ): Promise<ProductDetailDto> {
    const product = await orm.public.Product
      .where( { id } )
      .include( 'variants', ( v ) => (
        v.select( 'id', 'productId', 'sku', 'name', 'priceCents', 'compareAtPriceCents', 'stock', 'isActive' )
          .orderBy( ( item ) => item.id.asc() )
      ) )
      .include( 'images', ( img ) => (
        img.select( 'id', 'storagePrefix', 'fileSlug', 'isFileSlugManual', 'alt', 'isAltManual', 'widths', 'position', 'variantId' )
          .orderBy( [ ( item ) => item.position.asc(), ( item ) => item.id.asc() ] )
      ) )
      .include( 'categories', ( pc ) => pc.select( 'categoryId', 'isPrimary' ) )
      .include( 'subCategories', ( ps ) => (
        ps.select( 'subCategoryId', 'isPrimary' )
          .include( 'subCategory', ( s ) => s.select( 'categoryId' ) )
      ) )
      .include( 'tags', ( pt ) => pt.select( 'tagId' ) )
      .include( 'attributeValues', ( pa ) => (
        pa.select( 'attributeId', 'textValue', 'textValues', 'numericValue', 'booleanValue' )
          .orderBy( ( item ) => item.attributeId.asc() )
      ) )
      .first();

    if ( !product ) {
      throw new NotFoundException( 'Product not found' );
    }

    const variantIds = product.variants.map( ( v ) => v.id );
    const variantAttrMap = new Map<number, LoadedVariantAttributeRow[]>();

    if ( variantIds.length > 0 ) {
      const variantAttrs = await orm.public.ProductVariantAttributeValue
        .where( ( pv ) => pv.variantId.in( variantIds ) )
        .select( 'variantId', 'textValue', 'numericValue', 'booleanValue' )
        .include( 'attribute', ( a ) => a.select( 'id', 'name', 'unit' ) )
        .orderBy( ( pv ) => pv.attributeId.asc() )
        .all();

      for ( const row of variantAttrs ) {
        const list = variantAttrMap.get( row.variantId ) ?? [];
        list.push( row );
        variantAttrMap.set( row.variantId, list );
      }
    }

    return toProductDetailDto( {
      ...product,
      variants: product.variants.map( ( variant ) => ( {
        ...variant,
        attributeValues: variantAttrMap.get( variant.id ) ?? []
      } ) )
    }, this.productImages.resolveVariants );
  }

  private async validateAndNormalizeSaveContext(
    orm: PrismaOrm,
    input: SaveProductRequest,
    excludeProductId?: number
  ): Promise<NormalizedProductSaveContext> {
    await this.validateTaxonomyLinks( orm, input );
    const { attributeValues, variants } = await this.validateAndNormalizeAttributes( orm, input );
    const slug = await this.resolveUniqueSlug( orm, input, excludeProductId );

    let resolvedPriceCents = input.priceCents;
    let resolvedCompareAtPriceCents: number | null = input.priceCents > 0 && input.compareAtPriceCents !== null && input.compareAtPriceCents > input.priceCents
      ? input.compareAtPriceCents
      : null;
    let resolvedStock: number | null = input.stock;

    if ( input.hasVariants ) {
      const lowest = resolveLowestVariantPricing( variants, 0 );
      resolvedPriceCents = lowest.priceCents;
      resolvedCompareAtPriceCents = lowest.compareAtPriceCents;
      resolvedStock = computeEffectiveProductStock( true, variants, null );
    }

    return {
      name: input.name,
      slug,
      status: input.status,
      shortDescription: input.shortDescription,
      longDescriptionHtml: input.longDescriptionHtml,
      seoTitle: input.seoTitle,
      seoDescription: input.seoDescription,
      priceCents: resolvedPriceCents,
      compareAtPriceCents: resolvedCompareAtPriceCents,
      stock: resolvedStock,
      hasVariants: input.hasVariants,
      categories: input.categories,
      tagIds: input.tagIds,
      attributeValues,
      variants
    };
  }

  private async validateTaxonomyLinks(
    orm: PrismaOrm,
    input: SaveProductRequest
  ): Promise<void> {
    const categoryIds = input.categories.map( ( cat ) => cat.categoryId );
    const categoryRows = categoryIds.length > 0
      ? await orm.public.Category.where( ( c ) => c.id.in( categoryIds ) ).select( 'id' ).all()
      : [];

    if ( categoryRows.length !== categoryIds.length ) {
      throw new BadRequestException( 'One or more selected categories do not exist' );
    }

    const allSubIds = input.categories.flatMap( ( cat ) => cat.subCategoryIds );
    const subCategoryRows = allSubIds.length > 0
      ? await orm.public.SubCategory.where( ( s ) => s.id.in( allSubIds ) ).select( 'id', 'categoryId' ).all()
      : [];

    const subParentById = new Map( subCategoryRows.map( ( row ) => [ row.id, row.categoryId ] ) );
    for ( const cat of input.categories ) {
      for ( const subId of cat.subCategoryIds ) {
        if ( subParentById.get( subId ) !== cat.categoryId ) {
          throw new BadRequestException( 'One or more subcategories do not belong to their parent category' );
        }
      }
    }

    if ( input.tagIds.length > 0 ) {
      const tagRows = await orm.public.Tag.where( ( t ) => t.id.in( input.tagIds ) ).select( 'id' ).all();
      if ( tagRows.length !== input.tagIds.length ) {
        throw new BadRequestException( 'One or more selected tags do not exist' );
      }
    }
  }

  private async validateAndNormalizeAttributes(
    orm: PrismaOrm,
    input: SaveProductRequest
  ): Promise<{ attributeValues: NormalizedAttributeValueRecord[]; variants: NormalizedVariantRecord[] }> {
    const variantAttrId = input.hasVariants && input.variants.length > 0 ? input.variants[ 0 ]!.attributeId : null;
    if ( variantAttrId !== null && input.attributeValues.some( ( attr ) => attr.attributeId === variantAttrId ) ) {
      throw new BadRequestException( 'The variation attribute cannot also be assigned as a filter attribute' );
    }

    const referencedAttrIds = Array.from( new Set( [
      ...input.attributeValues.map( ( attr ) => attr.attributeId ),
      ...( variantAttrId !== null ? [ variantAttrId ] : [] )
    ] ) );

    const attrRows = referencedAttrIds.length > 0
      ? await orm.public.Attribute.where( ( a ) => a.id.in( referencedAttrIds ) ).all()
      : [];

    if ( attrRows.length !== referencedAttrIds.length ) {
      throw new BadRequestException( 'One or more selected attributes do not exist' );
    }

    const attrById = new Map( attrRows.map( ( row ) => [ row.id, row ] ) );

    const attributeValues: NormalizedAttributeValueRecord[] = [];
    for ( const attrInput of input.attributeValues ) {
      const attr = attrById.get( attrInput.attributeId )!;

      switch ( attr.type ) {
        case 'options': {
          const canonicalByKey = new Map( attr.values.map( ( val ) => [ normalizeBasicSearchText( val ), val ] ) );
          const seen = new Set<string>();
          const resolvedValues: string[] = [];

          for ( const raw of attrInput.textValues ?? [] ) {
            const canonical = canonicalByKey.get( normalizeBasicSearchText( raw ) );
            if ( !canonical ) {
              throw new BadRequestException( `Invalid option "${ raw }" for attribute "${ attr.name }"` );
            }
            if ( !seen.has( canonical ) ) {
              seen.add( canonical );
              resolvedValues.push( canonical );
            }
          }

          if ( resolvedValues.length > 0 ) {
            attributeValues.push( {
              attributeId: attr.id,
              textValue: null,
              textValues: resolvedValues,
              numericValue: null,
              booleanValue: null
            } );
          }
          break;
        }
        case 'free_text': {
          const trimmed = attrInput.textValue?.trim() ?? '';
          if ( trimmed.length > 0 ) {
            attributeValues.push( {
              attributeId: attr.id,
              textValue: trimmed,
              textValues: [],
              numericValue: null,
              booleanValue: null
            } );
          }
          break;
        }
        case 'numeric': {
          if ( attrInput.numericValue !== undefined && attrInput.numericValue !== null ) {
            attributeValues.push( {
              attributeId: attr.id,
              textValue: null,
              textValues: [],
              numericValue: attrInput.numericValue,
              booleanValue: null
            } );
          }
          break;
        }
        case 'boolean': {
          if ( attrInput.booleanValue !== undefined && attrInput.booleanValue !== null ) {
            attributeValues.push( {
              attributeId: attr.id,
              textValue: null,
              textValues: [],
              numericValue: null,
              booleanValue: attrInput.booleanValue
            } );
          }
          break;
        }
      }
    }

    const variants: NormalizedVariantRecord[] = [];
    if ( input.hasVariants && variantAttrId !== null ) {
      const variantAttr = attrById.get( variantAttrId )!;
      if ( variantAttr.type !== 'options' ) {
        throw new BadRequestException( 'Variation attribute must be of type options' );
      }

      const canonicalByKey = new Map( variantAttr.values.map( ( val ) => [ normalizeBasicSearchText( val ), val ] ) );
      for ( const variant of input.variants ) {
        const canonicalOption = canonicalByKey.get( normalizeBasicSearchText( variant.optionValue ) );
        if ( !canonicalOption ) {
          throw new BadRequestException( `Invalid variation option "${ variant.optionValue }" for attribute "${ variantAttr.name }"` );
        }

        const normalizedCompareAt = variant.priceCents > 0 && variant.compareAtPriceCents !== null && variant.compareAtPriceCents > variant.priceCents
          ? variant.compareAtPriceCents
          : null;

        variants.push( {
          id: variant.id,
          clientKey: variant.clientKey,
          name: variant.name,
          priceCents: variant.priceCents,
          compareAtPriceCents: normalizedCompareAt,
          stock: variant.stock,
          isActive: variant.isActive,
          attributeId: variantAttr.id,
          optionValue: canonicalOption
        } );
      }
    }

    return { attributeValues, variants };
  }

  private async resolveUniqueSlug(
    orm: PrismaOrm,
    input: SaveProductRequest,
    excludeProductId?: number
  ): Promise<string> {
    const productRows = await orm.public.Product.select( 'id', 'slug' ).all();

    const otherUsedSlugs = new Set<string>();
    for ( const row of productRows ) {
      if ( excludeProductId !== undefined && row.id === excludeProductId ) {
        continue;
      }
      otherUsedSlugs.add( row.slug.trim().toLowerCase() );
    }

    if ( input.slug !== null ) {
      if ( otherUsedSlugs.has( input.slug.toLowerCase() ) ) {
        throw new ConflictException( { message: 'Este slug já está sendo usado por outro produto.', field: 'slug' } );
      }
      return input.slug.toLowerCase();
    }

    return buildUniqueProductSlug( input.name, otherUsedSlugs );
  }

  private async syncProductRelations(
    orm: PrismaOrm,
    productId: number,
    ctx: NormalizedProductSaveContext,
    currentLastVariantSeq: number,
    hasImageList: boolean
  ): Promise<ProductVariantReferences & { removedImageKeys: string[] }> {
    await Promise.all( [
      orm.public.ProductCategory.where( { productId } ).deleteAll(),
      orm.public.ProductSubCategory.where( { productId } ).deleteAll(),
      orm.public.ProductTag.where( { productId } ).deleteAll(),
      orm.public.ProductAttributeValue.where( { productId } ).deleteAll()
    ] );

    for ( const cat of ctx.categories ) {
      await orm.public.ProductCategory.create( {
        productId,
        categoryId: cat.categoryId,
        isPrimary: cat.isPrimary
      } );

      for ( const subId of cat.subCategoryIds ) {
        await orm.public.ProductSubCategory.create( {
          productId,
          subCategoryId: subId,
          isPrimary: cat.isPrimary && cat.primarySubCategoryId === subId
        } );
      }
    }

    for ( const tagId of ctx.tagIds ) {
      await orm.public.ProductTag.create( { productId, tagId } );
    }

    for ( const attr of ctx.attributeValues ) {
      await orm.public.ProductAttributeValue.create( {
        productId,
        attributeId: attr.attributeId,
        textValue: attr.textValue,
        textValues: attr.textValues,
        numericValue: attr.numericValue,
        booleanValue: attr.booleanValue
      } );
    }

    // Reconcile variants in place so surviving ProductImage.variantId links are preserved.
    const existingVariants = await orm.public.ProductVariant
      .where( { productId } )
      .select( 'id', 'sku' )
      .all();

    if ( !ctx.hasVariants ) {
      let removedImageKeys: string[] = [];
      if ( existingVariants.length > 0 ) {
        removedImageKeys = await this.releaseVariantImages( orm, existingVariants.map( ( row ) => row.id ), hasImageList );
        await orm.public.ProductVariant.where( { productId } ).deleteAll();
      }
      return { ...NO_VARIANT_REFERENCES, removedImageKeys };
    }

    const existingById = new Map( existingVariants.map( ( row ) => [ row.id, row ] ) );
    const incomingSurvivingIds = new Set(
      ctx.variants
        .map( ( v ) => v.id )
        .filter( ( id ): id is number => id !== undefined && existingById.has( id ) )
    );

    const removedVariantIds = existingVariants
      .map( ( row ) => row.id )
      .filter( ( id ) => !incomingSurvivingIds.has( id ) );

    let removedImageKeys: string[] = [];
    if ( removedVariantIds.length > 0 ) {
      removedImageKeys = await this.releaseVariantImages( orm, removedVariantIds, hasImageList );
      await orm.public.ProductVariant
        .where( ( pv ) => pv.id.in( removedVariantIds ) )
        .deleteAll();
    }

    // Process surviving variant updates (existing SKUs remain immutable) before creating new variants.
    const survivingUpdates = ctx.variants.filter(
      ( v ): v is NormalizedVariantRecord & { id: number } => v.id !== undefined && existingById.has( v.id )
    );
    const newVariants = ctx.variants.filter(
      ( v ) => v.id === undefined || !existingById.has( v.id )
    );

    const finalVariantAssignments: { variantId: number; attributeId: number; optionValue: string }[] = [];
    const variantIdByClientKey = new Map<string, number>();

    for ( const variant of survivingUpdates ) {
      if ( variant.clientKey !== undefined ) {
        variantIdByClientKey.set( variant.clientKey, variant.id );
      }

      await orm.public.ProductVariant.where( { id: variant.id } ).update( {
        name: variant.name,
        priceCents: variant.priceCents,
        compareAtPriceCents: variant.compareAtPriceCents,
        stock: variant.stock,
        isActive: variant.isActive
      } );
      finalVariantAssignments.push( {
        variantId: variant.id,
        attributeId: variant.attributeId,
        optionValue: variant.optionValue
      } );
    }

    let nextVariantSeq = Math.max(
      currentLastVariantSeq,
      existingVariants.length,
      ...existingVariants.map( ( row ) => extractTrailingVariantSeq( row.sku ) )
    );

    for ( const variant of newVariants ) {
      nextVariantSeq += 1;
      const createdVariant = await orm.public.ProductVariant.create( {
        productId,
        sku: formatVariantProductSku( productId, nextVariantSeq ),
        name: variant.name,
        priceCents: variant.priceCents,
        compareAtPriceCents: variant.compareAtPriceCents,
        stock: variant.stock,
        isActive: variant.isActive
      } );
      if ( variant.clientKey !== undefined ) {
        variantIdByClientKey.set( variant.clientKey, createdVariant.id );
      }
      finalVariantAssignments.push( {
        variantId: createdVariant.id,
        attributeId: variant.attributeId,
        optionValue: variant.optionValue
      } );
    }

    if ( newVariants.length > 0 && nextVariantSeq > currentLastVariantSeq ) {
      await orm.public.Product
        .where( { id: productId } )
        .update( { lastVariantSeq: nextVariantSeq } );
    }

    const allFinalVariantIds = finalVariantAssignments.map( ( item ) => item.variantId );
    if ( allFinalVariantIds.length > 0 ) {
      await orm.public.ProductVariantAttributeValue
        .where( ( pva ) => pva.variantId.in( allFinalVariantIds ) )
        .deleteAll();

      for ( const item of finalVariantAssignments ) {
        await orm.public.ProductVariantAttributeValue.create( {
          variantId: item.variantId,
          attributeId: item.attributeId,
          textValue: item.optionValue,
          numericValue: null,
          booleanValue: null
        } );
      }
    }

    return { variantIdByClientKey, validVariantIds: new Set( allFinalVariantIds ), removedImageKeys };
  }

  // A removed variation takes its photos with it. When the request lists images, syncProductImages deletes the
  // unlisted ones, so rows are only detached here; otherwise the cascade removes them with the variation.
  private async releaseVariantImages( orm: PrismaOrm, variantIds: number[], hasImageList: boolean ): Promise<string[]> {
    if ( hasImageList ) {
      await orm.public.ProductImage
        .where( ( img ) => img.variantId.in( variantIds ) )
        .updateAll( { variantId: null } );
      return [];
    }

    return this.productImages.collectVariantAssetKeys( orm, variantIds );
  }

  private async resolveSubCategoryParentIds( orm: PrismaOrm, subCategoryIds?: number[] ): Promise<Set<number>> {
    if ( !subCategoryIds || subCategoryIds.length === 0 ) {
      return new Set();
    }

    const rows = await orm.public.SubCategory
      .where( ( s ) => s.id.in( subCategoryIds ) )
      .select( 'categoryId' )
      .all();

    return new Set( rows.map( ( row ) => row.categoryId ) );
  }

  private async loadProductListRecords(
    orm: PrismaOrm,
    filterIds?: number[],
    includePreviewData = true
  ): Promise<LoadedProductListRecord[]> {
    if ( filterIds && filterIds.length === 0 ) {
      return [];
    }

    const baseQuery = filterIds
      ? orm.public.Product.where( ( p ) => p.id.in( filterIds ) )
      : orm.public.Product;

    const productRows = await baseQuery
      .select(
        'id',
        'name',
        'slug',
        'status',
        'sku',
        'priceCents',
        'compareAtPriceCents',
        'stock',
        'hasVariants',
        'createdAt',
        'updatedAt'
      )
      .include( 'variants', ( v ) => (
        v.select( 'id', 'productId', 'sku', 'name', 'priceCents', 'compareAtPriceCents', 'stock', 'isActive' )
          .orderBy( ( item ) => item.id.asc() )
      ) )
      .include( 'categories', ( pc ) => (
        pc.select( 'categoryId', 'isPrimary' )
          .include( 'category', ( c ) => c.select( 'id', 'name', 'slug' ) )
      ) )
      .include( 'subCategories', ( ps ) => (
        ps.select( 'subCategoryId', 'isPrimary' )
          .include( 'subCategory', ( s ) => s.select( 'id', 'categoryId', 'name', 'slug' ) )
      ) )
      .include( 'tags', ( pt ) => (
        pt.include( 'tag', ( t ) => t.select( 'name', 'aliases' ) )
      ) )
      .include( 'updatedBy', ( u ) => u.select( 'name' ) )
      .all();

    const baseRecords: LoadedProductListRecord[] = productRows.map( ( product ) => ( {
      ...product,
      images: [],
      variants: product.variants.map( ( variant ) => ( {
        ...variant,
        attributeValues: []
      } ) )
    } ) );

    return includePreviewData
      ? this.hydrateProductPreviews( orm, baseRecords )
      : baseRecords;
  }

  private async hydrateProductPreviews(
    orm: PrismaOrm,
    records: LoadedProductListRecord[]
  ): Promise<LoadedProductListRecord[]> {
    if ( records.length === 0 ) {
      return [];
    }

    const productIds = records.map( ( record ) => record.id );
    const variantIds = records.flatMap( ( record ) => record.variants.map( ( variant ) => variant.id ) );

    const [ images, variantAttrs ] = await Promise.all( [
      orm.public.ProductImage
        .where( ( img ) => img.productId.in( productIds ) )
        .select( 'productId', 'storagePrefix', 'widths', 'variantId' )
        .orderBy( [ ( item ) => item.position.asc(), ( item ) => item.id.asc() ] )
        .all(),
      variantIds.length > 0
        ? orm.public.ProductVariantAttributeValue
          .where( ( pv ) => pv.variantId.in( variantIds ) )
          .select( 'variantId', 'textValue', 'numericValue', 'booleanValue' )
          .include( 'attribute', ( a ) => a.select( 'id', 'name', 'unit' ) )
          .orderBy( ( pv ) => pv.attributeId.asc() )
          .all()
        : Promise.resolve( [] )
    ] );

    const imageMap = new Map<number, LoadedProductListRecord[ 'images' ]>();
    for ( const img of images ) {
      const list = imageMap.get( img.productId ) ?? [];
      list.push( { storagePrefix: img.storagePrefix, widths: img.widths, variantId: img.variantId } );
      imageMap.set( img.productId, list );
    }

    const variantAttrMap = new Map<number, LoadedVariantAttributeRow[]>();
    for ( const row of variantAttrs ) {
      const list = variantAttrMap.get( row.variantId ) ?? [];
      list.push( row );
      variantAttrMap.set( row.variantId, list );
    }

    return records.map( ( product ) => ( {
      ...product,
      images: imageMap.get( product.id ) ?? [],
      variants: product.variants.map( ( variant ) => ( {
        ...variant,
        attributeValues: variantAttrMap.get( variant.id ) ?? []
      } ) )
    } ) );
  }
}
