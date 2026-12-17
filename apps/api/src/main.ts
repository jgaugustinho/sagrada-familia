import cookieParser from 'cookie-parser';
import { StandardSchemaValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';
import type { NestExpressApplication } from '@nestjs/platform-express';

const DEV_FALLBACK_ORIGINS = [ 'http://localhost:3000', 'http://localhost:5173' ];
const PROXY_KEEP_ALIVE_TIMEOUT_MS = 65_000;
const PROXY_HEADERS_TIMEOUT_MS = 66_000;

function parseOriginList( raw: string | undefined ): string[] {
  if ( !raw ) {
    return [];
  }

  return raw
    .split( ',' )
    .map( ( value ) => value.trim().replace( /\/+$/, '' ) )
    .filter( Boolean );
}

function resolveCorsOrigins(): string[] {
  const configured = [
    ...parseOriginList( process.env.ADMIN_ORIGIN ),
    ...parseOriginList( process.env.WEB_ORIGIN )
  ];

  if ( configured.length > 0 ) {
    return configured;
  }

  if ( process.env.NODE_ENV === 'production' ) {
    throw new Error( 'ADMIN_ORIGIN (or WEB_ORIGIN) must be set when NODE_ENV=production' );
  }

  return DEV_FALLBACK_ORIGINS;
}

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>( AppModule );

  app.set( 'trust proxy', 1 );
  app.enableShutdownHooks();
  app.use( cookieParser() );

  // Validates @Body/@Param/@Query that declare a Zod `schema`; other parameters pass through.
  app.useGlobalPipes( new StandardSchemaValidationPipe() );

  app.enableCors( {
    origin: resolveCorsOrigins(),
    credentials: true
  } );

  const httpServer = app.getHttpServer();
  httpServer.keepAliveTimeout = PROXY_KEEP_ALIVE_TIMEOUT_MS;
  httpServer.headersTimeout = PROXY_HEADERS_TIMEOUT_MS;

  const port = Number( process.env.API_PORT || process.env.PORT || 4000 );
  await app.listen( port, '0.0.0.0' );
  console.log( `\nAPI is running on: http://0.0.0.0:${ port }` );
}

bootstrap();