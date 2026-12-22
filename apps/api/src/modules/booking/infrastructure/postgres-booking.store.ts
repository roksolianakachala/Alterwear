import { Inject, Injectable } from '@nestjs/common';
import { HOLD_MINUTES, type Booking } from '@alterwear/shared';
import { sql, type SQL } from 'drizzle-orm';
import type { Database, DatabaseExecutor } from '../../../db/client.js';
import { DB } from '../../../db/database.module.js';
import { PostgresInventory } from '../../inventory/infrastructure/postgres-inventory.js';
import { discountsJson } from './discounts.sql.js';
import type { BookingState, BookingStore, BookingTransaction, Tariff } from '../application/booking.ports.js';

/** 23P01: спрацювало prevent_double_booking. 40P01: база розірвала взаємне блокування. */
const RETRYABLE = new Set(['23P01', '40P01']);
const MAX_ATTEMPTS = 3;

const codeOf = (error: unknown): string | undefined => {
  const source = error instanceof Error && error.cause ? error.cause : error;
  return (source as { code?: string } | undefined)?.code;
};

/** Статус з урахуванням часу: прострочений резерв є expired, навіть якщо фонова задача ще не дійшла до нього. */
export const currentStatus = sql`case when b.status = 'hold' and b.hold_expires_at <= clock_timestamp() then 'expired' else b.status::text end`;

const itemJson = (alias: SQL) => sql`json_build_object(
  'id', ${alias}.id, 'code', ${alias}.code, 'name', ${alias}.name, 'color', ${alias}.color, 'size', ${alias}.size
)`;

/** Поля броні для клієнта й менеджера. Псевдоніми: b для bookings, c для costumes. */
export const bookingColumns = sql`
  b.id::int as "id",
  ${currentStatus} as "status",
  json_build_object('id', c.id, 'title', c.title, 'imageUrl', (
    select m.url from media_assets m
    where m.costume_id = c.id and m.kind = 'photo'
    order by m.position, m.id limit 1
  )) as "costume",
  b.size as "size",
  to_char(b.start_date, 'YYYY-MM-DD') as "startDate",
  to_char(b.end_date, 'YYYY-MM-DD') as "endDate",
  b.total_price as "totalPrice",
  b.deposit as "deposit",
  case when b.status = 'hold' and b.hold_expires_at > now()
    then ceil(extract(epoch from b.hold_expires_at - now()))::int
  end as "holdSecondsLeft",
  (
    select coalesce(json_agg(${itemJson(sql`i`)} order by i.component_type_id), '[]')
    from inventory_allocations a join inventory_items i on i.id = a.inventory_item_id
    where a.booking_id = b.id
  ) as "items",
  (
    select coalesce(json_agg(json_build_object(
      'id', rr.id, 'status', rr.status, 'reason', rr.reason,
      'oldItem', ${itemJson(sql`old`)}, 'newItem', ${itemJson(sql`new`)}
    ) order by rr.id desc), '[]')
    from replacement_requests rr
    join inventory_items old on old.id = rr.old_item_id
    join inventory_items new on new.id = rr.new_item_id
    where rr.booking_id = b.id
  ) as "replacements",
  (
    select json_build_object(
      'lateDays', ret.late_days,
      'lateFee', ret.late_fee,
      'damages', coalesce(json_agg(json_build_object(
        'itemId', cr.inventory_item_id, 'state', cr.state, 'note', cr.note, 'charge', cr.charge
      ) order by cr.inventory_item_id) filter (where cr.state <> 'ok'), '[]'),
      'refund', b.deposit - ret.late_fee - coalesce(sum(cr.charge), 0)
    )
    from booking_returns ret left join condition_reports cr on cr.booking_id = ret.booking_id
    where ret.booking_id = b.id
    group by ret.booking_id
  ) as "settlement",
  (
    select json_build_object('rating', v.rating, 'text', v.text, 'status', v.status)
    from reviews v where v.booking_id = b.id
  ) as "review",
  (
    select coalesce(json_agg(json_build_object(
      'id', q.id, 'kind', q.kind, 'status', q.status, 'itemId', q.item_id, 'endDate', to_char(q.end_date, 'YYYY-MM-DD'),
      'extraPrice', q.extra_price, 'comment', q.comment, 'answer', q.answer
    ) order by q.id desc), '[]')
    from client_requests q where q.booking_id = b.id
  ) as "requests"`;

@Injectable()
export class PostgresBookingStore implements BookingStore {
  readonly inventory: PostgresInventory;

  constructor(@Inject(DB) private readonly db: Database) {
    this.inventory = new PostgresInventory(db);
  }

  async transaction<T>(work: (tx: BookingTransaction) => Promise<T>): Promise<T> {
    for (let attempt = 1; ; attempt += 1) {
      try {
        return await this.db.transaction((tx) => work(new PostgresBookingTransaction(tx)));
      } catch (error) {
        if (attempt >= MAX_ATTEMPTS || !RETRYABLE.has(codeOf(error) ?? '')) throw error;
      }
    }
  }

  async findTariff(costumeId: number) {
    const { rows } = await this.db.execute<Tariff>(sql`
      select c.daily_price as "dailyPrice", c.deposit as "deposit", ${discountsJson} as "discounts",
        (
          select coalesce(json_agg(r.component_type_id), '[]') from kit_requirements r
          where r.costume_id = c.id and r.is_required
        ) as "requiredTypes",
        (
          select coalesce(json_agg(r.component_type_id), '[]') from kit_requirements r
          where r.costume_id = c.id and not r.is_required
        ) as "optionalTypes"
      from costumes c
      where c.id = ${costumeId} and c.is_published`);
    return rows[0] ?? null;
  }

  async findItemTypes(itemIds: number[]) {
    const { rows } = await this.db.execute<{ type: number }>(sql`
      select component_type_id::int as type from inventory_items
      where id in (${sql.join(itemIds.map((id) => sql`${id}`), sql`, `)})`);
    return rows.map((row) => row.type);
  }

  async find({ id, customerId }: { id?: number; customerId?: string }): Promise<Booking[]> {
    const { rows } = await this.db.execute<Booking>(sql`
      select ${bookingColumns}
      from bookings b join costumes c on c.id = b.costume_id
      where ${id === undefined ? sql`true` : sql`b.id = ${id}`}
        and ${customerId === undefined ? sql`true` : sql`b.customer_id = ${customerId}`}
      order by b.created_at desc, b.id desc
      limit 100`);
    return rows;
  }

  async findExpiredHolds(): Promise<number[]> {
    const { rows } = await this.db.execute<{ id: number }>(sql`
      select id::int as id from bookings
      where status = 'hold' and hold_expires_at <= now()
      order by id limit 100`);
    return rows.map((row) => row.id);
  }
}

export class PostgresBookingTransaction implements BookingTransaction {
  readonly inventory: PostgresInventory;

  constructor(private readonly tx: DatabaseExecutor) {
    this.inventory = new PostgresInventory(tx);
  }

  async lockCustomer(customerId: string) {
    await this.tx.execute(sql`select 1 from profiles where id = ${customerId} for no key update`);
  }

  async findByKey(customerId: string, key: string) {
    const { rows } = await this.tx.execute<{ bookingId: number; requestHash: string }>(sql`
      select booking_id::int as "bookingId", request_hash as "requestHash"
      from idempotency_keys where customer_id = ${customerId} and key = ${key}`);
    return rows[0] ?? null;
  }

  async countActiveHolds(customerId: string) {
    const { rows } = await this.tx.execute<{ count: number }>(sql`
      select count(*)::int as count from bookings
      where customer_id = ${customerId} and status = 'hold' and hold_expires_at > now()`);
    return rows[0]!.count;
  }

  async createHold({ customerId, request, size, price, key, requestHash }: Parameters<BookingTransaction['createHold']>[0]) {
    // clock_timestamp, а не now(): запит міг чекати в черзі, а клієнт має отримати повні 15 хвилин.
    const { rows } = await this.tx.execute<{ id: number }>(sql`
      insert into bookings (customer_id, costume_id, size, start_date, end_date, total_price, deposit, hold_expires_at)
      values (
        ${customerId}, ${request.costumeId}, ${size}, ${request.from}, ${request.to},
        ${price.total}, ${price.deposit}, clock_timestamp() + make_interval(mins => ${HOLD_MINUTES})
      )
      returning id::int as id`);
    const id = rows[0]!.id;
    await this.tx.execute(sql`
      insert into idempotency_keys (customer_id, key, request_hash, booking_id)
      values (${customerId}, ${key}, ${requestHash}, ${id})`);
    await this.record(id, 'hold', customerId);
    return id;
  }

  async lockBooking(id: number) {
    // Два запити навмисно: статус читаємо вже після очікування на блокування.
    await this.tx.execute(sql`select 1 from bookings where id = ${id} for update`);
    const { rows } = await this.tx.execute<BookingState>(sql`
      select b.id::int as "id", b.customer_id as "customerId", ${currentStatus} as "status",
        to_char(b.start_date, 'YYYY-MM-DD') as "startDate"
      from bookings b where b.id = ${id}`);
    return rows[0] ?? null;
  }

  async changeStatus(id: number, status: BookingState['status'], changedBy: string | null) {
    const { rows } = await this.tx.execute<{ previous: string }>(sql`
      update bookings b set status = ${status}, hold_expires_at = null
      from (select id, status from bookings where id = ${id}) old
      where b.id = old.id returning old.status as "previous"`);
    if (status !== 'pending' && status !== 'confirmed') {
      await this.tx.execute(sql`
        update replacement_requests set status = 'cancelled', decided_at = now()
        where booking_id = ${id} and status = 'pending'`);
    }
    // Прохання, які після зміни статусу втратили сенс.
    await this.tx.execute(sql`
      update client_requests set status = 'cancelled', decided_at = now()
      where booking_id = ${id} and status = 'pending' and not (
        kind = 'replacement' and ${status} in ('pending', 'confirmed')
        or kind = 'extension' and ${status} in ('confirmed', 'issued')
      )`);
    await this.record(id, status, changedBy, rows[0]?.previous);
  }

  /** Історія та подія для сповіщень зберігаються в тій самій транзакції, тому не загубляться. */
  private async record(bookingId: number, status: BookingState['status'], changedBy: string | null, previous?: string) {
    await this.tx.execute(sql`
      insert into booking_status_history (booking_id, status, changed_by) values (${bookingId}, ${status}, ${changedBy})`);
    await this.tx.execute(sql`
      insert into outbox_events (type, payload)
      values ('booking.status_changed', ${JSON.stringify({ bookingId, status, previous, changedBy })}::jsonb)`);
  }
}
