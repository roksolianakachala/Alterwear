import { BOOKING_HORIZON_DAYS, rentalDays } from '@alterwear/shared';
import { sql } from 'drizzle-orm';
import type { DatabaseExecutor } from '../../../db/client.js';
import type { InventoryReservationPort, KitItem, KitRequest } from '../application/inventory-reservation.port.js';
import { isNeeded, itemFits, itemIsFree, kitIsAvailable, occupiedPeriod } from './availability.sql.js';

export class PostgresInventory implements InventoryReservationPort {
  constructor(private readonly db: DatabaseExecutor) {}

  async findKit({ costumeId, size, from, to, extras }: KitRequest): Promise<KitItem[] | null> {
    // Лівий join лишає рядок і для позиції без вільної речі: тоді id порожній.
    const { rows } = await this.db.execute<{ [K in keyof KitItem]: KitItem[K] | (K extends 'id' ? null : never) }>(sql`
      select free.id::int as "id",
        r.component_type_id::int as "componentTypeId",
        r.is_required as "isRequired",
        free.daily_price as "dailyPrice"
      from kit_requirements r
      left join lateral (
        select i.id, i.daily_price
        from inventory_items i
        where i.component_type_id = r.component_type_id
          and ${itemFits(size)}
          and ${itemIsFree(occupiedPeriod(from, to))}
        order by i.daily_price, i.id
        limit 1
      ) free on true
      where r.costume_id = ${costumeId} and ${isNeeded(extras)}
      order by r.component_type_id`);
    const items = rows.filter((row): row is KitItem => row.id !== null);
    return items.length > 0 && items.length === rows.length ? items : null;
  }

  async lockKit(request: KitRequest): Promise<KitItem[] | null> {
    // 1. Блокуємо всі речі-кандидати в порядку id. Сталий порядок не дає двом
    //    запитам чекати один на одного по колу.
    await this.db.execute(sql`
      select i.id
      from inventory_items i
      join kit_requirements r on r.component_type_id = i.component_type_id
      where r.costume_id = ${request.costumeId} and ${isNeeded(request.extras)} and ${itemFits(request.size)}
      order by i.id
      for update of i`);
    // 2. Знімаємо прострочені резерви, інакше обмеження в базі вважало б речі зайнятими.
    await this.releaseExpiredFor(request);
    // 3. Новий запит бачить усе, що встигли записати інші, поки ми чекали на блокування.
    return this.findKit(request);
  }

  async findNearestStart({ costumeId, size, from, to, extras }: KitRequest): Promise<string | null> {
    const length = rentalDays(from, to) - 1;
    const { rows } = await this.db.execute<{ start: string }>(sql`
      select to_char(d, 'YYYY-MM-DD') as start
      from generate_series(
        ${from}::date::timestamp,
        (now() at time zone 'Europe/Kyiv')::date + ${BOOKING_HORIZON_DAYS}::int,
        interval '1 day'
      ) d
      where ${kitIsAvailable(sql`${costumeId}`, size, occupiedPeriod(sql`d`, sql`d::date + ${length}::int`), extras)}
      order by d
      limit 1`);
    return rows[0]?.start ?? null;
  }

  async allocate(bookingId: number, items: KitItem[], from: string, to: string): Promise<void> {
    await this.db.execute(sql`
      insert into inventory_allocations (booking_id, inventory_item_id, occupied_period)
      values ${sql.join(
        items.map((item) => sql`(${bookingId}, ${item.id}, ${occupiedPeriod(from, to)})`),
        sql`, `,
      )}`);
  }

  async release(bookingId: number): Promise<void> {
    await this.db.execute(sql`
      update inventory_allocations set released_at = now()
      where booking_id = ${bookingId} and released_at is null`);
  }

  /**
   * Спершу блокуємо самі броні: якщо клієнт саме зараз підтверджує резерв,
   * чекаємо на результат і не забираємо речі в підтвердженої броні.
   */
  private async releaseExpiredFor({ costumeId, extras }: KitRequest): Promise<void> {
    await this.db.execute(sql`
      with expired as (
        select b.id
        from bookings b
        where b.status = 'hold' and b.hold_expires_at <= clock_timestamp()
          and exists (
            select 1
            from inventory_allocations a
            join inventory_items i on i.id = a.inventory_item_id
            join kit_requirements r on r.component_type_id = i.component_type_id
            where a.booking_id = b.id and a.released_at is null
              and r.costume_id = ${costumeId} and ${isNeeded(extras)}
          )
        order by b.id
        for update of b
      )
      update inventory_allocations a set released_at = now()
      from expired
      where a.booking_id = expired.id and a.released_at is null`);
  }
}
