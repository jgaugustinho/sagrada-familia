import { BadRequestException, Body, Controller, Get, HttpCode, Post, Req, Res } from '@nestjs/common';
import { ACCESS_TOKEN_COOKIE, REMEMBER_ME_TOKEN_TTL_SECONDS, accessTokenCookieOptions } from './auth.constants.js';
import { AuthService } from './auth.service.js';
import type { AuthenticatedRequest } from './jwt-cookie.guard.js';
import { Public } from './public.decorator.js';
import type { Response } from 'express';

@Controller( 'auth' )
export class AuthController {
  constructor( private readonly auth: AuthService ) { }

  @Public()
  @Post( 'login' )
  @HttpCode( 200 )
  async login(
    @Body() body: { email?: unknown; password?: unknown; rememberMe?: unknown },
    @Res( { passthrough: true } ) res: Response
  ) {
    if ( typeof body?.email !== 'string' || typeof body?.password !== 'string' || !body.email || !body.password ) {
      throw new BadRequestException( 'Email and password are required' );
    }

    const rememberMe = body.rememberMe === true;
    const { token, user } = await this.auth.login( body.email, body.password, rememberMe );

    // Omit maxAge when rememberMe is false so the browser stores a session cookie.
    const cookieOptions = rememberMe
      ? { ...accessTokenCookieOptions(), maxAge: REMEMBER_ME_TOKEN_TTL_SECONDS * 1000 }
      : accessTokenCookieOptions();

    res.cookie( ACCESS_TOKEN_COOKIE, token, cookieOptions );

    return user;
  }

  // The global JwtCookieGuard has already verified the cookie and put the user on the request.
  @Get( 'session' )
  session( @Req() req: AuthenticatedRequest ) {
    return req.user;
  }

  // Public: clearing a cookie is harmless and idempotent, even when already logged out.
  @Public()
  @Post( 'logout' )
  @HttpCode( 204 )
  logout( @Res( { passthrough: true } ) res: Response ) {
    res.clearCookie( ACCESS_TOKEN_COOKIE, accessTokenCookieOptions() );
  }
}
