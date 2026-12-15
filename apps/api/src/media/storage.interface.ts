import type { Readable } from 'node:stream';

export const STORAGE_PROVIDER = Symbol( 'STORAGE_PROVIDER' );

export interface StoragePutObjectInput {
  key: string;
  body: Buffer;
  contentType: string;
  cacheControl?: string;
}

export interface StorageObjectStream {
  stream: Readable;
  contentType: string;
  contentLength?: number;
}

export interface StorageProvider {
  putObject( input: StoragePutObjectInput ): Promise<void>;
  copyObject( sourceKey: string, targetKey: string ): Promise<void>;
  deleteObjects( keys: readonly string[] ): Promise<void>;
  getObjectStream( key: string ): Promise<StorageObjectStream | null>;
  objectExists( key: string ): Promise<boolean>;
  getPublicUrl( key: string ): string;
}
