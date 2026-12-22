import { Controller, Get, Inject, Module } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { HealthCheck, HealthCheckService, HealthIndicatorService, TerminusModule } from '@nestjs/terminus';
import { SkipThrottle } from '@nestjs/throttler';
import { sql } from 'drizzle-orm';
import { Public } from '../auth/decorators.js';
import type { Database } from '../db/client.js';
import { DB } from '../db/database.module.js';

@ApiTags('Стан сервера')
@Public()
@SkipThrottle()
@Controller('health')
class HealthController {
  constructor(
    @Inject(HealthCheckService) private readonly health: HealthCheckService,
    @Inject(HealthIndicatorService) private readonly indicators: HealthIndicatorService,
    @Inject(DB) private readonly db: Database,
  ) {}

  /** Процес працює. */
  @Get('live')
  live() {
    return { status: 'ok' };
  }

  /** Сервер готовий приймати запити: база відповідає. */
  @Get('ready')
  @HealthCheck()
  ready() {
    return this.health.check([
      async () => {
        const database = this.indicators.check('database');
        try {
          await this.db.execute(sql`select 1`);
          return database.up();
        } catch {
          return database.down();
        }
      },
    ]);
  }
}

@Module({ imports: [TerminusModule], controllers: [HealthController] })
export class HealthModule {}
