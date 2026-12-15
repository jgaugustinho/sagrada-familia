import { CopyObjectCommand, DeleteObjectsCommand, GetObjectCommand, HeadObjectCommand, PutObjectCommand, S3Client, S3ServiceException } from '@aws-sdk/client-s3';
import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Readable } from 'node:stream';
import type { StorageObjectStream, StoragePutObjectInput, StorageProvider } from './storage.interface.js';

const DELETE_BATCH_SIZE = 1000;
const MISSING_OBJECT_ERROR_NAMES = new Set( [ 'NoSuchKey', 'NotFound' ] );

function isMissingObjectError( error: unknown ): boolean {
  return error instanceof S3ServiceException && ( MISSING_OBJECT_ERROR_NAMES.has( error.name ) || error.$metadata.httpStatusCode === 404 );
}

@Injectable()
export class R2StorageProvider implements StorageProvider {
  private readonly client: S3Client;
  private readonly bucket: string;
  private readonly publicBaseUrl: string;

  constructor( config: ConfigService ) {
    this.bucket = config.getOrThrow<string>( 'R2_BUCKET' );
    this.publicBaseUrl = config.getOrThrow<string>( 'R2_PUBLIC_URL' ).replace( /\/+$/, '' );
    this.client = new S3Client( {
      region: 'auto',
      endpoint: config.getOrThrow<string>( 'R2_ENDPOINT' ),
      credentials: {
        accessKeyId: config.getOrThrow<string>( 'R2_ACCESS_KEY_ID' ),
        secretAccessKey: config.getOrThrow<string>( 'R2_SECRET_ACCESS_KEY' )
      },
      requestChecksumCalculation: 'WHEN_REQUIRED',
      responseChecksumValidation: 'WHEN_REQUIRED'
    } );
  }

  async putObject( input: StoragePutObjectInput ): Promise<void> {
    await this.client.send( new PutObjectCommand( {
      Bucket: this.bucket,
      Key: input.key,
      Body: input.body,
      ContentType: input.contentType,
      CacheControl: input.cacheControl
    } ) );
  }

  async copyObject( sourceKey: string, targetKey: string ): Promise<void> {
    const encodedSourceKey = sourceKey.split( '/' ).map( encodeURIComponent ).join( '/' );

    await this.client.send( new CopyObjectCommand( {
      Bucket: this.bucket,
      CopySource: `${ this.bucket }/${ encodedSourceKey }`,
      Key: targetKey
    } ) );
  }

  async deleteObjects( keys: readonly string[] ): Promise<void> {
    for ( let offset = 0; offset < keys.length; offset += DELETE_BATCH_SIZE ) {
      const batch = keys.slice( offset, offset + DELETE_BATCH_SIZE );
      const result = await this.client.send( new DeleteObjectsCommand( {
        Bucket: this.bucket,
        Delete: { Objects: batch.map( ( key ) => ( { Key: key } ) ), Quiet: true }
      } ) );

      if ( result.Errors && result.Errors.length > 0 ) {
        const failedKeys = result.Errors.map( ( error ) => error.Key ).join( ', ' );
        throw new Error( `Failed to delete storage objects: ${ failedKeys }` );
      }
    }
  }

  async getObjectStream( key: string ): Promise<StorageObjectStream | null> {
    try {
      const result = await this.client.send( new GetObjectCommand( { Bucket: this.bucket, Key: key } ) );
      if ( !result.Body ) {
        return null;
      }

      return {
        stream: result.Body as Readable,
        contentType: result.ContentType ?? 'application/octet-stream',
        contentLength: result.ContentLength
      };
    } catch ( error ) {
      if ( isMissingObjectError( error ) ) {
        return null;
      }
      throw error;
    }
  }

  async objectExists( key: string ): Promise<boolean> {
    try {
      await this.client.send( new HeadObjectCommand( { Bucket: this.bucket, Key: key } ) );
      return true;
    } catch ( error ) {
      if ( isMissingObjectError( error ) ) {
        return false;
      }
      throw error;
    }
  }

  getPublicUrl( key: string ): string {
    return `${ this.publicBaseUrl }/${ key }`;
  }
}
