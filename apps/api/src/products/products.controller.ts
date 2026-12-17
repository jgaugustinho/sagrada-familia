import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post, Put, Query, Req, StreamableFile } from '@nestjs/common';
import type { BulkDeleteProductsRequest, BulkProductsMutationResultDto, BulkUpdateProductCategoryRequest, BulkUpdateProductPriceRequest, BulkUpdateProductPromotionRequest, BulkUpdateProductStatusRequest, BulkUpdateProductStockRequest, CreateProductRequest, ProductAvailabilityResponseDto, ProductDetailDto, ProductListItemDto, ProductListResponseDto, QuickUpdateProductRequest, UpdateProductRequest, UpdateProductStatusRequest } from '@sagrada-familia/contracts';
import type { AuthenticatedRequest } from '../auth/jwt-cookie.guard.js';
import { bulkDeleteProductsSchema, bulkUpdateProductCategorySchema, bulkUpdateProductPriceSchema, bulkUpdateProductPromotionSchema, bulkUpdateProductStatusSchema, bulkUpdateProductStockSchema, checkAvailabilityQuerySchema, positiveIntIdSchema, productListQuerySchema, quickUpdateProductSchema, saveProductSchema, updateProductStatusSchema, type CheckAvailabilityQueryInput, type ProductListQueryInput } from './products.schemas.js';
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
  @Get( 'check-availability' )
  checkAvailability(
    @Query( { schema: checkAvailabilityQuerySchema } ) query: CheckAvailabilityQueryInput
  ): Promise<ProductAvailabilityResponseDto> {
    return this.products.checkAvailability( query );
  }

  @Get( 'images/:imageId/original' )
  getOriginalImage(
    @Param( 'imageId', { schema: positiveIntIdSchema } ) imageId: number
  ): Promise<StreamableFile> {
    return this.products.getOriginalImageStream( imageId );
  }

  @Get( ':id' )
  findOne(
    @Param( 'id', { schema: positiveIntIdSchema } ) id: number
  ): Promise<ProductDetailDto> {
    return this.products.findOne( id );
  }

  @Post()
  @HttpCode( 201 )
  create(
    @Body( { schema: saveProductSchema } ) body: CreateProductRequest,
    @Req() req: AuthenticatedRequest
  ): Promise<ProductDetailDto> {
    return this.products.createProduct( body, req.user.id );
  }

  @Put( ':id' )
  update(
    @Param( 'id', { schema: positiveIntIdSchema } ) id: number,
    @Body( { schema: saveProductSchema } ) body: UpdateProductRequest,
    @Req() req: AuthenticatedRequest
  ): Promise<ProductDetailDto> {
    return this.products.updateProduct( id, body, req.user.id );
  }

  @Post( 'bulk-status' )
  @HttpCode( 200 )
  bulkUpdateStatus(
    @Body( { schema: bulkUpdateProductStatusSchema } ) body: BulkUpdateProductStatusRequest,
    @Req() req: AuthenticatedRequest
  ): Promise<BulkProductsMutationResultDto> {
    return this.products.bulkUpdateStatus( body, req.user.id );
  }

  @Post( 'bulk-price' )
  @HttpCode( 200 )
  bulkUpdatePrice(
    @Body( { schema: bulkUpdateProductPriceSchema } ) body: BulkUpdateProductPriceRequest,
    @Req() req: AuthenticatedRequest
  ): Promise<BulkProductsMutationResultDto> {
    return this.products.bulkUpdatePrice( body, req.user.id );
  }

  @Post( 'bulk-promotion' )
  @HttpCode( 200 )
  bulkUpdatePromotion(
    @Body( { schema: bulkUpdateProductPromotionSchema } ) body: BulkUpdateProductPromotionRequest,
    @Req() req: AuthenticatedRequest
  ): Promise<BulkProductsMutationResultDto> {
    return this.products.bulkUpdatePromotion( body, req.user.id );
  }

  @Post( 'bulk-stock' )
  @HttpCode( 200 )
  bulkUpdateStock(
    @Body( { schema: bulkUpdateProductStockSchema } ) body: BulkUpdateProductStockRequest,
    @Req() req: AuthenticatedRequest
  ): Promise<BulkProductsMutationResultDto> {
    return this.products.bulkUpdateStock( body, req.user.id );
  }

  @Post( 'bulk-category' )
  @HttpCode( 200 )
  bulkUpdateCategory(
    @Body( { schema: bulkUpdateProductCategorySchema } ) body: BulkUpdateProductCategoryRequest,
    @Req() req: AuthenticatedRequest
  ): Promise<BulkProductsMutationResultDto> {
    return this.products.bulkUpdateCategory( body, req.user.id );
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
    @Body( { schema: quickUpdateProductSchema } ) body: QuickUpdateProductRequest,
    @Req() req: AuthenticatedRequest
  ): Promise<ProductListItemDto> {
    return this.products.quickUpdateProduct( id, body, req.user.id );
  }

  @Patch( ':id/status' )
  updateStatus(
    @Param( 'id', { schema: positiveIntIdSchema } ) id: number,
    @Body( { schema: updateProductStatusSchema } ) body: UpdateProductStatusRequest,
    @Req() req: AuthenticatedRequest
  ): Promise<ProductListItemDto> {
    return this.products.updateStatus( id, body.status, req.user.id );
  }

  @Post( ':id/duplicate' )
  @HttpCode( 201 )
  duplicate(
    @Param( 'id', { schema: positiveIntIdSchema } ) id: number,
    @Req() req: AuthenticatedRequest
  ): Promise<ProductListItemDto> {
    return this.products.duplicateProduct( id, req.user.id );
  }

  @Delete( ':id' )
  @HttpCode( 204 )
  delete(
    @Param( 'id', { schema: positiveIntIdSchema } ) id: number
  ): Promise<void> {
    return this.products.deleteProduct( id );
  }
}
