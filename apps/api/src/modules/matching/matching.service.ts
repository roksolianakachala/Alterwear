import { Inject, Injectable } from '@nestjs/common';
import type { MatchingOptions, MatchingRequest, MatchingResult } from '@alterwear/shared';
import { sql } from 'drizzle-orm';
import type { Database } from '../../db/client.js';
import { DB } from '../../db/database.module.js';
import { discounts as discountsTable, sizeCharts } from '../../db/schema.js';
import { occupiedPeriod } from '../inventory/infrastructure/availability.sql.js';
import { loadConflicts, loadKitPositions } from '../inventory/infrastructure/kit-candidates.js';
import { checkPeriod, loadRules } from '../rules/rules.store.js';
import type { SizeChart } from './domain/fit.js';
import { matchCostume, type MatchingCostume } from './domain/match-costume.js';

const MAX_MATCHES = 6;

/** Завантажує вільні речі, а рішення лишає чистій функції matchCostume. */
@Injectable()
export class MatchingService {
  constructor(@Inject(DB) private readonly db: Database) {}

  async match(request: MatchingRequest): Promise<MatchingResult> {
    checkPeriod(await loadRules(this.db), request.from, request.to);
    const [costumes, charts, conflicts, discounts] = await Promise.all([
      this.loadCostumes(request),
      this.db.select().from(sizeCharts),
      loadConflicts(this.db),
      this.db.select().from(discountsTable),
    ]);
    const context = { charts: new Map(charts.map((chart) => [chart.size, chart as SizeChart])), conflicts, discounts };

    const ranked = costumes
      .flatMap((costume) => matchCostume(costume, request, context) ?? [])
      .sort((a, b) => a.penalty - b.penalty || a.match.price.total - b.match.price.total || a.match.costume.id - b.match.costume.id);
    return { matches: ranked.slice(0, MAX_MATCHES).map(({ match }) => match) };
  }

  async options(): Promise<MatchingOptions> {
    const { rows } = await this.db.execute<{ color: string }>(sql`
      select distinct color from inventory_items where condition = 'available' order by color`);
    return { colors: rows.map((row) => row.color) };
  }

  private async loadCostumes({ audience, from, to }: MatchingRequest): Promise<MatchingCostume[]> {
    const [{ rows }, positions] = await Promise.all([
      this.db.execute<Omit<MatchingCostume, 'positions'>>(sql`
        select c.id::int as "id", c.title as "title", c.daily_price as "dailyPrice", c.deposit as "deposit",
          (
            select m.url from media_assets m
            where m.costume_id = c.id and m.kind = 'photo'
            order by m.position, m.id limit 1
          ) as "imageUrl",
          (
            select coalesce(json_agg(json_build_object('slug', t.slug, 'name', t.name) order by t.id), '[]')
            from costume_themes ct join themes t on t.id = ct.theme_id
            where ct.costume_id = c.id
          ) as "themes"
        from costumes c
        where c.is_published and c.audience = ${audience}`),
      loadKitPositions(this.db, {
        positions: sql`true`,
        matches: sql`i.condition = 'available'`,
        period: occupiedPeriod(from, to),
      }),
    ]);
    const byCostume = Map.groupBy(positions, (position) => position.costumeId);
    return rows.map((costume) => ({ ...costume, positions: byCostume.get(costume.id) ?? [] }));
  }
}
