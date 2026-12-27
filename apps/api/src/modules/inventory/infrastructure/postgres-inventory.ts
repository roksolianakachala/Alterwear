import { rentalDays } from '@alterwear/shared';
import { sql, type SQL } from 'drizzle-orm';
import type { DatabaseExecutor } from '../../../db/client.js';
import type { AllocatedItem, InventoryReservationPort, KitItem, KitRequest } from '../application/inventory-reservation.port.js';
import { loadRules } from '../../rules/rules.store.js';
import { solveKit } from '../domain/kit-solver.js';
import { isNeeded, itemFits, itemIsChosen, itemIsFree, kitIsAvailable, occupiedPeriod } from './availability.sql.js';
import { loadConflicts, loadKitPositions } from './kit-candidates.js';

const suitable = ({ size, items }: KitRequest): SQL => {
  if (items) return itemIsChosen(items);
  if (size) return itemFits(size);
  throw new Error('Потрібен розмір або список речей');
};

/** Речі, з яких можна скласти замовлення, як умова на річ i. */
const candidates = (request: KitRequest): SQL =>
  request.costumeId === undefined
    ? suitable(request)
    : sql`${suitable(request)} and exists (
        select 1 from kit_requirements r
        where r.costume_id = ${request.costumeId} and r.component_type_id = i.component_type_id and ${isNeeded(request.extras)}
      )`;

export class PostgresInventory implements InventoryReservationPort {
  constructor(private readonly db: DatabaseExecutor) {}

  async findKit(request: KitRequest): Promise<KitItem[] | null> {
    if (request.costumeId === undefined) return this.findItems(request);
    const kitPositions = await loadKitPositions(this.db, {
      positions: sql`r.costume_id = ${request.costumeId} and ${isNeeded(request.extras)}`,
      matches: suitable(request),
      period: occupiedPeriod(request.from, request.to),
    });
    const variants = kitPositions.map(({ items }) =>
      items.map((item) => ({ id: item.id, cost: item.isRequired ? item.surcharge : item.dailyPrice, penalty: 0, item })),
    );
    // Найдешевший комплект, де речі пасують одна до одної. Коли клієнт сам назвав речі,
    // сумісністю поступаємося: таку бронь перегляне працівник.
    const conflicts = await loadConflicts(this.db);
    const solution = solveKit(variants, { conflicts: (a, b) => conflicts(a.item, b.item) }) ?? (request.items ? solveKit(variants) : null);
    return solution?.items.map(({ item }) => item) ?? null;
  }

  /** Власний образ: кожна з вибраних речей має бути вільною. */
  private async findItems({ items = [], from, to }: KitRequest): Promise<KitItem[] | null> {
    const { rows } = await this.db.execute<KitItem>(sql`
      select i.id::int as "id", i.code as "code", i.name as "name", i.color as "color", i.size as "size",
        i.component_type_id::int as "componentTypeId", true as "isRequired",
        i.daily_price as "dailyPrice", i.deposit as "deposit", 0 as "surcharge"
      from inventory_items i where ${itemIsChosen(items)} and ${itemIsFree(occupiedPeriod(from, to))} order by i.id`);
    return rows.length === items.length ? rows : null;
  }

  async lockKit(request: KitRequest): Promise<KitItem[] | null> {
    // 1. Блокуємо всі речі-кандидати в порядку id. Сталий порядок не дає двом
    //    запитам чекати один на одного по колу.
    await this.db.execute(sql`
      select i.id from inventory_items i where ${candidates(request)} order by i.id for update`);
    // 2. Знімаємо прострочені резерви, інакше обмеження в базі вважало б речі зайнятими.
    await this.releaseExpiredHolds(sql`exists (
      select 1 from inventory_items i where i.id = a.inventory_item_id and ${candidates(request)}
    )`);
    // 3. Новий запит бачить усе, що встигли записати інші, поки ми чекали на блокування.
    return this.findKit(request);
  }

  async findNearestStart(request: KitRequest): Promise<string | null> {
    const { costumeId, from, to, extras } = request;
    const length = rentalDays(from, to) - 1;
    const { horizonDays } = await loadRules(this.db);
    const period = occupiedPeriod(sql`d`, sql`d::date + ${length}::int`);
    const isAvailable =
      costumeId === undefined
        ? sql`(select count(*) from inventory_items i where ${suitable(request)} and ${itemIsFree(period)}) = ${request.items?.length ?? 0}::int`
        : kitIsAvailable(sql`${costumeId}`, suitable(request), period, extras);
    const { rows } = await this.db.execute<{ start: string }>(sql`
      select to_char(d, 'YYYY-MM-DD') as start
      from generate_series(
        ${from}::date::timestamp,
        (now() at time zone 'Europe/Kyiv')::date + ${horizonDays}::int,
        interval '1 day'
      ) d
      where ${isAvailable}
      order by d
      limit 1`);
    return rows[0]?.start ?? null;
  }

  async allocate(bookingId: number, items: AllocatedItem[], from: string, to: string): Promise<void> {
    await this.db.execute(sql`
      insert into inventory_allocations (booking_id, inventory_item_id, daily_price, deposit, occupied_period)
      values ${sql.join(
        items.map((item) => sql`(${bookingId}, ${item.id}, ${item.dailyPrice ?? null}::int, ${item.deposit ?? null}::int, ${occupiedPeriod(from, to)})`),
        sql`, `,
      )}`);
  }

  async release(bookingId: number): Promise<void> {
    await this.db.execute(sql`
      update inventory_allocations set released_at = now()
      where booking_id = ${bookingId} and released_at is null`);
  }

  /**
   * Звільняє речі прострочених резервів. scope: умова на рядок a з inventory_allocations.
   * Спершу блокуємо самі броні: якщо клієнт саме зараз підтверджує резерв,
   * чекаємо на результат і не забираємо речі в підтвердженої броні.
   */
  async releaseExpiredHolds(scope: SQL): Promise<void> {
    await this.db.execute(sql`
      with expired as (
        select b.id
        from bookings b
        where b.status = 'hold' and b.hold_expires_at <= clock_timestamp()
          and exists (
            select 1 from inventory_allocations a
            where a.booking_id = b.id and a.released_at is null and ${scope}
          )
        order by b.id
        for update of b
      )
      update inventory_allocations a set released_at = now()
      from expired
      where a.booking_id = expired.id and a.released_at is null`);
  }
}
