import { Module } from '@nestjs/common';
import { ImageProcessingService } from './image-processing.service.js';
import { MediaController } from './media.controller.js';
import { MediaService } from './media.service.js';
import { R2StorageProvider } from './r2-storage.provider.js';
import { STORAGE_PROVIDER } from './storage.interface.js';

@Module( {
  controllers: [ MediaController ],
  providers: [
    { provide: STORAGE_PROVIDER, useClass: R2StorageProvider },
    ImageProcessingService,
    MediaService
  ],
  exports: [ ImageProcessingService ]
} )
export class MediaModule { }
