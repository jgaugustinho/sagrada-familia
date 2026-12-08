import { Body, Controller, Get, HttpCode, Param, Patch, Post } from '@nestjs/common';
import type { CategoryDeletionImpactDto, CategoryDeletionSelection, CategoryDto, CreateCategoryRequest, CreateSubCategoryRequest, DeleteCategoriesResultDto, DemoteCategoryRequest, PromoteSubCategoryRequest, SubCategoryDto, UpdateCategoryRequest, UpdateSubCategoryRequest } from '@sagrada-familia/contracts';
import { categoryDeletionSelectionSchema, createCategorySchema, createSubCategorySchema, demoteCategorySchema, positiveIntIdSchema, promoteSubCategorySchema, updateCategorySchema, updateSubCategorySchema } from './categories.schemas.js';
import { CategoriesService } from './categories.service.js';

@Controller( 'categories' )
export class CategoriesController {
  constructor( private readonly categories: CategoriesService ) { }

  @Get()
  findAll(): Promise<CategoryDto[]> {
    return this.categories.findAll();
  }

  @Post()
  createCategory(
    @Body( { schema: createCategorySchema } ) body: CreateCategoryRequest
  ): Promise<CategoryDto> {
    return this.categories.createCategory( body );
  }

  // Static routes declared before dynamic :id routes (Express 5 route precedence).
  @Post( 'deletion-impact' )
  @HttpCode( 200 )
  analyzeDeletionImpact(
    @Body( { schema: categoryDeletionSelectionSchema } ) body: CategoryDeletionSelection
  ): Promise<CategoryDeletionImpactDto> {
    return this.categories.analyzeDeletionImpact( body );
  }

  @Post( 'bulk-delete' )
  @HttpCode( 200 )
  deleteCategories(
    @Body( { schema: categoryDeletionSelectionSchema } ) body: CategoryDeletionSelection
  ): Promise<DeleteCategoriesResultDto> {
    return this.categories.deleteCategories( body );
  }

  @Patch( 'subcategories/:subId' )
  updateSubCategory(
    @Param( 'subId', { schema: positiveIntIdSchema } ) subId: number,
    @Body( { schema: updateSubCategorySchema } ) body: UpdateSubCategoryRequest
  ): Promise<SubCategoryDto> {
    return this.categories.updateSubCategory( subId, body );
  }

  @Post( 'subcategories/:subId/promote' )
  @HttpCode( 200 )
  promoteSubCategory(
    @Param( 'subId', { schema: positiveIntIdSchema } ) subId: number,
    @Body( { schema: promoteSubCategorySchema } ) body: PromoteSubCategoryRequest
  ): Promise<CategoryDto> {
    return this.categories.promoteSubCategory( subId, body );
  }

  @Patch( ':id' )
  updateCategory(
    @Param( 'id', { schema: positiveIntIdSchema } ) id: number,
    @Body( { schema: updateCategorySchema } ) body: UpdateCategoryRequest
  ): Promise<CategoryDto> {
    return this.categories.updateCategory( id, body );
  }

  @Post( ':id/demote' )
  @HttpCode( 200 )
  demoteCategory(
    @Param( 'id', { schema: positiveIntIdSchema } ) id: number,
    @Body( { schema: demoteCategorySchema } ) body: DemoteCategoryRequest
  ): Promise<SubCategoryDto> {
    return this.categories.demoteCategory( id, body );
  }

  @Post( ':categoryId/subcategories' )
  createSubCategory(
    @Param( 'categoryId', { schema: positiveIntIdSchema } ) categoryId: number,
    @Body( { schema: createSubCategorySchema } ) body: CreateSubCategoryRequest
  ): Promise<SubCategoryDto> {
    return this.categories.createSubCategory( categoryId, body );
  }
}
