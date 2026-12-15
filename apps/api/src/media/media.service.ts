import { BadRequestException, Injectable } from '@nestjs/common';
import { or } from '@prisma/orm-postgres/orm-client';
import type { UploadedProductImageDto } from '@sagrada-familia/contracts';
import { PrismaService } from '../prisma/prisma.service.js';
import { ImageProcessingService } from './image-processing.service.js';
import type { CleanupStagedImageInput } from './media.schemas.js';

interface UploadedFile {
  buffer: Buffer;
}

export interface UploadedProductImageFiles {
  processed?: UploadedFile[];
  original?: UploadedFile[];
}

@Injectable()
export class MediaService {
  constructor(
    private readonly assets: ImageProcessingService,
    private readonly prisma: PrismaService
  ) { }

  uploadProductImage( files: UploadedProductImageFiles | undefined, fileSlug: string | undefined ): Promise<UploadedProductImageDto> {
    const processed = files?.processed?.[ 0 ];
    if ( !processed ) {
      throw new BadRequestException( 'The processed image file is required' );
    }

    return this.assets.processAndUploadProductImage( {
      processedBuffer: processed.buffer,
      originalBuffer: files?.original?.[ 0 ]?.buffer,
      fileSlug
    } );
  }

  async cleanupStagedImage( input: CleanupStagedImageInput ): Promise<void> {
    const originalKey = input.originalKey ?? null;

    const referencingImage = await this.prisma.db.orm.public.ProductImage
      .where( ( image ) => or(
        image.storagePrefix.eq( input.storagePrefix ),
        ...( originalKey ? [ image.originalKey.eq( originalKey ) ] : [] )
      ) )
      .select( 'id' )
      .first();

    if ( referencingImage ) {
      return;
    }

    const keys = this.assets.buildProcessedKeys( input.storagePrefix, input.widths );
    await this.assets.deleteKeysBestEffort( originalKey ? [ ...keys, originalKey ] : keys );
  }
}
