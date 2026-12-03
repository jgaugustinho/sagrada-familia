import { Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { PrismaService } from '../prisma/prisma.service.js';
import { PasswordService } from './password.service.js';

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly passwords: PasswordService,
    private readonly jwt: JwtService
  ) { }

  async login( email: string, password: string ) {
    // Always verify, even when no user was found, so the response time is the same.
    const user = await this.prisma.db.orm.public.User.first( { email: email.trim().toLowerCase() } );
    const passwordMatches = await this.passwords.verify( password, user?.password );
    if ( !user || !passwordMatches ) {
      throw new UnauthorizedException( 'Invalid email or password' );
    }

    const token = await this.jwt.signAsync( { sub: user.id } );
    return {
      token,
      user: { id: user.id, email: user.email, name: user.name }
    };
  }
}