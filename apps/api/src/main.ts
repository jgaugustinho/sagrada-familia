import { StandardSchemaValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import cookieParser from 'cookie-parser';
import { AppModule } from './app.module.js';

async function bootstrap() {
  const app = await NestFactory.create( AppModule );

  app.use( cookieParser() );

  // Validates @Body/@Param/@Query that declare a Zod `schema`; other parameters pass through.
  app.useGlobalPipes( new StandardSchemaValidationPipe() );

  app.enableCors( {
    origin: [ 'http://localhost:3000', process.env.ADMIN_ORIGIN || 'http://localhost:5173' ],
    credentials: true
  } );

  const port = process.env.API_PORT || 4000;
  await app.listen( port );
  console.log( `\nAPI is running on: http://localhost:${ port }` );
}

bootstrap();