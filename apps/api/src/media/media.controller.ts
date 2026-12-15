import { Body, Controller, HttpCode, Post, UploadedFiles, UseInterceptors } from '@nestjs/common';
import { FileFieldsInterceptor } from '@nestjs/platform-express';
import { PRODUCT_IMAGE_MAX_FILE_SIZE_BYTES, type UploadedProductImageDto } from '@sagrada-familia/contracts';
import { cleanupStagedImageSchema, uploadProductImageBodySchema, type CleanupStagedImageInput, type UploadProductImageBodyInput } from './media.schemas.js';
import { MediaService, type UploadedProductImageFiles } from './media.service.js';

const PRODUCT_IMAGE_FIELDS = [
  { name: 'processed', maxCount: 1 },
  { name: 'original', maxCount: 1 }
];

const PRODUCT_IMAGE_UPLOAD_LIMITS = {
  fileSize: PRODUCT_IMAGE_MAX_FILE_SIZE_BYTES,
  files: 2,
  fields: 1,
  fieldSize: 4 * 1024,
  parts: 3
};

@Controller( 'media' )
export class MediaController {
  constructor( private readonly media: MediaService ) { }

  @Post( 'product-images' )
  @HttpCode( 201 )
  @UseInterceptors( FileFieldsInterceptor( PRODUCT_IMAGE_FIELDS, { limits: PRODUCT_IMAGE_UPLOAD_LIMITS } ) )
  uploadProductImage(
    @UploadedFiles() files: UploadedProductImageFiles | undefined,
    @Body( { schema: uploadProductImageBodySchema } ) body: UploadProductImageBodyInput
  ): Promise<UploadedProductImageDto> {
    return this.media.uploadProductImage( files, body.fileSlug );
  }

  @Post( 'product-images/cleanup-staging' )
  @HttpCode( 204 )
  cleanupStagedImage(
    @Body( { schema: cleanupStagedImageSchema } ) body: CleanupStagedImageInput
  ): Promise<void> {
    return this.media.cleanupStagedImage( body );
  }
}
