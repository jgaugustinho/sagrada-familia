import { BadRequestException, Inject, Injectable, Logger } from '@nestjs/common';
import { computeProductImageWidths, normalizeImageFileSlug, pickDefaultProductImageUrl, PRODUCT_IMAGE_MIN_SOURCE_PX, type ProductImageVariantDto, type UploadedProductImageDto } from '@sagrada-familia/contracts';
import { randomBytes, randomUUID } from 'node:crypto';
import { buffer as readStreamToBuffer } from 'node:stream/consumers';
import sharp, { type Metadata } from 'sharp';
import { STORAGE_PROVIDER, type StorageObjectStream, type StorageProvider } from './storage.interface.js';
import { ORIGINALS_DIRECTORY, PROCESSED_DIRECTORY, SHORT_ID_BYTES, SHORT_ID_LENGTH } from './storage-keys.js';

const PROCESSED_IMAGE_QUALITY = 83;
const PROCESSED_IMAGE_EFFORT = 4;
const PROCESSED_IMAGE_BACKGROUND = '#ffffff';
const PROCESSED_CACHE_CONTROL = 'public, max-age=31536000, immutable';
const ORIGINAL_CACHE_CONTROL = 'private, max-age=31536000, immutable';
const MAX_PROCESSED_INPUT_PIXELS = 6000 * 6000;
const AI_REFERENCE_IMAGE_MAX_PX = 900;

interface OriginalImageFormat {
  extension: string;
  contentType: string;
}

const AVIF_FORMAT: OriginalImageFormat = { extension: 'avif', contentType: 'image/avif' };

const ORIGINAL_IMAGE_FORMATS: Record<string, OriginalImageFormat> = {
  jpeg: { extension: 'jpg', contentType: 'image/jpeg' },
  png: { extension: 'png', contentType: 'image/png' },
  webp: { extension: 'webp', contentType: 'image/webp' }
};

interface ProcessProductImageInput {
  processedBuffer: Buffer;
  originalBuffer?: Buffer;
  fileSlug?: string;
}

interface ProductImageAssetLocation {
  storagePrefix: string;
  widths: readonly number[];
  originalKey: string;
}

interface RenamedProcessedAssets {
  nextPrefix: string;
  createdKeys: string[];
  obsoleteKeys: string[];
}

export interface ClonedProductImageAssets {
  storagePrefix: string;
  originalKey: string;
  fileSlug: string;
  widths: number[];
  createdKeys: string[];
}

@Injectable()
export class ImageProcessingService {
  private readonly logger = new Logger( ImageProcessingService.name );

  constructor( @Inject( STORAGE_PROVIDER ) private readonly storage: StorageProvider ) { }

  async processAndUploadProductImage( input: ProcessProductImageInput ): Promise<UploadedProductImageDto> {
    const sourceMetadata = await this.readMetadata( input.processedBuffer, 'The processed image is not a valid image' );
    const shortestSide = Math.min( sourceMetadata.width ?? 0, sourceMetadata.height ?? 0 );
    if ( shortestSide < PRODUCT_IMAGE_MIN_SOURCE_PX ) {
      throw new BadRequestException( `The image must be at least ${ PRODUCT_IMAGE_MIN_SOURCE_PX }px on its shortest side` );
    }

    const original = input.originalBuffer
      ? { buffer: input.originalBuffer, format: await this.resolveOriginalFormat( input.originalBuffer ) }
      : null;
    const originalKey = original ? this.createOriginalKey( original.format.extension ) : null;

    const fileSlug = normalizeImageFileSlug( input.fileSlug ?? '' );
    const storagePrefix = this.createStoragePrefix( fileSlug );
    const widths = computeProductImageWidths( shortestSide );
    const processedKeys = this.buildProcessedKeys( storagePrefix, widths );
    const renderedWidths = await this.renderWidths( input.processedBuffer, widths );

    const uploads = renderedWidths.map( ( body, index ) => this.storage.putObject( {
      key: processedKeys[ index ]!,
      body,
      contentType: 'image/webp',
      cacheControl: PROCESSED_CACHE_CONTROL
    } ) );

    if ( original && originalKey ) {
      uploads.push( this.storage.putObject( {
        key: originalKey,
        body: original.buffer,
        contentType: original.format.contentType,
        cacheControl: ORIGINAL_CACHE_CONTROL
      } ) );
    }

    const failedUpload = ( await Promise.allSettled( uploads ) ).find( ( result ) => result.status === 'rejected' );
    if ( failedUpload ) {
      await this.deleteKeysBestEffort( originalKey ? [ ...processedKeys, originalKey ] : processedKeys );
      throw failedUpload.reason;
    }

    const variants = this.buildVariantsForImage( storagePrefix, widths );
    return {
      url: pickDefaultProductImageUrl( variants ),
      fileSlug,
      storagePrefix,
      originalKey,
      widths,
      variants
    };
  }

  buildVariantsForImage( storagePrefix: string, widths: readonly number[] ): ProductImageVariantDto[] {
    return widths.map( ( width ) => ( {
      width,
      url: this.storage.getPublicUrl( this.buildProcessedKey( storagePrefix, width ) )
    } ) );
  }

  buildProcessedKeys( storagePrefix: string, widths: readonly number[] ): string[] {
    return widths.map( ( width ) => this.buildProcessedKey( storagePrefix, width ) );
  }

  readFileSlugFromPrefix( storagePrefix: string ): string {
    return storagePrefix.slice( PROCESSED_DIRECTORY.length, -( SHORT_ID_LENGTH + 1 ) );
  }

  collectAssetKeys( asset: ProductImageAssetLocation ): string[] {
    return [ ...this.buildProcessedKeys( asset.storagePrefix, asset.widths ), asset.originalKey ];
  }

  async allObjectsExist( keys: readonly string[] ): Promise<boolean> {
    const existence = await Promise.all( keys.map( ( key ) => this.storage.objectExists( key ) ) );
    return existence.every( Boolean );
  }

  async renameProcessedAssets( oldPrefix: string, widths: readonly number[], nextFileSlug: string ): Promise<RenamedProcessedAssets> {
    const nextPrefix = this.createStoragePrefix( normalizeImageFileSlug( nextFileSlug ) );
    const obsoleteKeys = this.buildProcessedKeys( oldPrefix, widths );
    const createdKeys = this.buildProcessedKeys( nextPrefix, widths );

    await this.copyAll( obsoleteKeys, createdKeys );

    return { nextPrefix, createdKeys, obsoleteKeys };
  }

  async cloneProductImageAssets( source: ProductImageAssetLocation & { fileSlug: string } ): Promise<ClonedProductImageAssets> {
    const fileSlug = normalizeImageFileSlug( source.fileSlug );
    const storagePrefix = this.createStoragePrefix( fileSlug );
    const originalKey = this.createOriginalKey( source.originalKey.slice( source.originalKey.lastIndexOf( '.' ) + 1 ) );
    const createdKeys = [ ...this.buildProcessedKeys( storagePrefix, source.widths ), originalKey ];

    await this.copyAll( this.collectAssetKeys( source ), createdKeys );

    return { storagePrefix, originalKey, fileSlug, widths: [ ...source.widths ], createdKeys };
  }

  async deleteKeysBestEffort( keys: readonly string[] ): Promise<void> {
    const uniqueKeys = [ ...new Set( keys.filter( ( key ) => key.length > 0 ) ) ];
    if ( uniqueKeys.length === 0 ) {
      return;
    }

    try {
      await this.storage.deleteObjects( uniqueKeys );
    } catch ( error ) {
      this.logger.warn( `Could not delete ${ uniqueKeys.length } storage object(s): ${ error instanceof Error ? error.message : String( error ) }` );
    }
  }

  getOriginalStream( originalKey: string ): Promise<StorageObjectStream | null> {
    return this.storage.getObjectStream( originalKey );
  }

  async readProcessedImageBuffer( storagePrefix: string, widths: readonly number[] ): Promise<Buffer | null> {
    if ( widths.length === 0 ) {
      return null;
    }

    const sortedWidths = [ ...widths ].sort( ( a, b ) => a - b );
    const selectedWidth = sortedWidths.filter( ( width ) => width <= AI_REFERENCE_IMAGE_MAX_PX ).at( -1 ) ?? sortedWidths[ 0 ]!;
    const object = await this.storage.getObjectStream( this.buildProcessedKey( storagePrefix, selectedWidth ) );

    return object ? readStreamToBuffer( object.stream ) : null;
  }

  // Throws sharp's error as is: the caller knows whether the image came from the user or from storage.
  async normalizeImageForAi( buffer: Buffer ): Promise<string> {
    const normalized = await sharp( buffer, { limitInputPixels: MAX_PROCESSED_INPUT_PIXELS } )
      .rotate()
      .flatten( { background: PROCESSED_IMAGE_BACKGROUND } )
      .resize( AI_REFERENCE_IMAGE_MAX_PX, AI_REFERENCE_IMAGE_MAX_PX, { fit: 'inside', withoutEnlargement: true } )
      .jpeg( { quality: PROCESSED_IMAGE_QUALITY } )
      .toBuffer();

    return `data:image/jpeg;base64,${ normalized.toString( 'base64' ) }`;
  }

  private createStoragePrefix( fileSlug: string ): string {
    return `${ PROCESSED_DIRECTORY }${ fileSlug }-${ randomBytes( SHORT_ID_BYTES ).toString( 'hex' ) }`;
  }

  private createOriginalKey( extension: string ): string {
    return `${ ORIGINALS_DIRECTORY }${ randomUUID() }.${ extension }`;
  }

  private buildProcessedKey( storagePrefix: string, width: number ): string {
    return `${ storagePrefix }-${ width }.webp`;
  }

  private async readMetadata( buffer: Buffer, invalidMessage: string ): Promise<Metadata> {
    try {
      return await sharp( buffer ).metadata();
    } catch {
      throw new BadRequestException( invalidMessage );
    }
  }

  private async resolveOriginalFormat( originalBuffer: Buffer ): Promise<OriginalImageFormat> {
    const metadata = await this.readMetadata( originalBuffer, 'The original file is not a valid image' );
    const isAvif = metadata.format === 'heif' && metadata.compression === 'av1';
    const format = isAvif ? AVIF_FORMAT : ORIGINAL_IMAGE_FORMATS[ metadata.format ?? '' ];
    if ( !format ) {
      throw new BadRequestException( 'The original image format is not supported' );
    }

    return format;
  }

  // Decodes the source once at the largest width so smaller widths never re-decode the full upload.
  private async renderWidths( source: Buffer, widths: readonly number[] ): Promise<Buffer[]> {
    const largestWidth = widths.at( -1 )!;

    try {
      const base = await sharp( source, { limitInputPixels: MAX_PROCESSED_INPUT_PIXELS } )
        .rotate()
        .flatten( { background: PROCESSED_IMAGE_BACKGROUND } )
        .resize( largestWidth, largestWidth, { fit: 'cover', withoutEnlargement: true } )
        .raw()
        .toBuffer( { resolveWithObject: true } );
      const rawInput = { raw: { width: base.info.width, height: base.info.height, channels: base.info.channels } };

      return await Promise.all( widths.map( ( width ) => sharp( base.data, rawInput )
        .resize( width, width )
        .webp( { quality: PROCESSED_IMAGE_QUALITY, effort: PROCESSED_IMAGE_EFFORT } )
        .toBuffer() ) );
    } catch {
      throw new BadRequestException( 'The image could not be processed' );
    }
  }

  private async copyAll( sourceKeys: readonly string[], targetKeys: readonly string[] ): Promise<void> {
    const copies = sourceKeys.map( ( sourceKey, index ) => this.storage.copyObject( sourceKey, targetKeys[ index ]! ) );
    const failedCopy = ( await Promise.allSettled( copies ) ).find( ( result ) => result.status === 'rejected' );
    if ( failedCopy ) {
      await this.deleteKeysBestEffort( targetKeys );
      throw failedCopy.reason;
    }
  }
}
