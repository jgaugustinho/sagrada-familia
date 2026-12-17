import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AttributesModule } from './attributes/attributes.module.js';
import { AuthModule } from './auth/auth.module.js';
import { CategoriesModule } from './categories/categories.module.js';
import { HealthModule } from './health/health.module.js';
import { MediaModule } from './media/media.module.js';
import { PrismaModule } from './prisma/prisma.module.js';
import { ProductAiModule } from './product-ai/product-ai.module.js';
import { ProductsModule } from './products/products.module.js';
import { SettingsModule } from './settings/settings.module.js';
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
    HealthModule,
    MediaModule,
    ProductAiModule,
    ProductsModule,
    SettingsModule,
    TagsModule
  ]
} )
export class AppModule { }