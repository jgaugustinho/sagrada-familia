import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { and } from '@prisma/orm-postgres/orm-client';
import type { CategoryDeletionImpactDto, CategoryDeletionSelection, CategoryDto, CreateCategoryRequest, CreateSubCategoryRequest, DeleteCategoriesResultDto, DemoteCategoryRequest, PromoteSubCategoryRequest, SubCategoryDto, UpdateCategoryRequest, UpdateSubCategoryRequest } from '@sagrada-familia/contracts';
import { PrismaService } from '../prisma/prisma.service.js';

type PrismaOrm = PrismaService[ 'db' ][ 'orm' ];

interface InternalDeletionPlan {
  impact: CategoryDeletionImpactDto;
  deletedCategoryIds: number[];
  standaloneSubIds: number[];
  exclusiveProductIds: number[];
  multiCategoryProductIds: number[];
}

function isUniqueViolation( error: unknown ): boolean {
  if ( !error || typeof error !== 'object' ) {
    return false;
  }

  const candidate = error as { code?: unknown; cause?: { code?: unknown } };
  return candidate.code === '23505' || candidate.cause?.code === '23505';
}

interface SubCategoryRow {
  id: number;
  categoryId: number;
  name: string;
  slug: string;
  seoTitle: string | null;
  seoDescription: string | null;
}

interface CategoryRow {
  id: number;
  name: string;
  slug: string;
  eyebrow: string;
  description: string;
  seoTitle: string | null;
  seoDescription: string | null;
}

function toSubCategoryDto( sub: SubCategoryRow, productCount: number ): SubCategoryDto {
  return {
    id: sub.id,
    categoryId: sub.categoryId,
    name: sub.name,
    slug: sub.slug,
    seoTitle: sub.seoTitle,
    seoDescription: sub.seoDescription,
    productCount
  };
}

function toCategoryDto(
  category: CategoryRow,
  productCount: number,
  subCategories: SubCategoryDto[] = []
): CategoryDto {
  return {
    id: category.id,
    name: category.name,
    slug: category.slug,
    eyebrow: category.eyebrow,
    description: category.description,
    seoTitle: category.seoTitle,
    seoDescription: category.seoDescription,
    productCount,
    subCategories
  };
}

@Injectable()
export class CategoriesService {
  constructor( private readonly prisma: PrismaService ) { }

  async findAll(): Promise<CategoryDto[]> {
    const rows = await this.prisma.db.orm.public.Category
      .orderBy( ( c ) => c.name.asc() )
      .include( 'products', ( p ) => p.count() )
      .include( 'subCategories', ( s ) => (
        s.orderBy( ( sub ) => sub.name.asc() )
          .include( 'products', ( p ) => p.count() )
      ) )
      .all();

    return rows.map( ( category ) => toCategoryDto(
      category,
      category.products,
      category.subCategories.map( ( sub ) => toSubCategoryDto( sub, sub.products ) )
    ) );
  }

  async createCategory( input: CreateCategoryRequest ): Promise<CategoryDto> {
    try {
      const created = await this.prisma.db.orm.public.Category.create( {
        name: input.name,
        slug: input.slug,
        eyebrow: input.eyebrow,
        description: input.description,
        seoTitle: input.seoTitle,
        seoDescription: input.seoDescription
      } );

      return toCategoryDto( created, 0 );
    } catch ( error ) {
      if ( isUniqueViolation( error ) ) {
        throw new ConflictException( 'A category with this slug already exists' );
      }
      throw error;
    }
  }

  async updateCategory( id: number, input: UpdateCategoryRequest ): Promise<CategoryDto> {
    const existing = await this.prisma.db.orm.public.Category.first( { id } );
    if ( !existing ) {
      throw new NotFoundException( 'Category not found' );
    }

    try {
      await this.prisma.db.orm.public.Category.where( { id } ).update( {
        name: input.name,
        slug: input.slug,
        eyebrow: input.eyebrow,
        description: input.description,
        seoTitle: input.seoTitle,
        seoDescription: input.seoDescription
      } );
    } catch ( error ) {
      if ( isUniqueViolation( error ) ) {
        throw new ConflictException( 'A category with this slug already exists' );
      }
      throw error;
    }

    return this.getCategoryDtoOrThrow( this.prisma.db.orm, id );
  }

  async createSubCategory( categoryId: number, input: CreateSubCategoryRequest ): Promise<SubCategoryDto> {
    const parent = await this.prisma.db.orm.public.Category.first( { id: categoryId } );
    if ( !parent ) {
      throw new NotFoundException( 'Parent category not found' );
    }

    try {
      const created = await this.prisma.db.orm.public.SubCategory.create( {
        categoryId,
        name: input.name,
        slug: input.slug,
        seoTitle: input.seoTitle,
        seoDescription: input.seoDescription
      } );

      return toSubCategoryDto( created, 0 );
    } catch ( error ) {
      if ( isUniqueViolation( error ) ) {
        throw new ConflictException( 'A subcategory with this slug already exists in the parent category' );
      }
      throw error;
    }
  }

  async updateSubCategory( subId: number, input: UpdateSubCategoryRequest ): Promise<SubCategoryDto> {
    try {
      return await this.prisma.db.transaction( async ( tx ) => {
        const existing = await tx.orm.public.SubCategory
          .where( { id: subId } )
          .forUpdate()
          .first();
        if ( !existing ) {
          throw new NotFoundException( 'Subcategory not found' );
        }

        if ( existing.categoryId === input.categoryId ) {
          await tx.orm.public.SubCategory.where( { id: subId } ).update( {
            name: input.name,
            slug: input.slug,
            seoTitle: input.seoTitle,
            seoDescription: input.seoDescription
          } );

          return this.getSubCategoryDtoOrThrow( tx.orm, subId );
        }

        const targetParent = await tx.orm.public.Category.first( { id: input.categoryId } );
        if ( !targetParent ) {
          throw new NotFoundException( 'Target parent category not found' );
        }

        // Moving subcategory to a different parent requires migrating product-category links atomically.
        await tx.orm.public.SubCategory.where( { id: subId } ).update( {
          categoryId: input.categoryId,
          name: input.name,
          slug: input.slug,
          seoTitle: input.seoTitle,
          seoDescription: input.seoDescription
        } );

        await this.migrateProductsFromSubCategory( tx.orm, {
          subId,
          oldParentCategoryId: existing.categoryId,
          targetCategoryId: input.categoryId,
          keepMovedSubLink: true
        } );

        return this.getSubCategoryDtoOrThrow( tx.orm, subId );
      } );
    } catch ( error ) {
      if ( isUniqueViolation( error ) ) {
        throw new ConflictException( 'A subcategory with this slug already exists in the parent category' );
      }
      throw error;
    }
  }

  async promoteSubCategory( subId: number, input: PromoteSubCategoryRequest ): Promise<CategoryDto> {
    try {
      return await this.prisma.db.transaction( async ( tx ) => {
        const existingSub = await tx.orm.public.SubCategory
          .where( { id: subId } )
          .forUpdate()
          .first();
        if ( !existingSub ) {
          throw new NotFoundException( 'Subcategory not found' );
        }

        const promoted = await tx.orm.public.Category.create( {
          name: input.name,
          slug: input.slug,
          eyebrow: input.eyebrow,
          description: input.description,
          seoTitle: input.seoTitle,
          seoDescription: input.seoDescription
        } );

        await this.migrateProductsFromSubCategory( tx.orm, {
          subId,
          oldParentCategoryId: existingSub.categoryId,
          targetCategoryId: promoted.id,
          keepMovedSubLink: false
        } );

        await tx.orm.public.SubCategory.where( { id: subId } ).delete();

        return this.getCategoryDtoOrThrow( tx.orm, promoted.id );
      } );
    } catch ( error ) {
      if ( isUniqueViolation( error ) ) {
        throw new ConflictException( 'A category with this slug already exists' );
      }
      throw error;
    }
  }

  async demoteCategory( id: number, input: DemoteCategoryRequest ): Promise<SubCategoryDto> {
    if ( input.targetCategoryId === id ) {
      throw new BadRequestException( 'A category cannot be converted into a subcategory of itself' );
    }

    try {
      return await this.prisma.db.transaction( async ( tx ) => {
        // Lock the source category row so concurrent child inserts block on the FK check until commit.
        const source = await tx.orm.public.Category
          .where( { id } )
          .forUpdate()
          .first();
        if ( !source ) {
          throw new NotFoundException( 'Category not found' );
        }

        const childSubCategory = await tx.orm.public.SubCategory
          .where( { categoryId: id } )
          .select( 'id' )
          .first();
        if ( childSubCategory ) {
          throw new BadRequestException( 'Category has subcategories and cannot be converted into a subcategory' );
        }

        const targetParent = await tx.orm.public.Category.first( { id: input.targetCategoryId } );
        if ( !targetParent ) {
          throw new NotFoundException( 'Target parent category not found' );
        }

        const createdSub = await tx.orm.public.SubCategory.create( {
          categoryId: input.targetCategoryId,
          name: input.name,
          slug: input.slug,
          seoTitle: input.seoTitle,
          seoDescription: input.seoDescription
        } );

        const productLinks = await tx.orm.public.ProductCategory
          .where( { categoryId: id } )
          .all();

        if ( productLinks.length > 0 ) {
          const linkedProductIds = productLinks.map( ( link ) => link.productId );
          const existingTargetLinks = await tx.orm.public.ProductCategory
            .where( ( pc ) => and(
              pc.productId.in( linkedProductIds ),
              pc.categoryId.eq( input.targetCategoryId )
            ) )
            .select( 'productId' )
            .all();
          const targetLinkedProductIdSet = new Set( existingTargetLinks.map( ( link ) => link.productId ) );

          for ( const link of productLinks ) {
            if ( link.isPrimary ) {
              await tx.orm.public.ProductCategory
                .where( { productId: link.productId } )
                .updateAll( { isPrimary: false } );
              await tx.orm.public.ProductSubCategory
                .where( { productId: link.productId } )
                .updateAll( { isPrimary: false } );
            }

            if ( targetLinkedProductIdSet.has( link.productId ) ) {
              if ( link.isPrimary ) {
                await tx.orm.public.ProductCategory
                  .where( { productId: link.productId, categoryId: input.targetCategoryId } )
                  .update( { isPrimary: true } );
              }
            } else {
              await tx.orm.public.ProductCategory.create( {
                productId: link.productId,
                categoryId: input.targetCategoryId,
                isPrimary: link.isPrimary
              } );
            }

            await tx.orm.public.ProductSubCategory.create( {
              productId: link.productId,
              subCategoryId: createdSub.id,
              isPrimary: link.isPrimary
            } );
          }

          await tx.orm.public.ProductCategory.where( { categoryId: id } ).deleteAll();
        }

        await tx.orm.public.Category.where( { id } ).delete();

        return this.getSubCategoryDtoOrThrow( tx.orm, createdSub.id );
      } );
    } catch ( error ) {
      if ( isUniqueViolation( error ) ) {
        throw new ConflictException( 'A subcategory with this slug already exists in the target parent category' );
      }
      throw error;
    }
  }

  async analyzeDeletionImpact( selection: CategoryDeletionSelection ): Promise<CategoryDeletionImpactDto> {
    const plan = await this.computeDeletionPlan( this.prisma.db.orm, selection );
    return plan.impact;
  }

  async deleteCategories( selection: CategoryDeletionSelection ): Promise<DeleteCategoriesResultDto> {
    return this.prisma.db.transaction( async ( tx ) => {
      const plan = await this.computeDeletionPlan( tx.orm, selection );

      // 1. Delete products that belong exclusively to the deleted categories (cascades ProductCategory).
      if ( plan.exclusiveProductIds.length > 0 ) {
        await tx.orm.public.Product
          .where( ( p ) => p.id.in( plan.exclusiveProductIds ) )
          .deleteAll();
      }

      // 2. Strip deleted categories from multi-category products and repair isPrimary when needed.
      if ( plan.multiCategoryProductIds.length > 0 && plan.deletedCategoryIds.length > 0 ) {
        await tx.orm.public.ProductCategory
          .where( ( pc ) => and(
            pc.productId.in( plan.multiCategoryProductIds ),
            pc.categoryId.in( plan.deletedCategoryIds )
          ) )
          .deleteAll();

        const remainingLinks = await tx.orm.public.ProductCategory
          .where( ( pc ) => pc.productId.in( plan.multiCategoryProductIds ) )
          .all();

        const linksByProduct = new Map<number, typeof remainingLinks>();
        for ( const link of remainingLinks ) {
          const list = linksByProduct.get( link.productId ) ?? [];
          list.push( link );
          linksByProduct.set( link.productId, list );
        }

        for ( const [ productId, links ] of linksByProduct ) {
          if ( links.length > 0 && !links.some( ( link ) => link.isPrimary ) ) {
            const first = links[ 0 ]!;
            await tx.orm.public.ProductCategory
              .where( { productId, categoryId: first.categoryId } )
              .update( { isPrimary: true } );
          }
        }
      }

      // 3. Delete standalone subcategories (ProductSubCategory cascades) and promote a fallback primary subcategory when needed.
      if ( plan.standaloneSubIds.length > 0 ) {
        const exclusiveProductIdSet = new Set( plan.exclusiveProductIds );
        const primarySubLinksToDelete = await tx.orm.public.ProductSubCategory
          .where( ( ps ) => and( ps.subCategoryId.in( plan.standaloneSubIds ), ps.isPrimary.eq( true ) ) )
          .select( 'productId' )
          .all();

        const repairCandidateProductIds = Array.from( new Set(
          primarySubLinksToDelete
            .map( ( link ) => link.productId )
            .filter( ( productId ) => !exclusiveProductIdSet.has( productId ) )
        ) );

        await tx.orm.public.SubCategory
          .where( ( s ) => s.id.in( plan.standaloneSubIds ) )
          .deleteAll();

        if ( repairCandidateProductIds.length > 0 ) {
          const [ primaryCategories, remainingSubs ] = await Promise.all( [
            tx.orm.public.ProductCategory
              .where( ( pc ) => and( pc.productId.in( repairCandidateProductIds ), pc.isPrimary.eq( true ) ) )
              .select( 'productId', 'categoryId' )
              .all(),
            tx.orm.public.ProductSubCategory
              .where( ( ps ) => ps.productId.in( repairCandidateProductIds ) )
              .include( 'subCategory', ( s ) => s.select( 'categoryId' ) )
              .all()
          ] );

          const primaryCategoryByProduct = new Map<number, number>(
            primaryCategories.map( ( pc ) => [ pc.productId, pc.categoryId ] )
          );

          const subsByProduct = new Map<number, typeof remainingSubs>();
          for ( const subLink of remainingSubs ) {
            const list = subsByProduct.get( subLink.productId ) ?? [];
            list.push( subLink );
            subsByProduct.set( subLink.productId, list );
          }

          for ( const [ productId, primaryCategoryId ] of primaryCategoryByProduct ) {
            const subsInPrimary = ( subsByProduct.get( productId ) ?? [] ).filter(
              ( link ) => link.subCategory?.categoryId === primaryCategoryId
            );
            if ( subsInPrimary.length > 0 && !subsInPrimary.some( ( link ) => link.isPrimary ) ) {
              const fallbackSub = subsInPrimary[ 0 ]!;
              await tx.orm.public.ProductSubCategory
                .where( { productId, subCategoryId: fallbackSub.subCategoryId } )
                .update( { isPrimary: true } );
            }
          }
        }
      }

      // 4. Delete top-level categories (SubCategory cascades; ProductCategory Restrict is now satisfied).
      if ( plan.deletedCategoryIds.length > 0 ) {
        await tx.orm.public.Category
          .where( ( c ) => c.id.in( plan.deletedCategoryIds ) )
          .deleteAll();
      }

      return {
        deletedCategoriesCount: plan.deletedCategoryIds.length,
        deletedSubCategoriesCount: plan.impact.cascadedSubCategoriesCount + plan.standaloneSubIds.length,
        deletedProductsCount: plan.exclusiveProductIds.length
      };
    } );
  }

  private async computeDeletionPlan(
    orm: PrismaOrm,
    selection: CategoryDeletionSelection
  ): Promise<InternalDeletionPlan> {
    const uniqueCategoryIds = Array.from( new Set( selection.categoryIds ) );
    const uniqueSubCategoryIds = Array.from( new Set( selection.subCategoryIds ) );

    const deletedCategories = uniqueCategoryIds.length > 0
      ? await orm.public.Category
        .where( ( c ) => c.id.in( uniqueCategoryIds ) )
        .include( 'subCategories', ( s ) => s.count() )
        .all()
      : [];

    const deletedCategoryIds = deletedCategories.map( ( c ) => c.id );
    const deletedCategoryIdSet = new Set( deletedCategoryIds );
    const cascadedSubCategoriesCount = deletedCategories.reduce( ( sum, c ) => sum + c.subCategories, 0 );

    const candidateSubs = uniqueSubCategoryIds.length > 0
      ? await orm.public.SubCategory
        .where( ( s ) => s.id.in( uniqueSubCategoryIds ) )
        .select( 'id', 'categoryId' )
        .all()
      : [];

    // Ignore subcategories whose parent category is already scheduled for deletion.
    const standaloneSubIds = candidateSubs
      .filter( ( sub ) => !deletedCategoryIdSet.has( sub.categoryId ) )
      .map( ( sub ) => sub.id );

    const exclusiveProductIds: number[] = [];
    const multiCategoryProductIds: number[] = [];
    const catAffectedProductIdSet = new Set<number>();

    if ( deletedCategoryIds.length > 0 ) {
      const affectedLinks = await orm.public.ProductCategory
        .where( ( pc ) => pc.categoryId.in( deletedCategoryIds ) )
        .select( 'productId' )
        .all();

      for ( const link of affectedLinks ) {
        catAffectedProductIdSet.add( link.productId );
      }

      const catAffectedProductIds = Array.from( catAffectedProductIdSet );
      if ( catAffectedProductIds.length > 0 ) {
        const allProductLinks = await orm.public.ProductCategory
          .where( ( pc ) => pc.productId.in( catAffectedProductIds ) )
          .select( 'productId', 'categoryId' )
          .all();

        const hasSurvivingCategory = new Map<number, boolean>();
        for ( const link of allProductLinks ) {
          if ( !deletedCategoryIdSet.has( link.categoryId ) ) {
            hasSurvivingCategory.set( link.productId, true );
          }
        }

        for ( const productId of catAffectedProductIds ) {
          if ( hasSurvivingCategory.get( productId ) ) {
            multiCategoryProductIds.push( productId );
          } else {
            exclusiveProductIds.push( productId );
          }
        }
      }
    }

    const subOnlyAffectedProductIdSet = new Set<number>();
    if ( standaloneSubIds.length > 0 ) {
      const subLinks = await orm.public.ProductSubCategory
        .where( ( ps ) => ps.subCategoryId.in( standaloneSubIds ) )
        .select( 'productId' )
        .all();

      for ( const link of subLinks ) {
        if ( !catAffectedProductIdSet.has( link.productId ) ) {
          subOnlyAffectedProductIdSet.add( link.productId );
        }
      }
    }

    const exclusiveProductsPreview = exclusiveProductIds.length > 0
      ? await orm.public.Product
        .where( ( p ) => p.id.in( exclusiveProductIds ) )
        .select( 'id', 'name' )
        .orderBy( ( p ) => p.name.asc() )
        .limit( 3 )
        .all()
      : [];

    return {
      impact: {
        deletedCategoryIds,
        cascadedSubCategoriesCount,
        standaloneDeletedSubCategoryIds: standaloneSubIds,
        exclusiveProductsCount: exclusiveProductIds.length,
        exclusiveProductsPreview,
        multiCategoryProductsCount: multiCategoryProductIds.length,
        subcategoryOnlyAffectedProductsCount: subOnlyAffectedProductIdSet.size
      },
      deletedCategoryIds,
      standaloneSubIds,
      exclusiveProductIds,
      multiCategoryProductIds
    };
  }

  private async migrateProductsFromSubCategory(
    orm: PrismaOrm,
    params: {
      subId: number;
      oldParentCategoryId: number;
      targetCategoryId: number;
      keepMovedSubLink: boolean;
    }
  ): Promise<void> {
    const { subId, oldParentCategoryId, targetCategoryId, keepMovedSubLink } = params;
    const linkedProducts = await orm.public.ProductSubCategory
      .where( { subCategoryId: subId } )
      .all();

    if ( linkedProducts.length === 0 ) {
      return;
    }

    const linkedProductIds = linkedProducts.map( ( link ) => link.productId );

    const siblingSubs = await orm.public.SubCategory
      .where( ( s ) => and( s.categoryId.eq( oldParentCategoryId ), s.id.neq( subId ) ) )
      .select( 'id' )
      .all();
    const siblingSubIds = siblingSubs.map( ( s ) => s.id );

    const [ allProductCategories, siblingProductSubs ] = await Promise.all( [
      orm.public.ProductCategory
        .where( ( pc ) => pc.productId.in( linkedProductIds ) )
        .all(),
      siblingSubIds.length > 0
        ? orm.public.ProductSubCategory
          .where( ( ps ) => and( ps.productId.in( linkedProductIds ), ps.subCategoryId.in( siblingSubIds ) ) )
          .select( 'productId' )
          .all()
        : Promise.resolve( [] )
    ] );

    const categoriesByProduct = new Map<number, typeof allProductCategories>();
    for ( const pc of allProductCategories ) {
      const list = categoriesByProduct.get( pc.productId ) ?? [];
      list.push( pc );
      categoriesByProduct.set( pc.productId, list );
    }

    const productsWithOldSiblingSubs = new Set( siblingProductSubs.map( ( link ) => link.productId ) );

    for ( const subLink of linkedProducts ) {
      const productCategories = categoriesByProduct.get( subLink.productId ) ?? [];
      const oldParentLink = productCategories.find( ( pc ) => pc.categoryId === oldParentCategoryId );
      const targetParentLink = productCategories.find( ( pc ) => pc.categoryId === targetCategoryId );
      const hasRemainingOldSubs = productsWithOldSiblingSubs.has( subLink.productId );
      const movedPrimary = Boolean( oldParentLink?.isPrimary ) && ( subLink.isPrimary || !hasRemainingOldSubs );

      if ( movedPrimary ) {
        await orm.public.ProductCategory
          .where( { productId: subLink.productId } )
          .updateAll( { isPrimary: false } );

        if ( keepMovedSubLink ) {
          await orm.public.ProductSubCategory
            .where( { productId: subLink.productId } )
            .updateAll( { isPrimary: false } );
          await orm.public.ProductSubCategory
            .where( { productId: subLink.productId, subCategoryId: subId } )
            .update( { isPrimary: true } );
        }
      } else if ( keepMovedSubLink && subLink.isPrimary ) {
        await orm.public.ProductSubCategory
          .where( { productId: subLink.productId, subCategoryId: subId } )
          .update( { isPrimary: false } );
      }

      if ( !hasRemainingOldSubs && oldParentLink ) {
        await orm.public.ProductCategory
          .where( { productId: subLink.productId, categoryId: oldParentCategoryId } )
          .delete();
      }

      if ( targetParentLink ) {
        if ( movedPrimary ) {
          await orm.public.ProductCategory
            .where( { productId: subLink.productId, categoryId: targetCategoryId } )
            .update( { isPrimary: true } );
        }
      } else {
        const remainingCount = productCategories.filter(
          ( pc ) => hasRemainingOldSubs || pc.categoryId !== oldParentCategoryId
        ).length;
        await orm.public.ProductCategory.create( {
          productId: subLink.productId,
          categoryId: targetCategoryId,
          isPrimary: movedPrimary || remainingCount === 0
        } );
      }
    }
  }

  private async getCategoryDtoOrThrow( orm: PrismaOrm, id: number ): Promise<CategoryDto> {
    const category = await orm.public.Category
      .where( { id } )
      .include( 'products', ( p ) => p.count() )
      .include( 'subCategories', ( s ) => (
        s.orderBy( ( sub ) => sub.name.asc() )
          .include( 'products', ( p ) => p.count() )
      ) )
      .first();

    if ( !category ) {
      throw new NotFoundException( 'Category not found' );
    }

    return toCategoryDto(
      category,
      category.products,
      category.subCategories.map( ( sub ) => toSubCategoryDto( sub, sub.products ) )
    );
  }

  private async getSubCategoryDtoOrThrow( orm: PrismaOrm, id: number ): Promise<SubCategoryDto> {
    const sub = await orm.public.SubCategory
      .where( { id } )
      .include( 'products', ( p ) => p.count() )
      .first();

    if ( !sub ) {
      throw new NotFoundException( 'Subcategory not found' );
    }

    return toSubCategoryDto( sub, sub.products );
  }
}
