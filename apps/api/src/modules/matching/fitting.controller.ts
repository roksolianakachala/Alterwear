import { Controller, Get, Inject, NotFoundException, Param, ParseIntPipe } from '@nestjs/common';
import { ApiBearerAuth, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import {
  audienceOf,
  costumeFitSchema,
  SIZES,
  sizeChartSchema,
  type Audience,
  type CostumeFit,
  type Profile,
  type Size,
  type SizeChartRow,
} from '@alterwear/shared';
import { sql } from 'drizzle-orm';
import { CurrentUser, Public } from '../../auth/decorators.js';
import { openApi } from '../../common/zod.js';
import type { Database } from '../../db/client.js';
import { DB } from '../../db/database.module.js';
import { sizeCharts } from '../../db/schema.js';
import { CustomersService } from '../customers/customers.service.js';
import { itemFits, kitIsAvailable } from '../inventory/infrastructure/availability.sql.js';
import { assessFit, type SizeChart } from './domain/fit.js';

@ApiTags('Smart Fit')
@ApiBearerAuth()
@Controller()
export class FittingController {
  constructor(
    @Inject(DB) private readonly db: Database,
    @Inject(CustomersService) private readonly customers: CustomersService,
  ) {}

  @Public()
  @Get('size-chart')
  @ApiOkResponse({ schema: { type: 'array', items: openApi(sizeChartSchema) } })
  async chart(): Promise<SizeChartRow[]> {
    return (await this.loadCharts()).map((row) => ({
      size: row.size,
      height: { min: row.heightMin, max: row.heightMax },
      chest: { min: row.chestMin, max: row.chestMax },
      waist: { min: row.waistMin, max: row.waistMax },
      hips: { min: row.hipsMin, max: row.hipsMax },
    }));
  }

  /** Порівнює збережені мірки клієнта з кожним розміром, який є в цього костюма. */
  @Get('costumes/:id/fit')
  @ApiOkResponse({ schema: openApi(costumeFitSchema) })
  async fit(@CurrentUser() user: Profile, @Param('id', ParseIntPipe) id: number): Promise<CostumeFit> {
    const { rows } = await this.db.execute<{ audience: Audience; sizes: Size[] }>(sql`
      select c.audience as "audience", (
        select coalesce(json_agg(s.size), '[]') from size_charts s
        where ${kitIsAvailable(sql`c.id`, itemFits(sql`s.size`))}
      ) as "sizes"
      from costumes c where c.id = ${id} and c.is_published`);
    if (!rows[0]) throw new NotFoundException('Такого костюма немає');

    const { audience, sizes: available } = rows[0];
    const body = await this.customers.getMeasurements(user.id, audience);
    if (!body) return { hasMeasurements: false, recommended: null, sizes: [] };

    const sizes = (await this.loadCharts())
      .filter(({ size }) => audienceOf(size) === audience && available.includes(size))
      .map((chart) => assessFit(body, chart));
    const wearable = sizes.filter((fit) => fit.isWearable).sort((a, b) => b.percent - a.percent);
    return { hasMeasurements: true, recommended: wearable[0]?.size ?? null, sizes };
  }

  private async loadCharts(): Promise<SizeChart[]> {
    const rows = (await this.db.select().from(sizeCharts)) as SizeChart[];
    return rows.sort((a, b) => SIZES.indexOf(a.size) - SIZES.indexOf(b.size));
  }
}
