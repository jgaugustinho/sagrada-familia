import { Controller, Get, ServiceUnavailableException } from '@nestjs/common';
import { Public } from '../auth/public.decorator.js';
import { PrismaService } from '../prisma/prisma.service.js';

@Controller()
export class HealthController {
  constructor( private readonly prisma: PrismaService ) { }

  @Public()
  @Get( 'health' )
  health() {
    return { status: 'ok' };
  }

  @Public()
  @Get( 'ready' )
  async ready() {
    try {
      const plan = this.prisma.db.raw.sql`SELECT 1 AS ok`
        .returnsRow( { ok: 'pg/int4@1' } )
        .build();
      await this.prisma.db.query( plan );
      return { status: 'ok', database: 'up' };
    } catch {
      throw new ServiceUnavailableException( { status: 'error', database: 'down' } );
    }
  }
}
