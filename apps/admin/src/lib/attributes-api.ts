import type { AttributeDeletionImpactDto, AttributeDto, AttributeUpdateImpactDto, AttributeUpdateImpactRequest, CreateAttributeRequest, DeleteAttributesRequest, DeleteAttributesResultDto, UpdateAttributeRequest } from '@sagrada-familia/contracts';
import { api } from '@/lib/api';

export async function fetchAttributesApi(): Promise<AttributeDto[]> {
  const { data } = await api.get<AttributeDto[]>( '/attributes' );
  return data;
}

export async function createAttributeApi( payload: CreateAttributeRequest ): Promise<AttributeDto> {
  const { data } = await api.post<AttributeDto>( '/attributes', payload );
  return data;
}

export async function analyzeAttributeUpdateImpactApi(
  id: number,
  payload: AttributeUpdateImpactRequest
): Promise<AttributeUpdateImpactDto> {
  const { data } = await api.post<AttributeUpdateImpactDto>( `/attributes/${ id }/update-impact`, payload );
  return data;
}

export async function updateAttributeApi( id: number, payload: UpdateAttributeRequest ): Promise<AttributeDto> {
  const { data } = await api.patch<AttributeDto>( `/attributes/${ id }`, payload );
  return data;
}

export async function analyzeAttributeDeletionImpactApi(
  payload: DeleteAttributesRequest
): Promise<AttributeDeletionImpactDto> {
  const { data } = await api.post<AttributeDeletionImpactDto>( '/attributes/deletion-impact', payload );
  return data;
}

export async function deleteAttributesApi( payload: DeleteAttributesRequest ): Promise<DeleteAttributesResultDto> {
  const { data } = await api.post<DeleteAttributesResultDto>( '/attributes/bulk-delete', payload );
  return data;
}
