import type { CreateTagRequest, DeleteTagsRequest, DeleteTagsResultDto, TagDto, UpdateTagRequest } from '@sagrada-familia/contracts';
import { api } from '@/lib/api';

export async function fetchTagsApi(): Promise<TagDto[]> {
  const { data } = await api.get<TagDto[]>( '/tags' );
  return data;
}

export async function createTagApi( payload: CreateTagRequest ): Promise<TagDto> {
  const { data } = await api.post<TagDto>( '/tags', payload );
  return data;
}

export async function updateTagApi( id: number, payload: UpdateTagRequest ): Promise<TagDto> {
  const { data } = await api.patch<TagDto>( `/tags/${ id }`, payload );
  return data;
}

export async function deleteTagsApi( payload: DeleteTagsRequest ): Promise<DeleteTagsResultDto> {
  const { data } = await api.post<DeleteTagsResultDto>( '/tags/bulk-delete', payload );
  return data;
}
