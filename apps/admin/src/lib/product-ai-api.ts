import { PRODUCT_AI_MAX_REFERENCE_IMAGES, type AiFieldSelection, type GenerateProductAiResponseDto } from '@sagrada-familia/contracts';
import { api } from '@/lib/api';
import type { PendingImageUpload } from '@/lib/product-editor';

// A little above the server's 50 s OpenAI timeout, so the server's error message reaches the user.
const AI_UPLOAD_TIMEOUT_MS = 65_000;
const AI_IMAGE_MAX_SIDE_PX = 900;
const AI_IMAGE_JPEG_QUALITY = 0.83;
const AI_IMAGE_CANVAS_BACKGROUND = '#ffffff';

interface AiReferenceImageSource {
  persistedId: number | null;
  pendingUpload: PendingImageUpload | null;
}

export interface GenerateProductAiSuggestionsParams {
  productName: string;
  additionalInfo: string;
  fields: AiFieldSelection;
  selectedImages: readonly AiReferenceImageSource[];
}

function computeScaledDimensions( width: number, height: number ): { targetWidth: number; targetHeight: number } {
  const longestSide = Math.max( width, height );
  if ( longestSide <= AI_IMAGE_MAX_SIDE_PX ) {
    return { targetWidth: width, targetHeight: height };
  }

  const scale = AI_IMAGE_MAX_SIDE_PX / longestSide;
  return {
    targetWidth: Math.max( 1, Math.round( width * scale ) ),
    targetHeight: Math.max( 1, Math.round( height * scale ) )
  };
}

async function downscaleBlobForAi( blob: Blob ): Promise<Blob> {
  const bitmap = await createImageBitmap( blob );
  try {
    const { targetWidth, targetHeight } = computeScaledDimensions( bitmap.width, bitmap.height );
    const canvas = new OffscreenCanvas( targetWidth, targetHeight );
    const context = canvas.getContext( '2d' );
    if ( !context ) {
      throw new Error( 'OffscreenCanvas 2D context is unavailable' );
    }

    context.fillStyle = AI_IMAGE_CANVAS_BACKGROUND;
    context.fillRect( 0, 0, targetWidth, targetHeight );
    context.drawImage( bitmap, 0, 0, targetWidth, targetHeight );

    return await canvas.convertToBlob( { type: 'image/jpeg', quality: AI_IMAGE_JPEG_QUALITY } );
  } finally {
    bitmap.close();
  }
}

export async function generateProductAiSuggestionsApi(
  params: GenerateProductAiSuggestionsParams,
  signal?: AbortSignal
): Promise<GenerateProductAiResponseDto> {
  const form = new FormData();
  form.append( 'productName', params.productName.trim() );
  form.append( 'additionalInfo', params.additionalInfo );
  form.append( 'fields', JSON.stringify( params.fields ) );

  const persistedImageIds: number[] = [];
  let uploadedFileIndex = 0;

  for ( const image of params.selectedImages.slice( 0, PRODUCT_AI_MAX_REFERENCE_IMAGES ) ) {
    if ( signal?.aborted ) {
      throw new DOMException( 'Aborted', 'AbortError' );
    }

    const localBlob = image.pendingUpload?.processed ?? image.pendingUpload?.original ?? null;
    if ( localBlob ) {
      const normalizedBlob = await downscaleBlobForAi( localBlob );
      uploadedFileIndex += 1;
      form.append( 'images', normalizedBlob, `reference-${ uploadedFileIndex }.jpg` );
    } else if ( image.persistedId !== null ) {
      persistedImageIds.push( image.persistedId );
    }
  }

  if ( persistedImageIds.length > 0 ) {
    form.append( 'persistedImageIds', JSON.stringify( persistedImageIds ) );
  }

  const { data } = await api.post<GenerateProductAiResponseDto>( '/ai/product-suggestions', form, {
    headers: { 'Content-Type': 'multipart/form-data' },
    timeout: AI_UPLOAD_TIMEOUT_MS,
    signal
  } );

  return data;
}
