import { Controller, Get, Inject, Param, ParseIntPipe, Query } from '@nestjs/common';
import { ApiOkResponse, ApiQuery, ApiTags } from '@nestjs/swagger';
import {
  availabilityQuerySchema,
  availabilitySchema,
  type Availability,
  type AvailabilityQuery,
} from '@alterwear/shared';
import { sql } from 'drizzle-orm';
import { Public } from '../../auth/decorators.js';
import { openApi, ZodPipe } from '../../common/zod.js';
import type { Database } from '../../db/client.js';
import { DB } from '../../db/database.module.js';
import { itemFits, kitIsAvailable, occupiedPeriod } from './infrastructure/availability.sql.js';

@ApiTags('Каталог')
@Public()
@Controller()
export class InventoryController {
  constructor(@Inject(DB) private readonly db: Database) {}

  /** Дні, на які не можна взяти обов'язкові деталі комплекту навіть на одну добу. */
  @Get('costumes/:id/availability')
  @ApiQuery({ name: 'filters', style: 'form', explode: true, schema: openApi(availabilityQuerySchema, 'input') })
  @ApiOkResponse({ schema: openApi(availabilitySchema) })
  async availability(
    @Param('id', ParseIntPipe) id: number,
    @Query(new ZodPipe(availabilityQuerySchema)) { size, from, to }: AvailabilityQuery,
  ): Promise<Availability> {
    const { rows } = await this.db.execute<{ day: string }>(sql`
      select to_char(d, 'YYYY-MM-DD') as day
      from generate_series(${from}::date::timestamp, ${to}::date::timestamp, interval '1 day') d
      where not ${kitIsAvailable(sql`${id}`, itemFits(size), occupiedPeriod(sql`d`, sql`d`))}
      order by d`);
    return { busyDates: rows.map((row) => row.day) };
  }
}
