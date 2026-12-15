import { PRODUCT_IMAGE_MAX_WIDTH } from '@sagrada-familia/contracts';

export const CROP_VIEWPORT_PX = 300;
export const LOW_RESOLUTION_PX = 800;
// Phone photos are often a few pixels off square; the API center-crops that difference.
const SQUARE_TOLERANCE_RATIO = 0.01;
const PREVIEW_MAX_SIDE = 400;
const PREVIEW_QUALITY = 0.85;

export interface ImageSize {
  width: number;
  height: number;
}

// The crop viewport covers this many source pixels; exporting at that size never upscales the photo.
export const computeOutputPx = ( naturalWidth: number, naturalHeight: number, cropZoom: number ): number => {
  const scale = Math.max( CROP_VIEWPORT_PX / naturalWidth, CROP_VIEWPORT_PX / naturalHeight ) * cropZoom;
  return Math.min( PRODUCT_IMAGE_MAX_WIDTH, Math.round( CROP_VIEWPORT_PX / scale ) );
};

export const isSquareEnough = ( { width, height }: ImageSize ): boolean => {
  return Math.abs( width - height ) / Math.max( width, height ) <= SQUARE_TOLERANCE_RATIO;
};

// Gallery cards show this small preview, so the browser never keeps the full-size originals decoded.
const decodeImagePreview = async ( image: Blob ): Promise<{ size: ImageSize; preview: Blob } | null> => {
  let bitmap: ImageBitmap | null = null;
  try {
    bitmap = await createImageBitmap( image );
    const scale = Math.min( 1, PREVIEW_MAX_SIDE / Math.max( bitmap.width, bitmap.height ) );
    const canvas = new OffscreenCanvas( Math.max( 1, Math.round( bitmap.width * scale ) ), Math.max( 1, Math.round( bitmap.height * scale ) ) );
    const context = canvas.getContext( '2d' );
    if ( !context ) {
      return null;
    }

    context.drawImage( bitmap, 0, 0, canvas.width, canvas.height );
    const preview = await canvas.convertToBlob( { type: 'image/webp', quality: PREVIEW_QUALITY } );
    return { size: { width: bitmap.width, height: bitmap.height }, preview };
  } catch {
    return null;
  } finally {
    bitmap?.close();
  }
};

// Serialized across all galleries so overlapping picker selections and drops never decode full-size bitmaps concurrently.
let previewDecodeQueue: Promise<unknown> = Promise.resolve();

export const readImagePreview = ( image: Blob ): Promise<{ size: ImageSize; preview: Blob } | null> => {
  const run = previewDecodeQueue.then( () => decodeImagePreview( image ) );
  previewDecodeQueue = run.catch( () => undefined );
  return run;
};

// Sources are always local blob URLs, so the canvas is never tainted by cross-origin data.
export const loadImageElement = ( sourceUrl: string ): Promise<HTMLImageElement | null> => {
  return new Promise( ( resolve ) => {
    const img = new Image();
    img.onload = () => resolve( img );
    img.onerror = () => resolve( null );
    img.src = sourceUrl;
  } );
};

export const renderSquareCrop = async (
  sourceUrl: string,
  cropZoom: number,
  cropOffsetX: number,
  cropOffsetY: number
): Promise<{ blob: Blob; sizePx: number }> => {
  const img = await loadImageElement( sourceUrl );
  if ( !img || !img.naturalWidth || !img.naturalHeight ) {
    throw new Error( 'The source image could not be loaded' );
  }

  const sizePx = computeOutputPx( img.naturalWidth, img.naturalHeight, cropZoom );
  const canvas = document.createElement( 'canvas' );
  canvas.width = sizePx;
  canvas.height = sizePx;
  const ctx = canvas.getContext( '2d' );
  if ( !ctx ) {
    throw new Error( 'Canvas 2D context is unavailable' );
  }

  // Margins stay transparent; the API flattens them onto white.
  const scale = Math.max( CROP_VIEWPORT_PX / img.naturalWidth, CROP_VIEWPORT_PX / img.naturalHeight ) * cropZoom;
  const ratio = sizePx / CROP_VIEWPORT_PX;
  const drawWidth = img.naturalWidth * scale * ratio;
  const drawHeight = img.naturalHeight * scale * ratio;
  const drawX = ( sizePx - drawWidth ) / 2 + cropOffsetX * ratio;
  const drawY = ( sizePx - drawHeight ) / 2 + cropOffsetY * ratio;

  ctx.drawImage( img, drawX, drawY, drawWidth, drawHeight );

  const blob = await new Promise<Blob | null>( ( resolve ) => canvas.toBlob( resolve, 'image/png' ) );
  if ( !blob ) {
    throw new Error( 'The cropped image could not be exported' );
  }

  return { blob, sizePx };
};
