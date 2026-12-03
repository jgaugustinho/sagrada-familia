import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import type { Request } from 'express';
import { PrismaService } from '../prisma/prisma.service.js';
import { ACCESS_TOKEN_COOKIE } from './auth.constants.js';

export interface AuthUser {
  id: number;
  email: string;
  name: string;
}

export type AuthenticatedRequest = Request & { user: AuthUser };

@Injectable()
export class JwtCookieGuard implements CanActivate {
  constructor(
    private readonly jwt: JwtService,
    private readonly prisma: PrismaService
  ) { }

  async canActivate( context: ExecutionContext ): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();

    // req.cookies is filled by cookieParser() (main.ts).
    const token: unknown = request.cookies?.[ ACCESS_TOKEN_COOKIE ];
    if ( typeof token !== 'string' || !token ) {
      throw new UnauthorizedException();
    }

    let userId: number;
    try {
      // Checks the signature and the expiration; throws if either is invalid.
      const payload = await this.jwt.verifyAsync<{ sub: number }>( token );
      userId = payload.sub;
    } catch {
      throw new UnauthorizedException();
    }

    // Load the user on every request: a deleted user loses access immediately.
    const user = await this.prisma.db.orm.public.User.first( { id: userId } );
    if ( !user ) {
      throw new UnauthorizedException();
    }

    // Never put the password hash on the request.
    request.user = { id: user.id, email: user.email, name: user.name };
    return true;
  }
}
