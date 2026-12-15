import axios from 'axios';
import { PRODUCT_IMAGE_MAX_FILE_SIZE_BYTES, PRODUCT_IMAGE_MIN_SOURCE_PX, type UploadedProductImageDto } from '@sagrada-familia/contracts';
import { cleanupStagedImageApi, uploadProductImageApi, type UploadProductImageParams } from '@/lib/media-api';
import type { PendingImageUpload, ProductEditorImageItem } from '@/lib/product-editor';
import { renderSquareCrop } from '@/lib/square-crop';

export type StagedImages = Map<string, UploadedProductImageDto>;

type StagingProgressHandler =( done: number, total: number ) => void;

const MAX_UPLOAD_ATTEMPTS = 3;
const RETRY_DELAY_MS = 1_000;

export class ImageUploadError extends Error {
  readonly imageId: string;

  constructor( imageId: string, reason: string, cause: unknown ) {
    super( reason, { cause } );
    this.name = 'ImageUploadError';
    this.imageId = imageId;
  }
}

// Network drops and server errors may succeed on a new attempt; rejections and timeouts would only repeat.
const isTransientError = ( error: unknown ): boolean => {
  if ( !axios.isAxiosError( error ) || error.code === 'ECONNABORTED' ) {
    return false;
  }

  return !error.response || error.response.status >= 500;
};

const uploadWithRetry = async ( params: UploadProductImageParams ): Promise<UploadedProductImageDto> => {
  for ( let attempt = 1; ; attempt += 1 ) {
    try {
      return await uploadProductImageApi( params );
    } catch ( error ) {
      if ( attempt >= MAX_UPLOAD_ATTEMPTS || !isTransientError( error ) ) {
        throw error;
      }

      await new Promise( ( resolve ) => setTimeout( resolve, RETRY_DELAY_MS * attempt ) );
    }
  }
};

const describeUploadFailure = ( error: unknown ): string => {
  if ( !axios.isAxiosError( error ) ) {
    return 'Não foi possível processar a foto neste navegador.';
  }

  switch ( error.response?.status ) {
    case undefined:
      return 'A conexão falhou durante o envio.';
    case 400:
      return `O servidor recusou a foto. Confira se é uma imagem válida, com pelo menos ${ PRODUCT_IMAGE_MIN_SOURCE_PX } px.`;
    case 413:
      return `O arquivo é grande demais (máximo de ${ PRODUCT_IMAGE_MAX_FILE_SIZE_BYTES / ( 1024 * 1024 ) } MB).`;
    default:
      return 'O servidor não conseguiu processar a foto.';
  }
};

const AMBIGUOUS_RESPONSE_STATUSES = new Set( [ 408, 502, 504, 524 ] );

// A definitive response means the API rejected the save; timeouts, network drops, and gateway timeouts leave it unknown.
export const isDefinitiveApiError = ( error: unknown ): boolean => {
  if ( !axios.isAxiosError( error ) || !error.response ) {
    return false;
  }

  return !AMBIGUOUS_RESPONSE_STATUSES.has( error.response.status );
};

export const cleanupStagedImages = async ( staged: StagedImages ): Promise<void> => {
  await Promise.allSettled( [ ...staged.values() ].map( ( image ) => cleanupStagedImageApi( {
    storagePrefix: image.storagePrefix,
    widths: image.widths,
    originalKey: image.originalKey
  } ) ) );
};

// Raw square photos were never opened in the cropper, so their centered 1:1 crop is generated here.
const resolveProcessedImage = async ( { processed, original }: PendingImageUpload ): Promise<Blob> => {
  if ( processed ) {
    return processed;
  }

  if ( !original ) {
    throw new Error( 'A raw image has no original file to crop' );
  }

  const sourceUrl = URL.createObjectURL( original );
  try {
    return ( await renderSquareCrop( sourceUrl, 1, 0, 0 ) ).blob;
  } finally {
    URL.revokeObjectURL( sourceUrl );
  }
};

export const stagePendingImages = async (
  images: readonly ProductEditorImageItem[],
  onProgress: StagingProgressHandler
): Promise<StagedImages> => {
  const pendingImages = images.filter( ( image ) => image.pendingUpload !== null );
  const staged: StagedImages = new Map();
  onProgress( 0, pendingImages.length );

  try {
    for ( const image of pendingImages ) {
      const pendingUpload = image.pendingUpload!;
      try {
        const processed = await resolveProcessedImage( pendingUpload );
        staged.set( image.id, await uploadWithRetry( { processed, original: pendingUpload.original, fileSlug: image.fileSlug } ) );
      } catch ( error ) {
        throw new ImageUploadError( image.id, describeUploadFailure( error ), error );
      }
      onProgress( staged.size, pendingImages.length );
    }
  } catch ( error ) {
    // Finished uploads are not referenced by any save request yet, so they are always safe to remove.
    await cleanupStagedImages( staged );
    throw error;
  }

  return staged;
};
