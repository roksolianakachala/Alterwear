import { Inject, Injectable } from '@nestjs/common';
import type { Booking, Check, Discount, ExceptionKind, RentalRules } from '@alterwear/shared';
import { sql, type SQL } from 'drizzle-orm';
import type { Database, DatabaseExecutor } from '../../../db/client.js';
import { DB } from '../../../db/database.module.js';
import { auditDecision } from '../../admin/audit.js';
import { raiseException, resolveExceptions } from '../../automation/exceptions.js';
import { replaceAutomatically } from '../../compatibility/replacements.js';
import { audienceOfType, itemIsOverdue } from '../../inventory/infrastructure/availability.sql.js';
import { loadConflictReasons } from '../../inventory/infrastructure/kit-candidates.js';
import { PostgresInventory } from '../../inventory/infrastructure/postgres-inventory.js';
import { rentDue } from '../../rental/payments.js';
import { closeCancelledTailoring } from '../../tailoring/cancelled-booking.js';
import { discountsJson } from './discounts.sql.js';
import { loadRules } from '../../rules/rules.store.js';
import type { BookingState, BookingStore, BookingTransaction, KitState, MixItem, StatusChange, Tariff } from '../application/booking.ports.js';

/** 23P01: спрацювало prevent_double_booking. 40P01: база розірвала взаємне блокування. */
const RETRYABLE = new Set(['23P01', '40P01']);
const MAX_ATTEMPTS = 3;

const codeOf = (error: unknown): string | undefined => {
  const source = error instanceof Error && error.cause ? error.cause : error;
  return (source as { code?: string } | undefined)?.code;
};

/** Статус з урахуванням часу: прострочений резерв є expired, навіть якщо фонова задача ще не дійшла до нього. */
export const currentStatus = sql`case when b.status = 'hold' and b.hold_expires_at <= clock_timestamp() then 'expired' else b.status::text end`;

/** Скільки коштує скасувати бронь b зараз. Для скасованої: скільки вже утримано. */
export const cancelFeeNow = sql`(case
  when b.status = 'cancelled' then b.cancel_fee
  when b.status = 'confirmed' then (
    case when b.start_date - (now() at time zone 'Europe/Kyiv')::date < b.free_cancel_days
      then round((b.total_price - b.sewing_fee) * b.late_cancel_percent / 100.0) else 0 end
    -- Пошиття вже почалося: доплату за нього не повертаємо.
    + case when exists (
        select 1 from tailoring_orders t where t.booking_id = b.id and t.status in ('sewing', 'fitting', 'ready')
      ) then b.sewing_fee else 0 end
  )
  else 0
end)::int`;

/** Повторює транзакцію, якщо база розірвала її через одночасну роботу з тими самими речами. */
export async function runTransaction<T>(db: Database, work: (tx: DatabaseExecutor) => Promise<T>): Promise<T> {
  for (let attempt = 1; ; attempt += 1) {
    try {
      return await db.transaction(work);
    } catch (error) {
      if (attempt >= MAX_ATTEMPTS || !RETRYABLE.has(codeOf(error) ?? '')) throw error;
    }
  }
}

/** Які випадки втрачають сенс із новим статусом. Завершена бронь закриває всі. */
const SETTLED_BY: Partial<Record<BookingState['status'], ExceptionKind[]>> = {
  hold: [],
  pending: [],
  confirmed: ['confirmation'],
  issued: ['confirmation', 'replacement', 'no_show', 'failure', 'sewing'],
};

const itemFields = (alias: SQL) => sql`
  'id', ${alias}.id, 'code', ${alias}.code, 'name', ${alias}.name, 'color', ${alias}.color, 'size', ${alias}.size`;
const itemJson = (alias: SQL) => sql`json_build_object(${itemFields(alias)})`;

/** Назва костюма c або власного образу з броні b. */
export const bookingTitle = sql`coalesce(c.title, b.look_name)`;

/** Поля броні для клієнта й менеджера. Псевдоніми: b для bookings, c для costumes. */
export const bookingColumns = sql`
  b.id::int as "id",
  ${currentStatus} as "status",
  json_build_object('id', c.id, 'title', ${bookingTitle}, 'imageUrl', (
    select m.url from media_assets m
    where m.costume_id = c.id and m.kind = 'photo'
    order by m.position, m.id limit 1
  )) as "costume",
  coalesce(c.audience, (
    select (${audienceOfType(sql`i.component_type_id`)}) from inventory_allocations a join inventory_items i on i.id = a.inventory_item_id
    where a.booking_id = b.id order by i.component_type_id limit 1
  ), 'adult') as "audience",
  b.size as "size",
  to_char(b.start_date, 'YYYY-MM-DD') as "startDate",
  to_char(b.end_date, 'YYYY-MM-DD') as "endDate",
  b.total_price as "totalPrice",
  b.deposit as "deposit",
  b.sewing_fee as "sewingFee",
  (
    select json_build_object('id', t.id, 'status', t.status, 'isPublished', c.is_published)
    from tailoring_orders t where t.booking_id = b.id
  ) as "tailoring",
  (
    select json_build_object('id', f.id, 'title', f.title, 'bookings', (
      select json_agg(json_build_object('id', b.id, 'title', ${bookingTitle}, 'status', ${currentStatus}) order by b.id)
      from bookings b left join costumes c on c.id = b.costume_id where b.family_id = f.id
    ))
    from family_bookings f where f.id = b.family_id
  ) as "family",
  ${rentDue} as "rentDue",
  case when b.status = 'hold' and b.hold_expires_at > now()
    then ceil(extract(epoch from b.hold_expires_at - now()))::int
  end as "holdSecondsLeft",
  (
    select coalesce(json_agg(json_build_object(
      ${itemFields(sql`i`)}, 'componentId', i.component_type_id, 'dailyPrice', a.daily_price, 'deposit', a.deposit
    ) order by i.component_type_id), '[]')
    from inventory_allocations a join inventory_items i on i.id = a.inventory_item_id
    where a.booking_id = b.id
  ) as "items",
  (
    select coalesce(json_agg(json_build_object(
      'id', rr.id, 'status', rr.status, 'reason', rr.reason, 'priceDiff', rr.price_diff,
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
  ) as "requests",
  (select h.reason from booking_status_history h where h.booking_id = b.id order by h.id desc limit 1) as "statusReason",
  case when b.free_cancel_days is not null
    then json_build_object('freeDays', b.free_cancel_days, 'latePercent', b.late_cancel_percent)
  end as "cancelTerms",
  ${cancelFeeNow} as "cancelFee"`;

@Injectable()
export class PostgresBookingStore implements BookingStore {
  readonly inventory: PostgresInventory;

  constructor(@Inject(DB) private readonly db: Database) {
    this.inventory = new PostgresInventory(db);
  }

  transaction<T>(work: (tx: BookingTransaction) => Promise<T>): Promise<T> {
    return runTransaction(this.db, (tx) => work(new PostgresBookingTransaction(tx)));
  }

  rules() {
    return loadRules(this.db);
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

  async findMixItems(itemIds: number[]) {
    if (itemIds.length === 0) return [];
    const { rows } = await this.db.execute<MixItem>(sql`
      select i.id::int as "id", i.name as "name", ct.slot as "slot",
        (
          select coalesce(json_agg(distinct c.audience), '[]')
          from kit_requirements r join costumes c on c.id = r.costume_id
          where r.component_type_id = ct.id and c.is_published
        ) as "audiences"
      from inventory_items i join component_types ct on ct.id = i.component_type_id
      where i.condition = 'available' and i.id in (${sql.join(itemIds.map((id) => sql`${id}`), sql`, `)})`);
    return rows;
  }

  async findDiscounts() {
    const { rows } = await this.db.execute<{ discounts: Discount[] }>(sql`select ${discountsJson} as "discounts"`);
    return rows[0]!.discounts;
  }

  async findFamilySet(id: number) {
    const { rows } = await this.db.execute<{ title: string; costumeIds: number[] }>(sql`
      select s.title as "title", (
        select coalesce(json_agg(m.costume_id), '[]') from family_set_costumes m where m.set_id = s.id
      ) as "costumeIds"
      from family_sets s where s.id = ${id}`);
    return rows[0] ?? null;
  }

  async findFamily({ id, customerId }: { id: number; customerId?: string }) {
    const { rows } = await this.db.execute<{ id: number; title: string }>(sql`
      select id::int as "id", title from family_bookings
      where id = ${id} and ${customerId === undefined ? sql`true` : sql`customer_id = ${customerId}`}`);
    return rows[0] ?? null;
  }

  async find({ id, familyId, customerId }: { id?: number; familyId?: number; customerId?: string }): Promise<Booking[]> {
    const { rows } = await this.db.execute<Booking>(sql`
      select ${bookingColumns}
      from bookings b left join costumes c on c.id = b.costume_id
      where ${id === undefined ? sql`true` : sql`b.id = ${id}`}
        and ${familyId === undefined ? sql`true` : sql`b.family_id = ${familyId}`}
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

  async findPending(): Promise<number[]> {
    const { rows } = await this.db.execute<{ id: number }>(sql`
      select id::int as id from bookings where status = 'pending' order by id limit 200`);
    return rows.map((row) => row.id);
  }
}

export class PostgresBookingTransaction implements BookingTransaction {
  readonly inventory: PostgresInventory;

  constructor(private readonly tx: DatabaseExecutor) {
    this.inventory = new PostgresInventory(tx);
  }

  rules() {
    return loadRules(this.tx);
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
      select count(distinct coalesce(family_id, -id))::int as count from bookings
      where customer_id = ${customerId} and status = 'hold' and hold_expires_at > now()`);
    return rows[0]!.count;
  }

  async createHold({ customerId, request, size, price, rules, idempotency, familyId }: Parameters<BookingTransaction['createHold']>[0]) {
    // clock_timestamp, а не now(): запит міг чекати в черзі, а клієнт має отримати увесь строк резерву.
    const { rows } = await this.tx.execute<{ id: number }>(sql`
      insert into bookings (
        customer_id, costume_id, look_name, family_id, size, start_date, end_date, total_price, deposit, free_cancel_days, late_cancel_percent, hold_expires_at
      )
      values (
        ${customerId}, ${request.costumeId ?? null}, ${request.costumeId ? null : request.lookName || 'Власний образ'}, ${familyId ?? null}, ${size}, ${request.from}, ${request.to},
        ${price.total}, ${price.deposit}, ${rules.freeCancelDays}, ${rules.lateCancelPercent},
        clock_timestamp() + make_interval(mins => ${rules.holdMinutes})
      )
      returning id::int as id`);
    const id = rows[0]!.id;
    if (idempotency) {
      await this.tx.execute(sql`
        insert into idempotency_keys (customer_id, key, request_hash, booking_id)
        values (${customerId}, ${idempotency.key}, ${idempotency.requestHash}, ${id})`);
    }
    await this.record(id, 'hold', { changedBy: customerId });
    return id;
  }

  async createFamily(customerId: string, title: string) {
    const { rows } = await this.tx.execute<{ id: number }>(sql`
      insert into family_bookings (customer_id, title) values (${customerId}, ${title}) returning id::int as id`);
    return rows[0]!.id;
  }

  async findRelatives(bookingId: number) {
    const { rows } = await this.tx.execute<{ id: number }>(sql`
      select other.id::int as id from bookings b join bookings other on other.family_id = b.family_id
      where b.id = ${bookingId} order by other.id`);
    return rows.map((row) => row.id);
  }

  async lockItemsOf(bookingIds: number[]) {
    await this.tx.execute(sql`
      select 1 from inventory_items i
      where i.id in (
        select inventory_item_id from inventory_allocations
        where released_at is null and booking_id in (${sql.join(bookingIds.map((id) => sql`${id}`), sql`, `)})
      )
      order by i.id for update`);
  }

  async lockBooking(id: number) {
    // Два запити навмисно: статус читаємо вже після очікування на блокування.
    await this.tx.execute(sql`select 1 from bookings where id = ${id} for update`);
    const { rows } = await this.tx.execute<BookingState>(sql`
      select b.id::int as "id", b.customer_id as "customerId", ${currentStatus} as "status",
        to_char(b.start_date, 'YYYY-MM-DD') as "startDate", to_char(b.end_date, 'YYYY-MM-DD') as "endDate",
        ${cancelFeeNow} as "cancelFee"
      from bookings b where b.id = ${id}`);
    return rows[0] ?? null;
  }

  async changeStatus(id: number, status: BookingState['status'], change: StatusChange) {
    const { rows } = await this.tx.execute<{ previous: string }>(sql`
      update bookings b set status = ${status}, hold_expires_at = null, cancel_fee = ${change.cancelFee ?? 0}
      from (select id, status from bookings where id = ${id}) old
      where b.id = old.id returning old.status as "previous"`);
    if (status !== 'pending' && status !== 'confirmed') {
      await this.tx.execute(sql`
        update replacement_requests set status = 'cancelled', decided_at = now()
        where booking_id = ${id} and status = 'pending'`);
    }
    if (status === 'cancelled') await closeCancelledTailoring(this.tx, id, change.changedBy);
    // Прохання, які після зміни статусу втратили сенс.
    await this.tx.execute(sql`
      update client_requests set status = 'cancelled', decided_at = now()
      where booking_id = ${id} and status = 'pending' and not (
        kind = 'replacement' and ${status} in ('pending', 'confirmed')
        or kind = 'extension' and ${status} in ('confirmed', 'issued')
      )`);
    const actor = change.changedBy === null ? null : { id: change.changedBy };
    await resolveExceptions(this.tx, { bookingId: id, kinds: SETTLED_BY[status] }, 'Статус броні змінився', actor);
    await this.record(id, status, change, rows[0]?.previous);
  }

  async lockKitState(id: number): Promise<KitState> {
    await this.tx.execute(sql`
      select 1 from inventory_items i
      where i.id in (select inventory_item_id from inventory_allocations where booking_id = ${id} and released_at is null)
      order by i.id for update`);
    // Новий запит бачить усе, що встигли змінити інші, поки ми чекали на блокування.
    const { rows } = await this.tx.execute<{
      totalPrice: number;
      isMix: boolean;
      missingParts: string[];
      items: (KitState['items'][number] & { componentTypeId: number; color: string })[];
    }>(sql`
      select b.total_price as "totalPrice", b.costume_id is null as "isMix",
        (
          select coalesce(json_agg(ct.name order by ct.id), '[]')
          from kit_requirements r join component_types ct on ct.id = r.component_type_id
          where r.costume_id = b.costume_id and r.is_required and not exists (
            select 1 from inventory_allocations a join inventory_items i on i.id = a.inventory_item_id
            where a.booking_id = b.id and a.released_at is null and i.component_type_id = r.component_type_id
          )
        ) as "missingParts",
        (
          select coalesce(json_agg(json_build_object(
            'id', i.id, 'name', i.name, 'color', i.color, 'componentTypeId', i.component_type_id,
            'problem', case
              when i.condition <> 'available' then i.condition::text
              when ${itemIsOverdue} then 'overdue'
              when exists (
                select 1 from inventory_allocations other join bookings holder on holder.id = other.booking_id
                where other.inventory_item_id = i.id and other.booking_id <> b.id and other.released_at is null
                  and other.occupied_period && a.occupied_period
                  and not (holder.status = 'hold' and holder.hold_expires_at <= clock_timestamp())
              ) then 'busy'
            end
          ) order by i.id), '[]')
          from inventory_allocations a join inventory_items i on i.id = a.inventory_item_id
          where a.booking_id = b.id and a.released_at is null
        ) as "items"
      from bookings b where b.id = ${id}`);
    const { items, isMix, ...state } = rows[0]!;
    const conflictOf = await loadConflictReasons(this.tx);
    // У власному образі незвичне поєднання кольорів вибрав сам клієнт.
    const conflicts = isMix ? [] : items.flatMap((item, index) => items.slice(index + 1).flatMap((other) => conflictOf(item, other) ?? []));
    return {
      ...state,
      conflicts: [...new Set(conflicts)],
      items: items.map(({ id, name, problem }) => ({ id, name, problem })),
    };
  }

  replaceItem(id: number, item: { id: number; name: string }, problem: string, rules: RentalRules) {
    return replaceAutomatically(this.tx, { bookingId: id, item, problem, rules });
  }

  recordDecision(id: number, text: string, checks: Check[]) {
    return auditDecision(this.tx, id, text, checks);
  }

  requestReview(id: number, text: string, checks: Check[]) {
    return raiseException(this.tx, { kind: 'confirmation', bookingId: id, text, details: checks });
  }

  /** Історія та подія для сповіщень зберігаються в тій самій транзакції, тому не загубляться. */
  private async record(
    bookingId: number,
    status: BookingState['status'],
    { changedBy, reason, cancelFee }: StatusChange,
    previous?: string,
  ) {
    await this.tx.execute(sql`
      insert into booking_status_history (booking_id, status, changed_by, reason)
      values (${bookingId}, ${status}, ${changedBy}, ${reason || null})`);
    // Про підтвердження чи прострочення родині пишемо один раз, а не за кожен костюм.
    const { rows } = await this.tx.execute<{ title: string; isKnown: boolean }>(sql`
      select f.title as "title", exists (
        select 1 from bookings other join booking_status_history h on h.booking_id = other.id
        where other.family_id = f.id and other.id <> b.id and h.status = ${status}
      ) as "isKnown"
      from bookings b join family_bookings f on f.id = b.family_id
      where b.id = ${bookingId} and ${status} in ('confirmed', 'expired')`);
    if (rows[0]?.isKnown) return;
    await this.tx.execute(sql`
      insert into outbox_events (type, payload)
      values ('booking.status_changed', ${JSON.stringify({ bookingId, status, previous, changedBy, reason, cancelFee, family: rows[0]?.title })}::jsonb)`);
  }
}
