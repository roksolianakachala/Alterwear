import { BadRequestException, Inject, Injectable } from '@nestjs/common';
import {
  kyivDate,
  ONE_SIZE,
  rentalDays,
  SIZES,
  slotClashes,
  type Audience,
  type Availability,
  type Discount,
  type MixCalendarRequest,
  type MixCheck,
  type MixCheckRequest,
  type MixPart,
  type Slot,
  type Wardrobe,
} from '@alterwear/shared';
import { sql, type SQL } from 'drizzle-orm';
import type { Database } from '../../db/client.js';
import { DB } from '../../db/database.module.js';
import { calculateMixPrice } from '../booking/domain/pricing.js';
import { discountsJson } from '../booking/infrastructure/discounts.sql.js';
import type { KitItem } from '../inventory/application/inventory-reservation.port.js';
import { isClosed } from '../inventory/domain/closed-days.js';
import { itemIsFree, occupiedPeriod } from '../inventory/infrastructure/availability.sql.js';
import { loadConflictReasons } from '../inventory/infrastructure/kit-candidates.js';
import { checkPeriod, loadRules } from '../rules/rules.store.js';

const MAX_NEAREST = 3;

type StockItem = KitItem & { type: string; slot: Slot; deposit: number; isFree: boolean };
type Picked = { part: MixPart; name: string; slot: Slot; items: StockItem[] };

const sizeRank = (size: string) => (SIZES as readonly string[]).indexOf(size);
const isExact = (item: StockItem, { color, size }: MixPart) => item.color === color && item.size === size;
const partOf = ({ componentTypeId, color, size }: StockItem) => ({ componentId: componentTypeId, color, size }) as MixPart;

/** Образи з речей різних костюмів: що є у гардеробі, коли все вільне разом і скільки коштує кожна річ. */
@Injectable()
export class MixService {
  constructor(@Inject(DB) private readonly db: Database) {}

  async wardrobe(audience: Audience): Promise<Wardrobe> {
    const { rows } = await this.db.execute<Wardrobe[number]>(sql`
      select ct.id::int as "componentId", ct.slug as "slug", ct.name as "name", ct.slot as "slot",
        (
          select json_agg(json_build_object('id', c.id, 'title', c.title, 'isRequired', r.is_required, 'imageUrl', (
            select m.url from media_assets m where m.costume_id = c.id and m.kind = 'photo' order by m.position, m.id limit 1
          )) order by r.is_required desc, c.id)
          from kit_requirements r join costumes c on c.id = r.costume_id
          where r.component_type_id = ct.id and c.is_published and c.audience = ${audience}
        ) as "costumes",
        (
          select json_agg(json_build_object('color', v.color, 'size', v.size, 'dailyPrice', v.price, 'deposit', v.deposit) order by v.first_id)
          from (
            select distinct on (i.color, i.size) i.color, i.size, i.daily_price as price, i.deposit, min(i.id) over (partition by i.color, i.size) as first_id
            from inventory_items i where i.component_type_id = ct.id and i.condition = 'available'
            order by i.color, i.size, i.daily_price, i.id
          ) v
        ) as "options"
      from component_types ct
      where ct.slot is not null and ${isWornBy(audience)}
        and exists (select 1 from inventory_items i where i.component_type_id = ct.id and i.condition = 'available')
      order by ct.slot, ct.id`);
    return rows;
  }

  /** Стан кожного дня: чи вільні всі вибрані речі разом, а якщо ні, то яка саме заважає. */
  async calendar({ parts, from, to, start }: MixCalendarRequest): Promise<Availability> {
    const rules = await loadRules(this.db);
    // Без дня видачі день означає найкоротшу оренду з нього, а з ним весь строк до цього дня.
    const isReturnDay = start ? sql`d::date >= ${start}::date` : sql`false`;
    const period = occupiedPeriod(
      start ? sql`case when ${isReturnDay} then ${start}::date else d::date end` : sql`d`,
      sql`case when ${isReturnDay} then d::date else d::date + ${rules.minRentalDays - 1}::int end`,
    );
    const picked = this.pick(parts, await this.stock(typesOf(parts)));
    const { rows } = await this.db.execute<{ day: string; itemIds: number[] }>(sql`
      select to_char(d, 'YYYY-MM-DD') as "day", coalesce((
        select json_agg(i.id) from inventory_items i
        where i.condition = 'available' and i.component_type_id in (${typesOf(parts)}) and ${itemIsFree(period)}
      ), '[]') as "itemIds"
      from generate_series(${from}::date::timestamp, ${to}::date::timestamp, interval '1 day') d order by d`);
    const days = rows.map(({ day, itemIds }) => {
      const free = new Set(itemIds);
      const statuses = picked.map(({ part, items }) => statusOf(part, items, (item) => free.has(item.id)));
      return { date: day, isClosed: isClosed(day, rules, start), statuses };
    });
    const datesOf = (index: number, status: string) =>
      days.filter((day) => !day.isClosed && day.statuses[index] === status).map(({ date }) => date);
    return {
      days: days.map(({ date, isClosed, statuses }) => ({ date, status: isClosed ? 'closed' : worst(statuses) })),
      parts: picked.map(({ part, name }, index) => ({
        componentId: part.componentId,
        name,
        isRequired: true,
        busyDates: datesOf(index, 'busy'),
        alternativeDates: datesOf(index, 'alternative'),
      })),
    };
  }

  /** Ціна кожної речі, сумісність і стан на вибрані дати. Без дат рахує одну добу. */
  async check({ parts, from, to }: MixCheckRequest): Promise<MixCheck> {
    const period = from && to ? { from, to } : null;
    const rules = await loadRules(this.db);
    if (period) checkPeriod(rules, period.from, period.to);
    const [stock, reasonOf, discounts] = await Promise.all([
      this.stock(typesOf(parts), period ?? undefined),
      loadConflictReasons(this.db),
      this.discounts(),
    ]);
    const picked = this.pick(parts, stock);
    const days = period ? rentalDays(period.from, period.to) : 1;
    const priceOf = (items: { dailyPrice: number; deposit?: number }[]) => calculateMixPrice({ days, items, discounts });

    const details = picked.map(({ part, name, items }) => {
      const status = statusOf(part, items, ({ isFree }) => isFree);
      // Однакові речі можуть мати різну ціну. Беремо найдешевшу вільну, а якщо всі зайняті, показуємо звичайну ціну.
      const same = items.filter((item) => isExact(item, part));
      const item = same.find(({ isFree }) => isFree);
      const { dailyPrice, deposit } = item ?? same[0]!;
      return { part, name, status, item, dailyPrice, deposit, note: noteFor(status, part, items) };
    });
    const clashes = slotClashes(picked);
    const status = worst(details.map((detail) => detail.status));
    const items = details.flatMap(({ item }) => item ?? []);
    const isWhole = items.length === parts.length && clashes.length === 0;
    const tips = parts.flatMap((part, index) =>
      parts
        .slice(index + 1)
        .flatMap(
          (other) =>
            reasonOf(
              { componentTypeId: part.componentId, color: part.color },
              { componentTypeId: other.componentId, color: other.color },
            ) ?? [],
        ),
    );
    return {
      status,
      parts: details.map(({ part, name, status, note, dailyPrice, deposit }) => ({
        ...part,
        name,
        status,
        note,
        dailyPrice,
        deposit,
      })),
      clashes,
      tips: [...new Set(tips)],
      items: isWhole ? items.map(({ id, code, name, color, size }) => ({ id, code, name, color, size })) : null,
      price: priceOf(details),
      nearest: period && status !== 'free' ? await this.nearest(parts, period, rules.horizonDays) : [],
      variants:
        period && status !== 'free'
          ? await this.variants(
              details.map((detail, index) => ({ ...detail, ...picked[index]! })),
              period,
              priceOf,
            )
          : [],
    };
  }

  /** До трьох способів узяти образ на ті самі дати: інший колір, сусідній розмір або схожа річ з іншого костюма. */
  private async variants(
    details: (Picked & { item: StockItem | undefined })[],
    period: { from: string; to: string },
    priceOf: (items: StockItem[]) => MixCheck['price'],
  ): Promise<MixCheck['variants']> {
    const blocked = details.filter(({ item }) => !item);
    const slots = sql.join(
      blocked.map(({ slot }) => sql`${slot}`),
      sql`, `,
    );
    // Схоже шукаємо серед речей для тієї самої людини: дорослої чи дитини.
    const [{ audience } = { audience: 'adult' as Audience }] = (
      await this.db.execute<{ audience: Audience }>(sql`
        select c.audience from kit_requirements r join costumes c on c.id = r.costume_id
        where r.component_type_id in (${typesOf(details.map(({ part }) => part))}) and c.is_published
        group by c.audience order by count(distinct r.component_type_id) desc limit 1`)
    ).rows;
    const similar = (
      await this.stock(sql`select ct.id from component_types ct where ct.slot in (${slots}) and ${isWornBy(audience)}`, period)
    ).filter(({ isFree }) => isFree);

    const colors = (part: MixPart) =>
      similar.filter((item) => item.componentTypeId === part.componentId && item.size === part.size);
    const sizes = (part: MixPart) =>
      similar
        .filter(
          (item) =>
            item.componentTypeId === part.componentId &&
            item.color === part.color &&
            Math.abs(sizeRank(item.size) - sizeRank(part.size)) === 1,
        )
        .sort((a, b) => sizeRank(b.size) - sizeRank(a.size));
    const others = ({ part, slot, items }: Picked) => {
      const usual = items.find((item) => isExact(item, part))!.dailyPrice;
      return similar
        .filter((item) => item.slot === slot && item.componentTypeId !== part.componentId)
        .filter(({ size }) => size === part.size || size === ONE_SIZE || part.size === ONE_SIZE)
        .sort(
          (a, b) =>
            Number(b.color === part.color) - Number(a.color === part.color) ||
            Math.abs(a.dailyPrice - usual) - Math.abs(b.dailyPrice - usual),
        );
    };
    const ways = [
      (entry: Picked) => colors(entry.part)[0],
      (entry: Picked) => sizes(entry.part)[0],
      (entry: Picked) => others(entry)[0],
    ];
    // Кожен варіант починає зі свого способу, а решту речей добирає рештою.
    const found = ways.map((way) =>
      details.map((entry) => entry.item ?? way(entry) ?? ways.map((next) => next(entry)).find((item) => item !== undefined)),
    );
    const known = new Set<string>();
    return found.flatMap((chosen) => {
      const items = chosen.filter((item) => item !== undefined);
      const key = items.map(({ id }) => id).join();
      if (items.length === 0 || known.has(key)) return [];
      known.add(key);
      const changes = details.flatMap(({ part, name, item }, index) => (item ? [] : [changeOf(part, name, chosen[index])]));
      return [{ parts: items.map(partOf), changes, price: priceOf(items) }];
    });
  }

  /** Найближчі до бажаного дня дати видачі, коли вільні всі речі разом. */
  private async nearest(parts: MixPart[], { from, to }: { from: string; to: string }, horizonDays: number): Promise<string[]> {
    const period = occupiedPeriod(sql`d`, sql`d::date + ${rentalDays(from, to) - 1}::int`);
    const everyPart = parts.map(
      ({ componentId, color, size }) => sql`exists (
        select 1 from inventory_items i
        where i.component_type_id = ${componentId} and i.color = ${color} and i.size = ${size}
          and i.condition = 'available' and ${itemIsFree(period)}
      )`,
    );
    const { rows } = await this.db.execute<{ start: string }>(sql`
      select to_char(d, 'YYYY-MM-DD') as "start"
      from generate_series(${kyivDate()}::date::timestamp, ${kyivDate()}::date + ${horizonDays}::int, interval '1 day') d
      where d::date <> ${from}::date and ${sql.join(everyPart, sql` and `)}
      order by abs(d::date - ${from}::date), d limit ${MAX_NEAREST}`);
    return rows.map(({ start }) => start).sort();
  }

  /** Речі прокату цих видів, дешевші першими. Без дат усі вважаємо вільними. */
  private async stock(types: SQL, period?: { from: string; to: string }): Promise<StockItem[]> {
    const { rows } = await this.db.execute<StockItem>(sql`
      select i.id::int as "id", i.code as "code", i.name as "name", i.color as "color", i.size as "size",
        i.component_type_id::int as "componentTypeId", ct.name as "type", ct.slot as "slot",
        i.daily_price as "dailyPrice", i.deposit as "deposit", 0 as "surcharge", true as "isRequired",
        ${period ? itemIsFree(occupiedPeriod(period.from, period.to)) : sql`true`} as "isFree"
      from inventory_items i join component_types ct on ct.id = i.component_type_id
      where i.condition = 'available' and ct.slot is not null and i.component_type_id in (${types})
      order by i.daily_price, i.id`);
    return rows;
  }

  /** Знаходить для кожної вибраної речі її вид і одиниці на складі. */
  private pick(parts: MixPart[], stock: StockItem[]): Picked[] {
    return parts.map((part) => {
      const items = stock.filter(({ componentTypeId }) => componentTypeId === part.componentId);
      if (!items.some((item) => isExact(item, part))) {
        const name = items[0] ? `«${items[0].type}» ` : '';
        throw new BadRequestException(`Речі ${name}у такому кольорі й розмірі зараз немає`);
      }
      return { part, name: items[0]!.type, slot: items[0]!.slot, items };
    });
  }

  private async discounts(): Promise<Discount[]> {
    const { rows } = await this.db.execute<{ discounts: Discount[] }>(sql`select ${discountsJson} as "discounts"`);
    return rows[0]!.discounts;
  }
}

/** Вид речі ct входить до комплекту хоча б одного опублікованого костюма для цієї аудиторії. */
const isWornBy = (audience: Audience): SQL => sql`exists (
  select 1 from kit_requirements r join costumes c on c.id = r.costume_id
  where r.component_type_id = ct.id and c.is_published and c.audience = ${audience}
)`;

const typesOf = (parts: MixPart[]): SQL =>
  sql.join(
    parts.map(({ componentId }) => sql`${componentId}::bigint`),
    sql`, `,
  );

type Status = MixCheck['status'];

function statusOf(part: MixPart, items: StockItem[], isFree: (item: StockItem) => boolean): Status {
  const free = items.filter(isFree);
  if (free.some((item) => isExact(item, part))) return 'free';
  return free.some(({ size }) => size === part.size) ? 'alternative' : 'busy';
}

const worst = (statuses: Status[]): Status =>
  statuses.includes('busy') ? 'busy' : statuses.includes('alternative') ? 'alternative' : 'free';

const listOf = (values: string[]) => [...new Set(values)].join(', ');

function noteFor(status: Status, part: MixPart, items: StockItem[]): string {
  if (status === 'free') return 'Вільно';
  const free = items.filter(({ isFree }) => isFree);
  if (status === 'alternative')
    return `Є в іншому кольорі: ${listOf(free.filter(({ size }) => size === part.size).map(({ color }) => color))}`;
  const sizes = listOf(free.filter(({ color }) => color === part.color).map(({ size }) => size));
  return sizes ? `Зайнято, вільний розмір: ${sizes}` : 'Зайнято на ці дати';
}

function changeOf(part: MixPart, name: string, item: StockItem | undefined): string {
  if (!item) return `Без речі «${name}»`;
  if (item.componentTypeId !== part.componentId) return `${item.type}, ${item.color} замість «${name}»`;
  return item.size === part.size
    ? `${name}: ${item.color} замість ${part.color}`
    : `${name}: розмір ${item.size} замість ${part.size}`;
}
