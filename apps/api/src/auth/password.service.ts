import { Injectable } from '@nestjs/common';
import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto';

// scrypt cost parameters: N = CPU/memory cost, r = block size, p = parallelism.
// N=16384, r=8 uses ~16 MiB per hash, which is the commonly recommended minimum.
const COST = { N: 16384, r: 8, p: 1 };
const KEY_LENGTH = 64;
const SALT_LENGTH = 16;

function deriveKey( password: string, salt: Buffer, cost: typeof COST ): Promise<Buffer> {
  return new Promise( ( resolve, reject ) => {
    scrypt( password, salt, KEY_LENGTH, cost, ( error, key ) => {
      if ( error ) reject( error );
      else resolve( key );
    } );
  } );
}

// Stored format: scrypt$N$r$p$<salt hex>$<hash hex>
// The parameters live inside the string, so the cost can be raised later
// without breaking hashes that were created with the old values.
@Injectable()
export class PasswordService {
  private dummyHash?: Promise<string>;

  async hash( password: string ): Promise<string> {
    const salt = randomBytes( SALT_LENGTH );
    const key = await deriveKey( password, salt, COST );
    return [ 'scrypt', COST.N, COST.r, COST.p, salt.toString( 'hex' ), key.toString( 'hex' ) ].join( '$' );
  }

  // Pass the stored hash of the user, or undefined/null when the user was not found.
  // With no stored hash we still run a full scrypt against a dummy one, so "unknown email"
  // takes as long as "wrong password" and the response time does not reveal which emails exist.
  async verify( password: string, stored?: string | null ): Promise<boolean> {
    const hash = stored ?? await this.getDummyHash();
    const parts = hash.split( '$' );
    if ( parts.length !== 6 || parts[ 0 ] !== 'scrypt' ) return false;

    const [ , N, r, p, saltHex, keyHex ] = parts;
    const expected = Buffer.from( keyHex, 'hex' );
    const actual = await deriveKey( password, Buffer.from( saltHex, 'hex' ), { N: Number( N ), r: Number( r ), p: Number( p ) } );

    // timingSafeEqual compares in constant time and throws if lengths differ.
    const matches = expected.length === actual.length && timingSafeEqual( expected, actual );
    return stored != null && matches;
  }

  private getDummyHash(): Promise<string> {
    this.dummyHash ??= this.hash( randomBytes( 16 ).toString( 'hex' ) );
    return this.dummyHash;
  }
}
