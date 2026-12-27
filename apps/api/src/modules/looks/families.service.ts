import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import {
  addDays,
  kyivDate,
  rentalDays,
  type Availability,
  type Discount,
  type FamilyCalendarRequest,
  type FamilyCheck,
  type FamilyCheckRequest,
  type FamilyMember,
  type FamilySet,
} from '@alterwear/shared';
import { sql, type SQL } from 'drizzle-orm';
import type { Database } from '../../db/client.js';
import { DB } from '../../db/database.module.js';
import { calculatePrice } from '../booking/domain/pricing.js';
import { discountsJson } from '../booking/infrastructure/discounts.sql.js';
import { allSizes } from '../catalog/sizes.sql.js';
import { isClosed } from '../inventory/domain/closed-days.js';
import { itemFits, itemIsFree, kitIsAvailable, occupiedPeriod } from '../inventory/infrastructure/availability.sql.js';
import { loadConflictReasons, loadKitPositions } from '../inventory/infrastructure/kit-candidates.js';
import { checkPeriod, loadRules } from '../rules/rules.store.js';
import { composeFamily, statusOf, type FamilyStatus } from './domain/compose-family.js';

const MAX_NEAREST = 3;

type Costume = { id: number; title: string; dailyPrice: number; deposit: number; discounts: Discount[] };
type Dressed = FamilyMember & { costume: Costume; positions: Awaited<ReturnType<typeof loadKitPositions>> };

const worst = (statuses: FamilyStatus[]): FamilyStatus =>
  statuses.includes('busy') ? 'busy' : statuses.includes('alternative') ? 'alternative' : 'free';

/** Костюми для цілої родини: сімейні теми, спільний календар і ціна для всіх разом. */
@Injectable()
export class FamiliesService {
  constructor(@Inject(DB) private readonly db: Database) {}

  async list(): Promise<FamilySet[]> {
    const { rows } = await this.db.execute<FamilySet>(sql`
      select s.id::int as "id", s.slug as "slug", s.title as "title", s.description as "description", (
        select coalesce(json_agg(json_build_object(
          'id', c.id, 'title', c.title, 'audience', c.audience, 'dailyPrice', c.daily_price, 'deposit', c.deposit,
          'imageUrl', (
            select m.url from media_assets m where m.costume_id = c.id and m.kind = 'photo' order by m.position, m.id limit 1
          ),
          'sizes', (
            select coalesce(json_agg(s.size order by s.position), '[]') from ${allSizes}
            where s.audience = c.audience::text and ${kitIsAvailable(sql`c.id`, itemFits(sql`s.size`))}
          )
        ) order by fc.position), '[]')
        from family_set_costumes fc join costumes c on c.id = fc.costume_id
        where fc.set_id = s.id and c.is_published
      ) as "costumes"
      from family_sets s order by s.id`);
    // Костюм без жодного справного комплекту пропонувати нема сенсу, як і тему без костюмів для дорослих чи дітей.
    return rows
      .map((set) => ({ ...set, costumes: set.costumes.filter(({ sizes }) => sizes.length > 0) }))
      .filter(({ costumes }) =>
        ['adult', 'child'].every((audience) => costumes.some((costume) => costume.audience === audience)),
      );
  }

  /** Стан кожного дня для всіх разом і хто саме заважає. */
  async calendar({ members, from, to, start }: FamilyCalendarRequest): Promise<Availability> {
    const [family, rules, conflictOf] = await Promise.all([
      this.dress(members),
      loadRules(this.db),
      loadConflictReasons(this.db),
    ]);
    // Без дня видачі день означає найкоротшу оренду з нього, а з ним весь строк до цього дня.
    const isReturnDay = start ? sql`d::date >= ${start}::date` : sql`false`;
    const period = occupiedPeriod(
      start ? sql`case when ${isReturnDay} then ${start}::date else d::date end` : sql`d`,
      sql`case when ${isReturnDay} then d::date else d::date + ${rules.minRentalDays - 1}::int end`,
    );
    const freeOn = await this.freeItems(family, from, to, period);
    const days = [...freeOn].map(([date, free]) => ({
      date,
      isClosed: isClosed(date, rules, start),
      statuses: composeFamily(family, free, conflictOf).map((look, index) => statusOf(look, family[index]!.choices)),
    }));
    const datesOf = (index: number, status: FamilyStatus) =>
      days.filter((day) => !day.isClosed && day.statuses[index] === status).map(({ date }) => date);
    return {
      days: days.map(({ date, isClosed, statuses }) => ({ date, status: isClosed ? 'closed' : worst(statuses) })),
      // Замість речей тут люди: номер за порядком і назва костюма.
      parts: family.map(({ costume }, index) => ({
        componentId: index + 1,
        name: costume.title,
        isRequired: true,
        busyDates: datesOf(index, 'busy'),
        alternativeDates: datesOf(index, 'alternative'),
      })),
    };
  }

  /** Комплект і ціна для кожного. Без дат рахує одну добу. */
  async check({ members, from, to }: FamilyCheckRequest): Promise<FamilyCheck> {
    const rules = await loadRules(this.db);
    if (from && to) checkPeriod(rules, from, to);
    const [family, conflictOf] = await Promise.all([this.dress(members), loadConflictReasons(this.db)]);
    const all = new Set(family.flatMap(({ positions }) => positions.flatMap(({ items }) => items.map(({ id }) => id))));
    const free = from && to ? (await this.freeItems(family, from, from, occupiedPeriod(from, to))).get(from)! : all;
    const looks = composeFamily(family, free, conflictOf);
    const days = from && to ? rentalDays(from, to) : 1;

    const result = looks.map((look, index): FamilyCheck['members'][number] => {
      const member = family[index]!;
      const { costume, choices } = member;
      const items = look.items ?? [];
      const status = statusOf(look, choices);
      const isTakenByFamily = status === 'busy' && composeFamily([member], free, conflictOf)[0]!.items !== null;
      return {
        costumeId: costume.id,
        title: costume.title,
        status,
        note:
          status === 'free'
            ? 'Вільно'
            : status === 'alternative'
              ? 'Є в іншому кольорі'
              : isTakenByFamily
                ? 'Останній такий комплект уже взяв хтось із родини'
                : 'Зайнято на ці дати',
        parts: look.parts,
        choices: look.items?.map(({ componentTypeId, color }) => ({ componentId: componentTypeId, color })) ?? null,
        items: items.map(({ id, code, name, color, size }) => ({ id, code, name, color, size })),
        price: calculatePrice({
          days,
          costumeDailyPrice: costume.dailyPrice,
          surcharges: items.map(({ surcharge }) => surcharge),
          extrasDailyPrices: items.filter(({ isRequired }) => !isRequired).map(({ dailyPrice }) => dailyPrice),
          deposit: costume.deposit,
          discounts: costume.discounts,
        }),
      };
    });
    const status = worst(result.map((member) => member.status));
    return {
      status,
      members: result,
      total: result.reduce((sum, { price }) => sum + price.total, 0),
      deposit: result.reduce((sum, { price }) => sum + price.deposit, 0),
      nearest: from && to && status !== 'free' ? await this.nearest(family, from, days, conflictOf) : [],
    };
  }

  /** Костюм кожного з усіма речами його розміру. */
  private async dress(members: FamilyMember[]): Promise<Dressed[]> {
    const ids = sql.join(
      members.map(({ costumeId }) => sql`${costumeId}`),
      sql`, `,
    );
    const { rows } = await this.db.execute<Costume>(sql`
      select c.id::int as "id", c.title as "title", c.daily_price as "dailyPrice", c.deposit as "deposit", ${discountsJson} as "discounts"
      from costumes c where c.id in (${ids}) and c.is_published`);
    return Promise.all(
      members.map(async (member) => {
        const costume = rows.find(({ id }) => id === member.costumeId);
        if (!costume) throw new NotFoundException('Такого костюма немає');
        const positions = await loadKitPositions(this.db, {
          positions: sql`r.costume_id = ${member.costumeId}`,
          matches: itemFits(member.size),
        });
        return { ...member, costume, positions };
      }),
    );
  }

  /** Які з речей родини вільні кожного дня. period описує строк, що починається в день d. */
  private async freeItems(family: Dressed[], from: string, to: string, period: SQL): Promise<Map<string, Set<number>>> {
    const ids = [...new Set(family.flatMap(({ positions }) => positions.flatMap(({ items }) => items.map(({ id }) => id))))];
    const { rows } = await this.db.execute<{ day: string; itemIds: number[] }>(sql`
      select to_char(d, 'YYYY-MM-DD') as "day", coalesce((
        select json_agg(i.id) from inventory_items i
        where i.id = any(${`{${ids.join()}}`}::bigint[]) and ${itemIsFree(period)}
      ), '[]') as "itemIds"
      from generate_series(${from}::date::timestamp, ${to}::date::timestamp, interval '1 day') d order by d`);
    return new Map(rows.map(({ day, itemIds }) => [day, new Set(itemIds)]));
  }

  /** Найближчі до бажаного дні видачі, коли кожен отримає саме те, що вибрав. */
  private async nearest(
    family: Dressed[],
    from: string,
    days: number,
    conflictOf: Awaited<ReturnType<typeof loadConflictReasons>>,
  ): Promise<string[]> {
    const { horizonDays } = await loadRules(this.db);
    const today = kyivDate();
    const period = occupiedPeriod(sql`d`, sql`d::date + ${days - 1}::int`);
    const freeOn = await this.freeItems(family, today, addDays(today, horizonDays), period);
    const distance = (day: string) => Math.abs(Date.parse(day) - Date.parse(from));
    const found: string[] = [];
    for (const day of [...freeOn.keys()].sort((a, b) => distance(a) - distance(b) || a.localeCompare(b))) {
      if (day === from) continue;
      const looks = composeFamily(family, freeOn.get(day)!, conflictOf);
      if (worst(looks.map((look, index) => statusOf(look, family[index]!.choices))) === 'free') found.push(day);
      if (found.length === MAX_NEAREST) break;
    }
    return found.sort();
  }
}
