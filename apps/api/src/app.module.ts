import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AttributesModule } from './attributes/attributes.module.js';
import { AuthModule } from './auth/auth.module.js';
import { CategoriesModule } from './categories/categories.module.js';
import { MediaModule } from './media/media.module.js';
import { PrismaModule } from './prisma/prisma.module.js';
import { ProductsModule } from './products/products.module.js';
import { TagsModule } from './tags/tags.module.js';

@Module( {
  imports: [
    ConfigModule.forRoot( {
      isGlobal: true,
      envFilePath: '../../.env'
    } ),
    PrismaModule,
    AuthModule,
    AttributesModule,
    CategoriesModule,
    MediaModule,
    ProductsModule,
    TagsModule
  ]
} )
export class AppModule { }