import { Module } from '@nestjs/common';
import { CategoriesModule } from '../categories/categories.module.js';
import { MediaModule } from '../media/media.module.js';
import { SettingsModule } from '../settings/settings.module.js';
import { ProductAiController } from './product-ai.controller.js';
import { ProductAiService } from './product-ai.service.js';

@Module( {
  imports: [ CategoriesModule, MediaModule, SettingsModule ],
  controllers: [ ProductAiController ],
  providers: [ ProductAiService ]
} )
export class ProductAiModule { }
