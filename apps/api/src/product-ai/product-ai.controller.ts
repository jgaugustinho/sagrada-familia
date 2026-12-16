import { Body, Controller, HttpCode, Post, Res, UploadedFiles, UseInterceptors } from '@nestjs/common';
import { FilesInterceptor } from '@nestjs/platform-express';
import { PRODUCT_AI_MAX_REFERENCE_IMAGES, PRODUCT_IMAGE_MAX_FILE_SIZE_BYTES, type GenerateProductAiResponseDto } from '@sagrada-familia/contracts';
import type { Response } from 'express';
import { generateProductAiBodySchema, type GenerateProductAiBodyInput } from './product-ai.schemas.js';
import { ProductAiService, type UploadedAiImageFile } from './product-ai.service.js';

const AI_UPLOAD_LIMITS = {
  fileSize: PRODUCT_IMAGE_MAX_FILE_SIZE_BYTES,
  files: PRODUCT_AI_MAX_REFERENCE_IMAGES,
  fields: 10,
  fieldSize: 32 * 1024,
  parts: 15
};

@Controller( 'ai' )
export class ProductAiController {
  constructor( private readonly productAi: ProductAiService ) { }

  @Post( 'product-suggestions' )
  @HttpCode( 200 )
  @UseInterceptors( FilesInterceptor( 'images', PRODUCT_AI_MAX_REFERENCE_IMAGES, { limits: AI_UPLOAD_LIMITS } ) )
  generateProductSuggestions(
    @UploadedFiles() files: UploadedAiImageFile[] | undefined,
    @Body( { schema: generateProductAiBodySchema } ) body: GenerateProductAiBodyInput,
    @Res( { passthrough: true } ) res: Response
  ): Promise<GenerateProductAiResponseDto> {
    // Stops the OpenAI call when the admin cancels or closes the dialog, so nobody pays for an unread answer.
    const disconnect = new AbortController();
    res.on( 'close', () => {
      if ( !res.writableFinished ) {
        disconnect.abort();
      }
    } );

    return this.productAi.generateSuggestions( body, files ?? [], disconnect.signal );
  }
}
