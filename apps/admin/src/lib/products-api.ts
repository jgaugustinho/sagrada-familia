import type { BulkDeleteProductsRequest, BulkProductsMutationResultDto, BulkUpdateProductCategoryRequest, BulkUpdateProductPriceRequest, BulkUpdateProductPromotionRequest, BulkUpdateProductStatusRequest, BulkUpdateProductStockRequest, CreateProductRequest, ProductAvailabilityQueryParams, ProductAvailabilityResponseDto, ProductDetailDto, ProductListItemDto, ProductListQueryParams, ProductListResponseDto, QuickUpdateProductRequest, UpdateProductRequest, UpdateProductStatusRequest } from '@sagrada-familia/contracts';
import { api } from '@/lib/api';

// Saving or duplicating may copy image files in object storage, which can exceed the default timeout.
const IMAGE_ASSET_TIMEOUT_MS = 60_000;

export async function fetchProductsApi( params: ProductListQueryParams ): Promise<ProductListResponseDto> {
  const query: Record<string, string | number | boolean> = {};

  if ( params.search?.trim() ) {
    query.search = params.search.trim();
  }
  if ( params.status ) {
    query.status = params.status;
  }
  if ( params.categoryIds && params.categoryIds.length > 0 ) {
    query.categoryIds = params.categoryIds.join( ',' );
  }
  if ( params.subCategoryIds && params.subCategoryIds.length > 0 ) {
    query.subCategoryIds = params.subCategoryIds.join( ',' );
  }
  if ( params.stockStatuses && params.stockStatuses.length > 0 ) {
    query.stockStatuses = params.stockStatuses.join( ',' );
  }
  if ( params.onlyOnSale ) {
    query.onlyOnSale = true;
  }
  if ( params.sortBy ) {
    query.sortBy = params.sortBy;
  }
  if ( params.sortDirection ) {
    query.sortDirection = params.sortDirection;
  }
  if ( params.page !== undefined ) {
    query.page = params.page;
  }
  if ( params.pageSize !== undefined ) {
    query.pageSize = params.pageSize;
  }

  const { data } = await api.get<ProductListResponseDto>( '/products', { params: query } );
  return data;
}

export async function quickUpdateProductApi(
  id: number,
  payload: QuickUpdateProductRequest
): Promise<ProductListItemDto> {
  const { data } = await api.patch<ProductListItemDto>( `/products/${ id }/quick-edit`, payload );
  return data;
}

export async function updateProductStatusApi(
  id: number,
  payload: UpdateProductStatusRequest
): Promise<ProductListItemDto> {
  const { data } = await api.patch<ProductListItemDto>( `/products/${ id }/status`, payload );
  return data;
}

export async function duplicateProductApi( id: number ): Promise<ProductListItemDto> {
  const { data } = await api.post<ProductListItemDto>( `/products/${ id }/duplicate`, undefined, { timeout: IMAGE_ASSET_TIMEOUT_MS } );
  return data;
}

export async function deleteProductApi( id: number ): Promise<void> {
  await api.delete( `/products/${ id }` );
}

export async function bulkUpdateProductStatusApi(
  payload: BulkUpdateProductStatusRequest
): Promise<BulkProductsMutationResultDto> {
  const { data } = await api.post<BulkProductsMutationResultDto>( '/products/bulk-status', payload );
  return data;
}

export async function bulkUpdateProductPriceApi(
  payload: BulkUpdateProductPriceRequest
): Promise<BulkProductsMutationResultDto> {
  const { data } = await api.post<BulkProductsMutationResultDto>( '/products/bulk-price', payload );
  return data;
}

export async function bulkUpdateProductPromotionApi(
  payload: BulkUpdateProductPromotionRequest
): Promise<BulkProductsMutationResultDto> {
  const { data } = await api.post<BulkProductsMutationResultDto>( '/products/bulk-promotion', payload );
  return data;
}

export async function bulkUpdateProductStockApi(
  payload: BulkUpdateProductStockRequest
): Promise<BulkProductsMutationResultDto> {
  const { data } = await api.post<BulkProductsMutationResultDto>( '/products/bulk-stock', payload );
  return data;
}

export async function bulkUpdateProductCategoryApi(
  payload: BulkUpdateProductCategoryRequest
): Promise<BulkProductsMutationResultDto> {
  const { data } = await api.post<BulkProductsMutationResultDto>( '/products/bulk-category', payload );
  return data;
}

export async function bulkDeleteProductsApi(
  payload: BulkDeleteProductsRequest
): Promise<BulkProductsMutationResultDto> {
  const { data } = await api.post<BulkProductsMutationResultDto>( '/products/bulk-delete', payload );
  return data;
}

export async function fetchProductByIdApi( id: number ): Promise<ProductDetailDto> {
  const { data } = await api.get<ProductDetailDto>( `/products/${ id }` );
  return data;
}

export async function createProductApi( payload: CreateProductRequest ): Promise<ProductDetailDto> {
  const { data } = await api.post<ProductDetailDto>( '/products', payload, { timeout: IMAGE_ASSET_TIMEOUT_MS } );
  return data;
}

export async function updateProductApi( id: number, payload: UpdateProductRequest ): Promise<ProductDetailDto> {
  const { data } = await api.put<ProductDetailDto>( `/products/${ id }`, payload, { timeout: IMAGE_ASSET_TIMEOUT_MS } );
  return data;
}

export async function checkProductAvailabilityApi(
  params: ProductAvailabilityQueryParams
): Promise<ProductAvailabilityResponseDto> {
  const query: Record<string, string | number> = {};

  if ( params.slug?.trim() ) {
    query.slug = params.slug.trim();
  }
  if ( params.excludeProductId !== undefined ) {
    query.excludeProductId = params.excludeProductId;
  }

  const { data } = await api.get<ProductAvailabilityResponseDto>( '/products/check-availability', { params: query } );
  return data;
}
