import { BadRequestException, ConflictException, Injectable, NotFoundException, StreamableFile } from '@nestjs/common';
import { or } from '@prisma/orm-postgres/orm-client';
import { normalizeImageFileSlug, type ProductImageInput } from '@sagrada-familia/contracts';
import { ImageProcessingService, type ClonedProductImageAssets } from '../media/image-processing.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { ProductImageVariantsResolver } from './products.helpers.js';

type PrismaOrm = PrismaService[ 'db' ][ 'orm' ];

interface StoredImageRow {
  id: number;
  variantId: number | null;
  storagePrefix: string;
  originalKey: string;
  fileSlug: string;
  isFileSlugManual: boolean;
  alt: string;
  isAltManual: boolean;
  widths: readonly number[];
  position: number;
}

interface MatchedImageInput {
  input: ProductImageInput;
  existing: StoredImageRow | null;
}

interface PreparedImage extends MatchedImageInput {
  storagePrefix: string;
  originalKey: string;
  fileSlug: string;
  widths: number[];
  createdKeys: string[];
  obsoleteKeys: string[];
}

interface PreparedImageChanges {
  images: PreparedImage[];
  removedIds: number[];
  existingSnapshot: StoredImageRow[];
  createdKeys: string[];
  obsoleteKeys: string[];
}

export interface ProductVariantReferences {
  variantIdByClientKey: ReadonlyMap<string, number>;
  validVariantIds: ReadonlySet<number>;
}

interface DuplicatedImageAssets {
  sourceProductId: number;
  entries: { source: StoredImageRow; assets: ClonedProductImageAssets }[];
  createdKeys: string[];
}

function fingerprintImageRow( row: Pick<StoredImageRow, 'id' | 'storagePrefix' | 'originalKey'> ): string {
  return `${ row.id }:${ row.storagePrefix }:${ row.originalKey }`;
}

@Injectable()
export class ProductImagesService {
  readonly resolveVariants: ProductImageVariantsResolver = ( storagePrefix, widths ) => (
    this.assets.buildVariantsForImage( storagePrefix, widths )
  );

  constructor(
    private readonly prisma: PrismaService,
    private readonly assets: ImageProcessingService
  ) { }

  async prepareChanges( productId: number | null, incoming: readonly ProductImageInput[] ): Promise<PreparedImageChanges> {
    const existingRows = productId === null
      ? []
      : await this.prisma.db.orm.public.ProductImage.where( { productId } ).all();
    const existingById = new Map( existingRows.map( ( row ) => [ row.id, row ] ) );
    const matches = incoming.map( ( input ) => this.matchExistingImage( input, existingById ) );

    await this.assertFilesAreFree( matches );

    const images: PreparedImage[] = [];
    try {
      for ( const match of matches ) {
        images.push( await this.prepareImage( match ) );
      }
    } catch ( error ) {
      await this.assets.deleteKeysBestEffort( images.flatMap( ( image ) => image.createdKeys ) );
      throw error;
    }

    const keptIds = new Set( matches.flatMap( ( { existing } ) => ( existing ? [ existing.id ] : [] ) ) );
    const removedRows = existingRows.filter( ( row ) => !keptIds.has( row.id ) );

    return {
      images,
      removedIds: removedRows.map( ( row ) => row.id ),
      existingSnapshot: existingRows,
      createdKeys: images.flatMap( ( image ) => image.createdKeys ),
      obsoleteKeys: [
        ...images.flatMap( ( image ) => image.obsoleteKeys ),
        ...removedRows.flatMap( ( row ) => this.assets.collectAssetKeys( row ) )
      ]
    };
  }

  async syncProductImages(
    orm: PrismaOrm,
    productId: number,
    changes: PreparedImageChanges,
    references: ProductVariantReferences
  ): Promise<void> {
    const currentRows = await orm.public.ProductImage
      .where( { productId } )
      .select( 'id', 'storagePrefix', 'originalKey' )
      .all();
    this.assertSnapshotUnchanged( currentRows, changes.existingSnapshot );

    if ( changes.removedIds.length > 0 ) {
      await orm.public.ProductImage
        .where( ( img ) => img.id.in( changes.removedIds ) )
        .deleteAll();
    }

    for ( const [ position, image ] of changes.images.entries() ) {
      const data = {
        variantId: this.resolveVariantId( image.input, references ),
        storagePrefix: image.storagePrefix,
        originalKey: image.originalKey,
        fileSlug: image.fileSlug,
        isFileSlugManual: image.input.isFileSlugManual,
        alt: image.input.alt,
        isAltManual: image.input.isAltManual,
        widths: image.widths,
        position
      };

      if ( image.existing ) {
        await orm.public.ProductImage.where( { id: image.existing.id } ).update( data );
      } else {
        await orm.public.ProductImage.create( { productId, ...data } );
      }
    }
  }

  async cloneAssetsForDuplicate( sourceProductId: number ): Promise<DuplicatedImageAssets> {
    const sourceRows = await this.prisma.db.orm.public.ProductImage
      .where( { productId: sourceProductId } )
      .orderBy( [ ( item ) => item.position.asc(), ( item ) => item.id.asc() ] )
      .all();

    const entries: DuplicatedImageAssets[ 'entries' ] = [];
    try {
      for ( const row of sourceRows ) {
        entries.push( { source: row, assets: await this.assets.cloneProductImageAssets( row ) } );
      }
    } catch ( error ) {
      await this.assets.deleteKeysBestEffort( entries.flatMap( ( entry ) => entry.assets.createdKeys ) );
      throw error;
    }

    return { sourceProductId, entries, createdKeys: entries.flatMap( ( entry ) => entry.assets.createdKeys ) };
  }

  async insertDuplicatedImages(
    orm: PrismaOrm,
    duplicatedProductId: number,
    duplicated: DuplicatedImageAssets,
    variantIdMap: ReadonlyMap<number, number>
  ): Promise<void> {
    const currentRows = await orm.public.ProductImage
      .where( { productId: duplicated.sourceProductId } )
      .select( 'id', 'storagePrefix', 'originalKey' )
      .all();
    this.assertSnapshotUnchanged( currentRows, duplicated.entries.map( ( entry ) => entry.source ) );

    for ( const { source, assets } of duplicated.entries ) {
      await orm.public.ProductImage.create( {
        productId: duplicatedProductId,
        variantId: source.variantId !== null ? ( variantIdMap.get( source.variantId ) ?? null ) : null,
        storagePrefix: assets.storagePrefix,
        originalKey: assets.originalKey,
        fileSlug: assets.fileSlug,
        isFileSlugManual: source.isFileSlugManual,
        alt: source.alt,
        isAltManual: source.isAltManual,
        widths: assets.widths,
        position: source.position
      } );
    }
  }

  async collectAssetKeys( orm: PrismaOrm, productIds: readonly number[] ): Promise<string[]> {
    if ( productIds.length === 0 ) {
      return [];
    }

    const rows = await orm.public.ProductImage
      .where( ( img ) => img.productId.in( [ ...productIds ] ) )
      .all();

    return rows.flatMap( ( row ) => this.assets.collectAssetKeys( row ) );
  }

  async collectVariantAssetKeys( orm: PrismaOrm, variantIds: readonly number[] ): Promise<string[]> {
    const rows = await orm.public.ProductImage
      .where( ( img ) => img.variantId.in( [ ...variantIds ] ) )
      .all();

    return rows.flatMap( ( row ) => this.assets.collectAssetKeys( row ) );
  }

  deleteAssets( keys: readonly string[] ): Promise<void> {
    return this.assets.deleteKeysBestEffort( keys );
  }

  async getOriginalStream( imageId: number ): Promise<StreamableFile> {
    const image = await this.prisma.db.orm.public.ProductImage
      .where( { id: imageId } )
      .select( 'originalKey' )
      .first();
    if ( !image ) {
      throw new NotFoundException( 'Image not found' );
    }

    const original = await this.assets.getOriginalStream( image.originalKey );
    if ( !original ) {
      throw new NotFoundException( 'Original image file not found' );
    }

    return new StreamableFile( original.stream, {
      type: original.contentType,
      length: original.contentLength,
      disposition: 'inline'
    } );
  }

  private matchExistingImage( input: ProductImageInput, existingById: ReadonlyMap<number, StoredImageRow> ): MatchedImageInput {
    if ( input.id === undefined ) {
      return { input, existing: null };
    }

    const existing = existingById.get( input.id );
    if ( !existing ) {
      throw new BadRequestException( `Image ${ input.id } does not belong to this product` );
    }

    return { input, existing };
  }

  private async assertFilesAreFree( matches: readonly MatchedImageInput[] ): Promise<void> {
    const newPrefixes = matches
      .filter( ( { input, existing } ) => input.storagePrefix !== existing?.storagePrefix )
      .map( ( { input } ) => input.storagePrefix );
    const newOriginalKeys = matches.flatMap( ( { input, existing } ) => (
      input.originalKey !== undefined && input.originalKey !== existing?.originalKey ? [ input.originalKey ] : []
    ) );

    if ( newPrefixes.length === 0 && newOriginalKeys.length === 0 ) {
      return;
    }

    const taken = await this.prisma.db.orm.public.ProductImage
      .where( ( img ) => or(
        ...( newPrefixes.length > 0 ? [ img.storagePrefix.in( newPrefixes ) ] : [] ),
        ...( newOriginalKeys.length > 0 ? [ img.originalKey.in( newOriginalKeys ) ] : [] )
      ) )
      .select( 'id' )
      .first();

    if ( taken ) {
      throw new ConflictException( 'One or more image files are already used by another image' );
    }
  }

  private async prepareImage( { input, existing }: MatchedImageInput ): Promise<PreparedImage> {
    const keptWidths = existing !== null && existing.storagePrefix === input.storagePrefix ? existing.widths : null;
    const widths = [ ...( keptWidths ?? input.widths ) ];
    const fileSlug = normalizeImageFileSlug( input.fileSlug );
    // The schema already requires originalKey for new images; this narrows the type.
    const originalKey = input.originalKey ?? existing?.originalKey;
    if ( originalKey === undefined ) {
      throw new BadRequestException( 'New images require an original file key' );
    }
    const isNewOriginal = originalKey !== existing?.originalKey;

    const uploadedKeys = [
      ...( keptWidths === null ? this.assets.buildProcessedKeys( input.storagePrefix, widths ) : [] ),
      ...( isNewOriginal ? [ originalKey ] : [] )
    ];
    if ( !( await this.assets.allObjectsExist( uploadedKeys ) ) ) {
      throw new BadRequestException( 'Uploaded image files were not found for the given storage prefix and widths' );
    }

    const obsoleteKeys = existing === null ? [] : [
      ...( keptWidths === null ? this.assets.buildProcessedKeys( existing.storagePrefix, existing.widths ) : [] ),
      ...( isNewOriginal ? [ existing.originalKey ] : [] )
    ];

    if ( this.assets.readFileSlugFromPrefix( input.storagePrefix ) === fileSlug ) {
      return { input, existing, storagePrefix: input.storagePrefix, originalKey, fileSlug, widths, createdKeys: [], obsoleteKeys };
    }

    const renamed = await this.assets.renameProcessedAssets( input.storagePrefix, widths, fileSlug );
    return {
      input,
      existing,
      storagePrefix: renamed.nextPrefix,
      originalKey,
      fileSlug,
      widths,
      createdKeys: renamed.createdKeys,
      obsoleteKeys: [ ...obsoleteKeys, ...renamed.obsoleteKeys ]
    };
  }

  private resolveVariantId( input: ProductImageInput, references: ProductVariantReferences ): number | null {
    const idFromClientKey = input.variantClientKey ? references.variantIdByClientKey.get( input.variantClientKey ) : undefined;
    if ( idFromClientKey !== undefined ) {
      return idFromClientKey;
    }

    const persistedId = input.variantId ?? null;
    return persistedId !== null && references.validVariantIds.has( persistedId ) ? persistedId : null;
  }

  private assertSnapshotUnchanged(
    currentRows: readonly Pick<StoredImageRow, 'id' | 'storagePrefix' | 'originalKey'>[],
    plannedRows: readonly Pick<StoredImageRow, 'id' | 'storagePrefix' | 'originalKey'>[]
  ): void {
    const current = currentRows.map( fingerprintImageRow ).sort();
    const planned = plannedRows.map( fingerprintImageRow ).sort();
    const isUnchanged = current.length === planned.length && current.every( ( fingerprint, index ) => fingerprint === planned[ index ] );

    if ( !isUnchanged ) {
      throw new ConflictException( 'The product images were changed by another request. Reload the product and try again.' );
    }
  }
}
