import { Global, Inject, Injectable, Module, type OnApplicationShutdown } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Pool } from 'pg';
import { createDatabase } from './client.js';

export const DB = Symbol('DB');
const CONNECTION = Symbol('CONNECTION');

@Injectable()
class PoolCloser implements OnApplicationShutdown {
  constructor(@Inject(CONNECTION) private readonly connection: { pool: Pool }) {}

  async onApplicationShutdown() {
    await this.connection.pool.end();
  }
}

@Global()
@Module({
  providers: [
    {
      provide: CONNECTION,
      inject: [ConfigService],
      useFactory: (config: ConfigService) => createDatabase(config.getOrThrow<string>('DATABASE_URL')),
    },
    { provide: DB, inject: [CONNECTION], useFactory: (c: ReturnType<typeof createDatabase>) => c.db },
    PoolCloser,
  ],
  exports: [DB],
})
export class DatabaseModule {}
