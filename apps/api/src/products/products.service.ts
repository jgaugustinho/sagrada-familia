import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { and } from '@prisma/orm-postgres/orm-client';
import { calculateNextPriceCents, calculateNextPromotionPricing, calculateNextStock, PRODUCT_MAX_PRICE_CENTS, PRODUCT_NAME_MAX_LENGTH, PRODUCT_SKU_MAX_LENGTH, type BulkDeleteProductsRequest, type BulkProductsMutationResultDto, type BulkUpdateProductCategoryRequest, type BulkUpdateProductPriceRequest, type BulkUpdateProductPromotionRequest, type BulkUpdateProductStatusRequest, type BulkUpdateProductStockRequest, type ProductBulkSelection, type ProductListItemDto, type ProductListResponseDto, type ProductListStatusCountsDto, type ProductStatus, type QuickUpdateProductRequest } from '@sagrada-familia/contracts';
import { isUniqueViolation } from '../prisma/pg-errors.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { computeEffectiveProductStock, computeKpiStats, filterProductRecords, resolveLowestVariantPricing, sortProductRecords, toProductListItemDto, type LoadedProductListRecord, type LoadedVariantAttributeRow } from './products.helpers.js';
import type { ProductListQueryInput } from './products.schemas.js';

type PrismaOrm = PrismaService[ 'db' ][ 'orm' ];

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

function buildUniqueCopySku( baseSku: string, usedSkus: Set<string> ): string {
  const cleanBase = baseSku.trim() || 'PRD';
  const makeCandidate = ( suffix: string ) => {
    const maxBase = Math.max( 1, PRODUCT_SKU_MAX_LENGTH - suffix.length );
    return `${ cleanBase.slice( 0, maxBase ) }${ suffix }`;
  };

  let candidate = makeCandidate( '-COPY' );
  let counter = 2;
  while ( usedSkus.has( candidate.toUpperCase() ) ) {
    candidate = makeCandidate( `-COPY-${ counter }` );
    counter += 1;
  }

  usedSkus.add( candidate.toUpperCase() );
  return candidate;
}

@Injectable()
export class ProductsService {
  constructor( private readonly prisma: PrismaService ) { }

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
    const items = hydratedPage.map( toProductListItemDto );

    return {
      items,
      total,
      page,
      pageSize: query.pageSize,
      statusCounts,
      kpi
    };
  }

  async quickUpdateProduct( id: number, input: QuickUpdateProductRequest ): Promise<ProductListItemDto> {
    try {
      return await this.prisma.db.transaction( async ( tx ) => {
        const existing = await tx.orm.public.Product
          .where( { id } )
          .forUpdate()
          .first();

        if ( !existing ) {
          throw new NotFoundException( 'Product not found' );
        }

        await this.validateCategoryTarget( tx.orm, input.categoryId, input.subCategoryId );

        if ( !existing.hasVariants ) {
          if ( !input.sku ) {
            throw new BadRequestException( 'SKU is required for simple products' );
          }

          const normalizedSku = input.sku.toUpperCase();
          const [ otherProductSkus, variantSkus ] = await Promise.all( [
            tx.orm.public.Product
              .where( ( p ) => p.id.neq( id ) )
              .select( 'sku' )
              .all(),
            tx.orm.public.ProductVariant
              .select( 'sku' )
              .all()
          ] );

          const hasSkuCollision = otherProductSkus.some( ( row ) => row.sku?.trim().toUpperCase() === normalizedSku )
            || variantSkus.some( ( row ) => row.sku.trim().toUpperCase() === normalizedSku );
          if ( hasSkuCollision ) {
            throw new ConflictException( 'A product or variation with this SKU already exists' );
          }

          if ( input.priceCents === undefined ) {
            throw new BadRequestException( 'Price is required for simple products' );
          }

          const nextCompareAt = input.compareAtPriceCents !== undefined && input.compareAtPriceCents !== null && input.compareAtPriceCents > input.priceCents
            ? input.compareAtPriceCents
            : null;

          await tx.orm.public.Product.where( { id } ).update( {
            name: input.name,
            sku: input.sku,
            priceCents: input.priceCents,
            compareAtPriceCents: nextCompareAt,
            stock: input.stock === undefined ? existing.stock : input.stock,
            status: input.status,
            updatedAt: new Date()
          } );
        } else {
          await tx.orm.public.Product.where( { id } ).update( {
            name: input.name,
            status: input.status,
            updatedAt: new Date()
          } );
        }

        await this.reassignPrimaryCategory( tx.orm, id, input.categoryId, input.subCategoryId );

        return this.getProductListItemOrThrow( tx.orm, id );
      } );
    } catch ( error ) {
      if ( isUniqueViolation( error ) ) {
        throw new ConflictException( 'A product with this SKU already exists' );
      }
      throw error;
    }
  }

  async updateStatus( id: number, status: ProductStatus ): Promise<ProductListItemDto> {
    const existing = await this.prisma.db.orm.public.Product
      .where( { id } )
      .select( 'id' )
      .first();

    if ( !existing ) {
      throw new NotFoundException( 'Product not found' );
    }

    await this.prisma.db.orm.public.Product
      .where( { id } )
      .update( { status, updatedAt: new Date() } );

    return this.getProductListItemOrThrow( this.prisma.db.orm, id );
  }

  async duplicateProduct( id: number ): Promise<ProductListItemDto> {
    return this.prisma.db.transaction( async ( tx ) => {
      const source = await tx.orm.public.Product
        .where( { id } )
        .include( 'variants', ( v ) => v.orderBy( ( item ) => item.id.asc() ) )
        .include( 'images', ( img ) => img.orderBy( [ ( item ) => item.position.asc(), ( item ) => item.id.asc() ] ) )
        .include( 'categories' )
        .include( 'subCategories' )
        .include( 'tags' )
        .include( 'attributeValues' )
        .first();

      if ( !source ) {
        throw new NotFoundException( 'Product not found' );
      }

      const [ existingProducts, variantSkuRows ] = await Promise.all( [
        tx.orm.public.Product.select( 'slug', 'sku' ).all(),
        tx.orm.public.ProductVariant.select( 'sku' ).all()
      ] );

      const usedSlugs = new Set<string>();
      const usedSkus = new Set<string>();
      for ( const row of existingProducts ) {
        usedSlugs.add( row.slug.toLowerCase() );
        if ( row.sku ) {
          usedSkus.add( row.sku.trim().toUpperCase() );
        }
      }
      for ( const row of variantSkuRows ) {
        usedSkus.add( row.sku.trim().toUpperCase() );
      }

      const nextSlug = buildUniqueSlug( source.slug, usedSlugs );
      const nextSimpleSku = source.hasVariants
        ? null
        : buildUniqueCopySku( source.sku ?? `SF-${ source.id }`, usedSkus );

      const createdProduct = await tx.orm.public.Product.create( {
        name: buildCopyName( source.name ),
        slug: nextSlug,
        status: 'draft',
        sku: nextSimpleSku,
        shortDescription: source.shortDescription,
        longDescriptionHtml: source.longDescriptionHtml,
        seoTitle: source.seoTitle,
        seoDescription: source.seoDescription,
        priceCents: source.priceCents,
        compareAtPriceCents: source.compareAtPriceCents,
        stock: source.stock,
        hasVariants: source.hasVariants
      } );

      const variantIdMap = new Map<number, number>();
      const sourceVariantIds = source.variants.map( ( v ) => v.id );
      const sourceVariantAttrs = sourceVariantIds.length > 0
        ? await tx.orm.public.ProductVariantAttributeValue
          .where( ( pv ) => pv.variantId.in( sourceVariantIds ) )
          .all()
        : [];

      for ( const variant of source.variants ) {
        const createdVariant = await tx.orm.public.ProductVariant.create( {
          productId: createdProduct.id,
          sku: buildUniqueCopySku( variant.sku, usedSkus ),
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

      for ( const image of source.images ) {
        await tx.orm.public.ProductImage.create( {
          productId: createdProduct.id,
          variantId: image.variantId !== null ? ( variantIdMap.get( image.variantId ) ?? null ) : null,
          url: image.url,
          alt: image.alt,
          backgroundRemoved: image.backgroundRemoved,
          position: image.position
        } );
      }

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
    } );
  }

  async deleteProduct( id: number ): Promise<void> {
    const existing = await this.prisma.db.orm.public.Product
      .where( { id } )
      .select( 'id' )
      .first();

    if ( !existing ) {
      throw new NotFoundException( 'Product not found' );
    }

    await this.prisma.db.orm.public.Product.where( { id } ).delete();
  }

  async bulkUpdateStatus( input: BulkUpdateProductStatusRequest ): Promise<BulkProductsMutationResultDto> {
    return this.prisma.db.transaction( async ( tx ) => {
      const targetIds = await this.resolveTargetProductIds( tx.orm, input.selection );
      if ( targetIds.length === 0 ) {
        return { affectedCount: 0 };
      }

      await tx.orm.public.Product
        .where( ( p ) => p.id.in( targetIds ) )
        .updateAll( { status: input.status, updatedAt: new Date() } );

      return { affectedCount: targetIds.length };
    } );
  }

  async bulkUpdatePrice( input: BulkUpdateProductPriceRequest ): Promise<BulkProductsMutationResultDto> {
    return this.applyBulkPricingTransform( input.selection, ( priceCents, compareAtPriceCents ) => {
      const nextPriceCents = calculateNextPriceCents( priceCents, input.mode, input.value );
      const nextCompareAt = compareAtPriceCents !== null && compareAtPriceCents > nextPriceCents
        ? compareAtPriceCents
        : null;
      return { priceCents: nextPriceCents, compareAtPriceCents: nextCompareAt };
    } );
  }

  async bulkUpdatePromotion( input: BulkUpdateProductPromotionRequest ): Promise<BulkProductsMutationResultDto> {
    return this.applyBulkPricingTransform( input.selection, ( priceCents, compareAtPriceCents ) => (
      calculateNextPromotionPricing( priceCents, compareAtPriceCents, input.mode, input.discountPercent )
    ) );
  }

  async bulkUpdateStock( input: BulkUpdateProductStockRequest ): Promise<BulkProductsMutationResultDto> {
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
            .update( { stock: nextStock, updatedAt: now } );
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
          .update( { stock: effectiveStock, updatedAt: now } );
      }

      return { affectedCount: products.length };
    } );
  }

  private async applyBulkPricingTransform(
    selection: ProductBulkSelection,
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
              updatedAt: now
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
            updatedAt: now
          } );
      }

      return { affectedCount: products.length };
    } );
  }

  async bulkUpdateCategory( input: BulkUpdateProductCategoryRequest ): Promise<BulkProductsMutationResultDto> {
    return this.prisma.db.transaction( async ( tx ) => {
      await this.validateCategoryTarget( tx.orm, input.categoryId, input.subCategoryId );

      const targetIds = await this.resolveTargetProductIds( tx.orm, input.selection );
      if ( targetIds.length === 0 ) {
        return { affectedCount: 0 };
      }

      await tx.orm.public.Product
        .where( ( p ) => p.id.in( targetIds ) )
        .updateAll( { updatedAt: new Date() } );

      const sortedIds = [ ...targetIds ].sort( ( a, b ) => a - b );
      for ( const productId of sortedIds ) {
        await this.reassignPrimaryCategory( tx.orm, productId, input.categoryId, input.subCategoryId );
      }

      return { affectedCount: targetIds.length };
    } );
  }

  async bulkDelete( input: BulkDeleteProductsRequest ): Promise<BulkProductsMutationResultDto> {
    return this.prisma.db.transaction( async ( tx ) => {
      const targetIds = await this.resolveTargetProductIds( tx.orm, input.selection );
      if ( targetIds.length === 0 ) {
        return { affectedCount: 0 };
      }

      await tx.orm.public.Product
        .where( ( p ) => p.id.in( targetIds ) )
        .deleteAll();

      return { affectedCount: targetIds.length };
    } );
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
    return toProductListItemDto( record );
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
        .select( 'productId', 'url', 'variantId' )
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

    const imageMap = new Map<number, { url: string; variantId: number | null }[]>();
    for ( const img of images ) {
      const list = imageMap.get( img.productId ) ?? [];
      list.push( { url: img.url, variantId: img.variantId } );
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
