import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post, Query } from '@nestjs/common';
import type { BulkDeleteProductsRequest, BulkProductsMutationResultDto, BulkUpdateProductCategoryRequest, BulkUpdateProductPriceRequest, BulkUpdateProductPromotionRequest, BulkUpdateProductStatusRequest, BulkUpdateProductStockRequest, ProductListItemDto, ProductListResponseDto, QuickUpdateProductRequest, UpdateProductStatusRequest } from '@sagrada-familia/contracts';
import { bulkDeleteProductsSchema, bulkUpdateProductCategorySchema, bulkUpdateProductPriceSchema, bulkUpdateProductPromotionSchema, bulkUpdateProductStatusSchema, bulkUpdateProductStockSchema, positiveIntIdSchema, productListQuerySchema, quickUpdateProductSchema, updateProductStatusSchema, type ProductListQueryInput } from './products.schemas.js';
import { ProductsService } from './products.service.js';

@Controller( 'products' )
export class ProductsController {
  constructor( private readonly products: ProductsService ) { }

  @Get()
  findAll(
    @Query( { schema: productListQuerySchema } ) query: ProductListQueryInput
  ): Promise<ProductListResponseDto> {
    return this.products.findAll( query );
  }

  // Static routes declared before dynamic :id routes (Express 5 route precedence).
  @Post( 'bulk-status' )
  @HttpCode( 200 )
  bulkUpdateStatus(
    @Body( { schema: bulkUpdateProductStatusSchema } ) body: BulkUpdateProductStatusRequest
  ): Promise<BulkProductsMutationResultDto> {
    return this.products.bulkUpdateStatus( body );
  }

  @Post( 'bulk-price' )
  @HttpCode( 200 )
  bulkUpdatePrice(
    @Body( { schema: bulkUpdateProductPriceSchema } ) body: BulkUpdateProductPriceRequest
  ): Promise<BulkProductsMutationResultDto> {
    return this.products.bulkUpdatePrice( body );
  }

  @Post( 'bulk-promotion' )
  @HttpCode( 200 )
  bulkUpdatePromotion(
    @Body( { schema: bulkUpdateProductPromotionSchema } ) body: BulkUpdateProductPromotionRequest
  ): Promise<BulkProductsMutationResultDto> {
    return this.products.bulkUpdatePromotion( body );
  }

  @Post( 'bulk-stock' )
  @HttpCode( 200 )
  bulkUpdateStock(
    @Body( { schema: bulkUpdateProductStockSchema } ) body: BulkUpdateProductStockRequest
  ): Promise<BulkProductsMutationResultDto> {
    return this.products.bulkUpdateStock( body );
  }

  @Post( 'bulk-category' )
  @HttpCode( 200 )
  bulkUpdateCategory(
    @Body( { schema: bulkUpdateProductCategorySchema } ) body: BulkUpdateProductCategoryRequest
  ): Promise<BulkProductsMutationResultDto> {
    return this.products.bulkUpdateCategory( body );
  }

  @Post( 'bulk-delete' )
  @HttpCode( 200 )
  bulkDelete(
    @Body( { schema: bulkDeleteProductsSchema } ) body: BulkDeleteProductsRequest
  ): Promise<BulkProductsMutationResultDto> {
    return this.products.bulkDelete( body );
  }

  @Patch( ':id/quick-edit' )
  quickUpdate(
    @Param( 'id', { schema: positiveIntIdSchema } ) id: number,
    @Body( { schema: quickUpdateProductSchema } ) body: QuickUpdateProductRequest
  ): Promise<ProductListItemDto> {
    return this.products.quickUpdateProduct( id, body );
  }

  @Patch( ':id/status' )
  updateStatus(
    @Param( 'id', { schema: positiveIntIdSchema } ) id: number,
    @Body( { schema: updateProductStatusSchema } ) body: UpdateProductStatusRequest
  ): Promise<ProductListItemDto> {
    return this.products.updateStatus( id, body.status );
  }

  @Post( ':id/duplicate' )
  @HttpCode( 201 )
  duplicate(
    @Param( 'id', { schema: positiveIntIdSchema } ) id: number
  ): Promise<ProductListItemDto> {
    return this.products.duplicateProduct( id );
  }

  @Delete( ':id' )
  @HttpCode( 204 )
  delete(
    @Param( 'id', { schema: positiveIntIdSchema } ) id: number
  ): Promise<void> {
    return this.products.deleteProduct( id );
  }
}
