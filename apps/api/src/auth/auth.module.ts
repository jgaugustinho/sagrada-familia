import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { JwtModule } from '@nestjs/jwt';
import { SESSION_TOKEN_TTL_SECONDS } from './auth.constants.js';
import { AuthController } from './auth.controller.js';
import { AuthService } from './auth.service.js';
import { JwtCookieGuard } from './jwt-cookie.guard.js';
import { PasswordService } from './password.service.js';

@Module( {
  imports: [
    JwtModule.registerAsync( {
      inject: [ ConfigService ],
      useFactory: ( config: ConfigService ) => {
        const secret = config.get<string>( 'JWT_SECRET' )?.trim();
        if ( !secret || secret.length < 32 ) {
          throw new Error( 'JWT_SECRET must be at least 32 characters' );
        }

        return {
          secret,
          signOptions: { expiresIn: SESSION_TOKEN_TTL_SECONDS }
        };
      }
    } )
  ],
  controllers: [ AuthController ],
  providers: [
    AuthService,
    PasswordService,
    // Global guard: every route requires a valid session unless marked with @Public().
    { provide: APP_GUARD, useClass: JwtCookieGuard }
  ],
  exports: [ JwtModule ]
} )
export class AuthModule { }
