import { Injectable, OnModuleDestroy } from '@nestjs/common';
import { db } from './db.js';

@Injectable()
export class PrismaService implements OnModuleDestroy {
  // The Prisma 8 client is a module-level singleton (see db.ts); this class only
  // makes it injectable so other modules can ask Nest for it instead of importing it.
  readonly db = db;

  // Runs when the Nest app is closed: waits for in-flight queries, then ends the pool.
  async onModuleDestroy() {
    await this.db.close();
  }
}
