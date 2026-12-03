import { Global, Module } from '@nestjs/common';
import { PrismaService } from './prisma.service.js';

// @Global() makes PrismaService injectable everywhere without importing PrismaModule in each feature module.
@Global()
@Module( {
  providers: [ PrismaService ],
  exports: [ PrismaService ]
} )
  
export class PrismaModule { }
