import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import {
  addDays,
  kyivDate,
  rentalDays,
  audienceOf,
  sizesFor,
  type Availability,
  type AvailabilityQuery,
  type DayStatus,
  type Discount,
  type PartChoice,
  type PeriodCheck,
  type PeriodCheckRequest,
  type RentalRules,
  type Size,
} from '@alterwear/shared';
import { sql, type SQL } from 'drizzle-orm';
import type { Database } from '../../db/client.js';
import { DB } from '../../db/database.module.js';
import { calculatePrice } from '../booking/domain/pricing.js';
import { discountsJson } from '../booking/infrastructure/discounts.sql.js';
import { CatalogService } from '../catalog/catalog.service.js';
import { composeLook } from '../looks/domain/compose-look.js';
import { checkPeriod, loadRules } from '../rules/rules.store.js';
import type { KitItem } from './application/inventory-reservation.port.js';
import { kitStatus, selectParts, type PartPosition } from './domain/day-status.js';
import { itemFits, itemIsFree, kitIsAvailable, occupiedPeriod } from './infrastructure/availability.sql.js';
import { loadConflictReasons, loadKitPositions } from './infrastructure/kit-candidates.js';

const MAX_VARIANTS = 3;
const MAX_COSTUMES = 3;
const MAX_NEAREST = 3;
const NEAREST_CANDIDATES = 30;

type Tariff = { dailyPrice: number; deposit: number; discounts: Discount[] };

/** Публічна доступність: лише стан речей. Хто й навіщо їх зайняв, назовні не потрапляє. */
@Injectable()
export class AvailabilityService {
  constructor(
    @Inject(DB) private readonly db: Database,
    @Inject(CatalogService) private readonly catalog: CatalogService,
  ) {}

  async calendar(costumeId: number, { size, from, to, choices, start }: AvailabilityQuery): Promise<Availability> {
    const rules = await loadRules(this.db);
    await this.tariff(costumeId);
    // Без дня видачі день означає найкоротшу оренду з нього, а з ним весь строк до цього дня.
    const isReturnDay = start ? sql`d::date >= ${start}::date` : sql`false`;
    const period = occupiedPeriod(
      start ? sql`case when ${isReturnDay} then ${start}::date else d::date end` : sql`d`,
      sql`case when ${isReturnDay} then d::date else d::date + ${rules.minRentalDays - 1}::int end`,
    );
    const [positions, conflictOf, busy] = await Promise.all([
      this.positions(costumeId, size),
      loadConflictReasons(this.db),
      this.db.execute<{ day: string; itemIds: number[] }>(sql`
        select to_char(d, 'YYYY-MM-DD') as "day", ${freeItems(costumeId, size, period)} as "itemIds"
        from generate_series(${from}::date::timestamp, ${to}::date::timestamp, interval '1 day') d
        order by d`),
    ]);

    // Більшість днів мають той самий набір вільних речей, тому рахуємо кожен набір один раз.
    const known = new Map<string, ReturnType<typeof kitStatus>>();
    const statusOf = (itemIds: number[]) => {
      const key = [...itemIds].sort((a, b) => a - b).join();
      const status = known.get(key) ?? kitStatus(positions, choices, new Set(itemIds), conflictOf);
      known.set(key, status);
      return status;
    };
    const days = busy.rows.map(({ day, itemIds }) => ({
      date: day,
      isClosed: isClosed(day, rules, start),
      ...statusOf(itemIds),
    }));
    const datesOf = (componentId: number, status: DayStatus) =>
      days
        .filter((day) => !day.isClosed && day.parts.some((part) => part.componentId === componentId && part.status === status))
        .map(({ date }) => date);
    return {
      days: days.map(({ date, isClosed, status }) => ({ date, status: isClosed ? 'closed' : status })),
      parts: selectParts(positions, choices).map(({ componentTypeId, name, isRequired }) => ({
        componentId: componentTypeId,
        name,
        isRequired,
        busyDates: datesOf(componentTypeId, 'busy'),
        alternativeDates: datesOf(componentTypeId, 'alternative'),
      })),
    };
  }

  /** Стан вибраного періоду. Якщо він зайнятий, одразу шукає інші дати, комплекти й костюми. */
  async check({ costumeId, size, from, to, choices }: PeriodCheckRequest): Promise<PeriodCheck> {
    const rules = await loadRules(this.db);
    checkPeriod(rules, from, to);
    const [tariff, positions, freeIds, conflictOf] = await Promise.all([
      this.tariff(costumeId),
      this.positions(costumeId, size),
      this.freeIds(costumeId, size, from, to),
      loadConflictReasons(this.db),
    ]);
    const { status, parts } = kitStatus(positions, choices, freeIds, conflictOf);
    const details = parts.map(({ componentId, name, status, clash }) => {
      const items = positions.find(({ componentTypeId }) => componentTypeId === componentId)!.items;
      return {
        componentId,
        name,
        status,
        note: clash
          ? `Вільний лише ${colorsOf(items.filter(({ id }) => freeIds.has(id)))} колір. ${clash}`
          : noteFor(status, items, freeIds),
      };
    });
    if (status === 'free') return { status, parts: details, reasons: [], nearest: [], variants: [], costumes: [] };

    const look = composeLook(
      positions.map((position) => ({ ...position, freeIds })),
      choices,
      conflictOf,
    );
    const [variants, nearest, costumes] = await Promise.all([
      this.otherSizes({ costumeId, size, from, to, choices }, tariff, conflictOf),
      this.nearest({ costumeId, size, from, to, choices }, rules, positions, conflictOf),
      this.catalog.alternatives({ costumeId, size, from, to }),
    ]);
    if (look.items) {
      variants.unshift({
        size,
        ...describe(look.items),
        changes: changesOf(selectParts(positions, choices), choices, look.items),
        price: priceOf(look.items, tariff, rentalDays(from, to)),
      });
    }
    return {
      status,
      parts: details,
      reasons: look.problems.length > 0 ? look.problems : ['Вільні речі не поєднуються між собою'],
      nearest,
      variants: variants.slice(0, MAX_VARIANTS),
      costumes: costumes.slice(0, MAX_COSTUMES),
    };
  }

  /** Той самий комплект у сусідніх розмірах. */
  private async otherSizes(
    { costumeId, size, from, to, choices }: PeriodCheckRequest,
    tariff: Tariff,
    conflictOf: Awaited<ReturnType<typeof loadConflictReasons>>,
  ): Promise<PeriodCheck['variants']> {
    const sizes = sizesFor(audienceOf(size));
    const index = sizes.indexOf(size);
    const near = [sizes[index + 1], sizes[index - 1]].filter((item) => item !== undefined);
    const found = await Promise.all(
      near.map(async (other) => {
        const [positions, freeIds] = await Promise.all([
          this.positions(costumeId, other),
          this.freeIds(costumeId, other, from, to),
        ]);
        if (kitStatus(positions, choices, freeIds, conflictOf).status !== 'free') return [];
        const { items } = composeLook(
          positions.map((position) => ({ ...position, freeIds })),
          choices,
          conflictOf,
        );
        if (!items) return [];
        return [
          { size: other, ...describe(items), changes: [`Розмір ${other}`], price: priceOf(items, tariff, rentalDays(from, to)) },
        ];
      }),
    );
    return found.flat();
  }

  /** Найближчі до бажаного дня дати видачі, і раніші, і пізніші. */
  private async nearest(
    { costumeId, size, from, to, choices }: PeriodCheckRequest,
    { horizonDays }: RentalRules,
    positions: PartPosition[],
    conflictOf: Awaited<ReturnType<typeof loadConflictReasons>>,
  ): Promise<string[]> {
    const length = rentalDays(from, to) - 1;
    const colors = choices.flatMap(({ componentId, color }) =>
      color ? [sql`(i.component_type_id <> ${componentId} or i.color = ${color})`] : [],
    );
    const matches = sql.join([itemFits(size), ...colors], sql` and `);
    const period = occupiedPeriod(sql`d`, sql`d::date + ${length}::int`);
    const { rows } = await this.db.execute<{ start: string; itemIds: number[] }>(sql`
      select to_char(d, 'YYYY-MM-DD') as "start", ${freeItems(costumeId, size, period)} as "itemIds"
      from generate_series(${kyivDate()}::date::timestamp, ${kyivDate()}::date + ${horizonDays}::int, interval '1 day') d
      where d::date <> ${from}::date
        and ${kitIsAvailable(
          sql`${costumeId}`,
          matches,
          period,
          choices.map(({ componentId }) => componentId),
        )}
      order by abs(d::date - ${from}::date), d limit ${NEAREST_CANDIDATES}`);
    // Запит знає, що речі вільні, а чи пасують вони одна до одної, перевіряємо тут.
    return rows
      .filter(({ itemIds }) => kitStatus(positions, choices, new Set(itemIds), conflictOf).status === 'free')
      .slice(0, MAX_NEAREST)
      .map(({ start }) => start)
      .sort();
  }

  private positions(costumeId: number, size: Size): Promise<PartPosition[]> {
    return loadKitPositions(this.db, { positions: sql`r.costume_id = ${costumeId}`, matches: itemFits(size) });
  }

  private async freeIds(costumeId: number, size: Size, from: string, to: string): Promise<ReadonlySet<number>> {
    const period: SQL = occupiedPeriod(from, to);
    const { rows } = await this.db.execute<{ id: number }>(sql`
      select i.id::int as "id" from inventory_items i join kit_requirements r on r.component_type_id = i.component_type_id
      where r.costume_id = ${costumeId} and ${itemFits(size)} and ${itemIsFree(period)}`);
    return new Set(rows.map(({ id }) => id));
  }

  private async tariff(costumeId: number): Promise<Tariff> {
    const { rows } = await this.db.execute<Tariff>(sql`
      select daily_price as "dailyPrice", deposit, ${discountsJson} as "discounts" from costumes where id = ${costumeId} and is_published`);
    if (!rows[0]) throw new NotFoundException('Такого костюма немає');
    return rows[0];
  }
}

/** Вільні на цей період речі, з яких можна скласти костюм. */
const freeItems = (costumeId: number, size: Size, period: SQL): SQL => sql`coalesce((
  select json_agg(i.id) from inventory_items i join kit_requirements r on r.component_type_id = i.component_type_id
  where r.costume_id = ${costumeId} and ${itemFits(size)} and ${itemIsFree(period)}
), '[]')`;

/** Дні, які не можна вибрати за правилами прокату, навіть якщо речі вільні. */
function isClosed(day: string, rules: RentalRules, start?: string): boolean {
  const today = kyivDate();
  if (day < today) return true;
  if (!start || day < start) return day > addDays(today, rules.horizonDays);
  const days = rentalDays(start, day);
  return days < rules.minRentalDays || days > rules.maxRentalDays;
}

const colorsOf = (items: KitItem[]) => [...new Set(items.map(({ color }) => color))].join(', ');

function noteFor(status: 'free' | 'alternative' | 'busy', items: KitItem[], freeIds: ReadonlySet<number>): string {
  if (status === 'free') return 'Вільно';
  if (status === 'busy') return items.length > 0 ? 'Зайнято на ці дати' : 'Немає у вашому розмірі';
  return `Є в іншому кольорі: ${colorsOf(items.filter(({ id }) => freeIds.has(id)))}`;
}

const describe = (items: KitItem[]) => ({
  choices: items.map(({ componentTypeId, color }) => ({ componentId: componentTypeId, color })),
});

/** Чим знайдений комплект відрізняється від вибраного. */
function changesOf(selected: PartPosition[], choices: PartChoice[], items: KitItem[]): string[] {
  return selected.flatMap(({ componentTypeId, name }) => {
    const color = choices.find(({ componentId }) => componentId === componentTypeId)?.color;
    const item = items.find((entry) => entry.componentTypeId === componentTypeId);
    if (!item) return [`Без деталі «${name}»`];
    return color && item.color !== color ? [`${name}: ${item.color} замість ${color}`] : [];
  });
}

const priceOf = (items: KitItem[], { dailyPrice, deposit, discounts }: Tariff, days: number) =>
  calculatePrice({
    days,
    costumeDailyPrice: dailyPrice,
    surcharges: items.map((item) => item.surcharge),
    extrasDailyPrices: items.filter((item) => !item.isRequired).map((item) => item.dailyPrice),
    deposit,
    discounts,
  });
