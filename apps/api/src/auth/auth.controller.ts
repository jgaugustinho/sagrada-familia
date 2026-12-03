import { BadRequestException, Body, Controller, Get, HttpCode, Post, Req, Res, UseGuards } from '@nestjs/common';
import { ACCESS_TOKEN_COOKIE, ACCESS_TOKEN_TTL_SECONDS, accessTokenCookieOptions } from './auth.constants.js';
import { AuthService } from './auth.service.js';
import { JwtCookieGuard } from './jwt-cookie.guard.js';
import type { AuthenticatedRequest } from './jwt-cookie.guard.js';
import type { Response } from 'express';

@Controller( 'auth' )
export class AuthController {
  constructor( private readonly auth: AuthService ) { }

  @Post( 'login' )
  @HttpCode( 200 )
  async login(
    @Body() body: { email?: unknown; password?: unknown },
    @Res( { passthrough: true } ) res: Response
  ) {
    if ( typeof body?.email !== 'string' || typeof body?.password !== 'string' || !body.email || !body.password ) {
      throw new BadRequestException( 'Email and password are required' );
    }

    const { token, user } = await this.auth.login( body.email, body.password );

    res.cookie( ACCESS_TOKEN_COOKIE, token, {
      ...accessTokenCookieOptions(),
      maxAge: ACCESS_TOKEN_TTL_SECONDS * 1000
    } );

    return user;
  }

  // The guard has already verified the cookie and put the user on the request.
  @Get( 'session' )
  @UseGuards( JwtCookieGuard )
  session( @Req() req: AuthenticatedRequest ) {
    return req.user;
  }

  // Not guarded: clearing a cookie is harmless and idempotent, even when already logged out.
  @Post( 'logout' )
  @HttpCode( 204 )
  logout( @Res( { passthrough: true } ) res: Response ) {
    res.clearCookie( ACCESS_TOKEN_COOKIE, accessTokenCookieOptions() );
  }
}
