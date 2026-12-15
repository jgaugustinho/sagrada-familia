import { Module } from '@nestjs/common';
import { MediaModule } from '../media/media.module.js';
import { ProductImagesService } from './product-images.service.js';
import { ProductsController } from './products.controller.js';
import { ProductsService } from './products.service.js';

@Module( {
  imports: [ MediaModule ],
  controllers: [ ProductsController ],
  providers: [ ProductsService, ProductImagesService ]
} )
export class ProductsModule { }
