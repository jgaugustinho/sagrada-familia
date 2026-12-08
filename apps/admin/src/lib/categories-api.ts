import type { CategoryDeletionImpactDto, CategoryDeletionSelection, CategoryDto, CreateCategoryRequest, CreateSubCategoryRequest, DeleteCategoriesResultDto, DemoteCategoryRequest, PromoteSubCategoryRequest, SubCategoryDto, UpdateCategoryRequest, UpdateSubCategoryRequest } from '@sagrada-familia/contracts';
import { api } from '@/lib/api';

export async function fetchCategoriesApi(): Promise<CategoryDto[]> {
  const { data } = await api.get<CategoryDto[]>( '/categories' );
  return data;
}

export async function createCategoryApi( payload: CreateCategoryRequest ): Promise<CategoryDto> {
  const { data } = await api.post<CategoryDto>( '/categories', payload );
  return data;
}

export async function updateCategoryApi( id: number, payload: UpdateCategoryRequest ): Promise<CategoryDto> {
  const { data } = await api.patch<CategoryDto>( `/categories/${ id }`, payload );
  return data;
}

export async function createSubCategoryApi(
  categoryId: number,
  payload: CreateSubCategoryRequest
): Promise<SubCategoryDto> {
  const { data } = await api.post<SubCategoryDto>( `/categories/${ categoryId }/subcategories`, payload );
  return data;
}

export async function updateSubCategoryApi(
  subId: number,
  payload: UpdateSubCategoryRequest
): Promise<SubCategoryDto> {
  const { data } = await api.patch<SubCategoryDto>( `/categories/subcategories/${ subId }`, payload );
  return data;
}

export async function promoteSubCategoryApi(
  subId: number,
  payload: PromoteSubCategoryRequest
): Promise<CategoryDto> {
  const { data } = await api.post<CategoryDto>( `/categories/subcategories/${ subId }/promote`, payload );
  return data;
}

export async function demoteCategoryApi(
  id: number,
  payload: DemoteCategoryRequest
): Promise<SubCategoryDto> {
  const { data } = await api.post<SubCategoryDto>( `/categories/${ id }/demote`, payload );
  return data;
}

export async function analyzeCategoryDeletionApi(
  selection: CategoryDeletionSelection
): Promise<CategoryDeletionImpactDto> {
  const { data } = await api.post<CategoryDeletionImpactDto>( '/categories/deletion-impact', selection );
  return data;
}

export async function deleteCategoriesApi(
  selection: CategoryDeletionSelection
): Promise<DeleteCategoriesResultDto> {
  const { data } = await api.post<DeleteCategoriesResultDto>( '/categories/bulk-delete', selection );
  return data;
}
