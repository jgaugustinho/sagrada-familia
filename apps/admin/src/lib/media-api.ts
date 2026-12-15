import type { UploadedProductImageDto } from '@sagrada-familia/contracts';
import { api } from '@/lib/api';

const IMAGE_TRANSFER_TIMEOUT_MS = 120_000;

export interface UploadProductImageParams {
  processed: Blob;
  original: File | null;
  fileSlug: string;
}

export interface CleanupStagedImageParams {
  storagePrefix: string;
  widths: number[];
  originalKey: string | null;
}

export async function uploadProductImageApi( params: UploadProductImageParams ): Promise<UploadedProductImageDto> {
  const form = new FormData();
  form.append( 'processed', params.processed, 'processed.png' );
  if ( params.original ) {
    form.append( 'original', params.original, params.original.name );
  }
  form.append( 'fileSlug', params.fileSlug );

  const { data } = await api.post<UploadedProductImageDto>( '/media/product-images', form, {
    headers: { 'Content-Type': 'multipart/form-data' },
    timeout: IMAGE_TRANSFER_TIMEOUT_MS
  } );
  return data;
}

export async function cleanupStagedImageApi( params: CleanupStagedImageParams ): Promise<void> {
  await api.post( '/media/product-images/cleanup-staging', params );
}

export async function fetchProductImageOriginalApi( imageId: number ): Promise<Blob> {
  const { data } = await api.get<Blob>( `/products/images/${ imageId }/original`, {
    responseType: 'blob',
    timeout: IMAGE_TRANSFER_TIMEOUT_MS
  } );
  return data;
}
