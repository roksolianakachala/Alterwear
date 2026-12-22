import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import {
  BOOKING_TABS,
  type Analytics,
  type BookingTab,
  type Calendar,
  type Cash,
  type InventoryItem,
  type InventoryPage,
  type InventoryQuery,
  type ItemConditionChange,
  type KitItem,
  type ManagerBooking,
  type ManagerBookingDetails,
  type ManagerBookingsPage,
  type ManagerBookingsQuery,
  type Profile,
} from '@alterwear/shared';
import { sql, type SQL } from 'drizzle-orm';
import type { Database } from '../../db/client.js';
import { DB } from '../../db/database.module.js';
import { audit, journal, journalColumns } from '../admin/audit.js';
import { bookingColumns, currentStatus } from '../booking/infrastructure/postgres-booking.store.js';
import { itemIsOverdue } from '../inventory/infrastructure/availability.sql.js';
import { loadRules } from '../rules/rules.store.js';
import { rentDue } from './payments.js';

const PAGE_SIZE = 20;
const today = sql`(now() at time zone 'Europe/Kyiv')::date`;

const managerColumns = sql`${bookingColumns},
  json_build_object('fullName', p.full_name, 'email', p.email, 'phone', p.phone) as "customer",
  case when b.status = 'issued' then greatest(0, ${today} - b.end_date) else 0 end as "daysOverdue",
  case when b.status in ('pending', 'confirmed') then (
    select coalesce(json_agg(json_build_object(
      'itemId', i.id,
      'problem', case when i.condition <> 'available' then i.condition::text else 'overdue' end
    ) order by i.id), '[]')
    from inventory_allocations a join inventory_items i on i.id = a.inventory_item_id
    where a.booking_id = b.id and (i.condition <> 'available' or ${itemIsOverdue})
  ) else '[]' end as "problems"`;

const from = sql`from bookings b join costumes c on c.id = b.costume_id join profiles p on p.id = b.customer_id`;
const listOf = (values: readonly string[]) =>
  sql.join(
    values.map((value) => sql`${value}`),
    sql`, `,
  );
/** Символи % та _ у пошуку мають означати самі себе. */
const contains = (text: string) => `%${text.replace(/[\\%_]/g, '\\$&')}%`;

const itemState = sql`case
  when i.condition <> 'available' then i.condition::text
  when ${itemIsOverdue} then 'overdue'
  when exists (
    select 1 from inventory_allocations a join bookings b on b.id = a.booking_id
    where a.inventory_item_id = i.id and b.status = 'issued'
  ) then 'rented'
  when exists (
    select 1 from inventory_allocations a join bookings b on b.id = a.booking_id
    where a.inventory_item_id = i.id and b.status = 'returned' and a.occupied_period @> now()
  ) then 'cleaning'
  else 'free'
end`;

const itemColumns = sql`
  i.id::int as "id", i.code as "code", i.name as "name", i.color as "color", i.size as "size",
  i.daily_price as "dailyPrice", i.condition as "condition", ${itemState} as "state",
  case when i.condition <> 'available' then (
    select nullif(cr.note, '') from condition_reports cr
    where cr.inventory_item_id = i.id and cr.state <> 'ok'
    order by cr.booking_id desc limit 1
  ) end as "note",
  (
    select coalesce(json_agg(b.id order by b.start_date), '[]')
    from inventory_allocations a join bookings b on b.id = a.booking_id
    where a.inventory_item_id = i.id and a.released_at is null and b.status in ('pending', 'confirmed')
  ) as "bookingIds"`;

/** Читання для кабінету менеджера. Зміни виконує RentalService. */
@Injectable()
export class ManagerQueries {
  constructor(@Inject(DB) private readonly db: Database) {}

  async bookings({ tab, q, page }: ManagerBookingsQuery): Promise<ManagerBookingsPage> {
    const filters = [sql`${currentStatus} in (${listOf(BOOKING_TABS[tab])})`];
    if (q) {
      filters.push(
        sql`(b.id::text = ${q.replace(/^№/, '')} or p.email ilike ${contains(q)} or p.full_name ilike ${contains(q)})`,
      );
    }
    const where = sql.join(filters, sql` and `);
    const [items, total, counts] = await Promise.all([
      this.db.execute<ManagerBooking>(sql`
        select ${managerColumns} ${from} where ${where}
        order by ${this.order(tab)} limit ${PAGE_SIZE} offset ${(page - 1) * PAGE_SIZE}`),
      this.db.execute<{ total: number }>(sql`select count(*)::int as total ${from} where ${where}`),
      this.db.execute<{ status: string; count: number }>(sql`
        select ${currentStatus} as status, count(*)::int as count from bookings b group by 1`),
    ]);
    const countOf = (statuses: readonly string[]) =>
      counts.rows.filter((row) => statuses.includes(row.status)).reduce((sum, row) => sum + row.count, 0);
    return {
      items: items.rows,
      total: total.rows[0]!.total,
      page,
      pageSize: PAGE_SIZE,
      counts: Object.fromEntries(Object.entries(BOOKING_TABS).map(([name, statuses]) => [name, countOf(statuses)])),
    };
  }

  async booking(id: number): Promise<ManagerBookingDetails> {
    const rules = await loadRules(this.db);
    const { rows } = await this.db.execute<ManagerBookingDetails>(sql`
      select ${managerColumns},
        ${rentDue} as "rentDue",
        case when b.status = 'issued' then least(b.deposit, round(
          greatest(0, ${today} - b.end_date) * b.total_price::numeric / (b.end_date - b.start_date + 1) * ${rules.lateFeePercent}::int / 100
        ))::int else 0 end as "lateFee",
        (
          select coalesce(json_agg(d order by d.at desc), '[]')
          from (
            select ${journalColumns} from ${journal} where e.booking_id = b.id order by e.at desc, e.id desc limit 30
          ) d
        ) as "decisions",
        (
          select json_build_object('height', m.height, 'chest', m.chest, 'waist', m.waist, 'hips', m.hips)
          from measurements m where m.profile_id = b.customer_id
        ) as "measurements",
        (
          select coalesce(json_agg(json_build_object(
            'id', pay.id, 'at', pay.created_at, 'kind', pay.kind, 'method', pay.method, 'amount', pay.amount,
            'by', coalesce(by.full_name, by.email)
          ) order by pay.id), '[]')
          from payments pay left join profiles by on by.id = pay.recorded_by
          where pay.booking_id = b.id
        ) as "payments",
        (
          select coalesce(json_agg(json_build_object(
            'status', h.status, 'changedAt', h.changed_at, 'changedBy', coalesce(by.full_name, by.email), 'reason', h.reason
          ) order by h.id), '[]')
          from booking_status_history h left join profiles by on by.id = h.changed_by
          where h.booking_id = b.id
        ) as "history"
      ${from} where b.id = ${id}`);
    if (!rows[0]) throw new NotFoundException('Такої броні немає');
    return rows[0];
  }

  async items({ q, state, page }: InventoryQuery): Promise<InventoryPage> {
    const filters = [sql`true`];
    if (q) filters.push(sql`(i.name ilike ${contains(q)} or i.code ilike ${contains(q)} or i.color ilike ${contains(q)})`);
    if (state) filters.push(sql`${itemState} = ${state}`);
    const where = sql.join(filters, sql` and `);
    const [items, total] = await Promise.all([
      this.db.execute<InventoryItem>(sql`
        select ${itemColumns} from inventory_items i where ${where}
        order by i.name, i.code limit ${PAGE_SIZE} offset ${(page - 1) * PAGE_SIZE}`),
      this.db.execute<{ total: number }>(sql`select count(*)::int as total from inventory_items i where ${where}`),
    ]);
    return { items: items.rows, total: total.rows[0]!.total, page, pageSize: PAGE_SIZE };
  }

  async labels(): Promise<KitItem[]> {
    const { rows } = await this.db.execute<KitItem>(sql`
      select i.id::int as "id", i.code as "code", i.name as "name", i.color as "color", i.size as "size"
      from inventory_items i where i.condition <> 'retired' order by i.code`);
    return rows;
  }

  /** Броні місяця за костюмами. Минулі теж показуємо, скасовані ні. */
  async calendar(month: string): Promise<Calendar> {
    const first = sql`(${month} || '-01')::date`;
    const { rows } = await this.db.execute<Calendar[number]>(sql`
      select c.id::int as "costumeId", c.title as "title",
        json_agg(json_build_object('id', b.id, 'startDate', b.start_date, 'endDate', b.end_date, 'status', b.status, 'size', b.size)
          order by b.start_date, b.id) as "bookings"
      from bookings b join costumes c on c.id = b.costume_id
      where b.status in ('pending', 'confirmed', 'issued', 'returned')
        and b.start_date < ${first} + interval '1 month' and b.end_date >= ${first}
      group by c.id order by c.title`);
    return rows;
  }

  async cash(month: string): Promise<Cash> {
    const first = sql`(${month} || '-01')::timestamp at time zone 'Europe/Kyiv'`;
    const next = sql`((${month} || '-01')::timestamp + interval '1 month') at time zone 'Europe/Kyiv'`;
    const customer = sql`coalesce(p.full_name, nullif(p.email, ''), 'Клієнт')`;
    const [totals, unsettled, payments] = await Promise.all([
      this.db.execute<{ cash: number; card: number; withheld: number; depositsHeld: number }>(sql`
        select
          (select coalesce(sum(amount), 0)::int from payments
            where kind = 'rent' and method = 'cash' and created_at >= ${first} and created_at < ${next}) as "cash",
          (select coalesce(sum(amount), 0)::int from payments
            where kind = 'rent' and method = 'card' and created_at >= ${first} and created_at < ${next}) as "card",
          (
            select coalesce(sum(r.late_fee + (
              select coalesce(sum(cr.charge), 0) from condition_reports cr where cr.booking_id = r.booking_id
            )), 0)::int
            from booking_returns r where r.returned_at >= ${first} and r.returned_at < ${next}
          ) as "withheld",
          (
            select coalesce(sum(pay.amount), 0)::int from payments pay join bookings b on b.id = pay.booking_id
            where pay.kind = 'deposit' and b.status = 'issued'
          ) as "depositsHeld"`),
      this.db.execute<Cash['unsettled'][number]>(sql`
        select * from (
          select b.id::int as "bookingId", ${customer} as "customer", ${rentDue} as "rentDue"
          from bookings b join profiles p on p.id = b.customer_id
          where b.status in ('issued', 'returned', 'cancelled', 'rejected')
        ) due where "rentDue" <> 0 order by "bookingId" limit 50`),
      this.db.execute<Cash['payments'][number]>(sql`
        select pay.id::int as "id", pay.created_at as "at", pay.kind as "kind", pay.method as "method", pay.amount as "amount",
          coalesce(by.full_name, by.email) as "by", b.id::int as "bookingId", ${customer} as "customer"
        from payments pay join bookings b on b.id = pay.booking_id join profiles p on p.id = b.customer_id
        left join profiles by on by.id = pay.recorded_by
        where pay.created_at >= ${first} and pay.created_at < ${next}
        order by pay.created_at desc, pay.id desc limit 500`),
    ]);
    const { cash, card, withheld, depositsHeld } = totals.rows[0]!;
    return { rent: { cash, card }, withheld, depositsHeld, unsettled: unsettled.rows, payments: payments.rows };
  }

  async setCondition(manager: Profile, id: number, { condition }: ItemConditionChange): Promise<InventoryItem> {
    await this.db.transaction(async (tx) => {
      const { rows } = await tx.execute<{ code: string }>(sql`
        update inventory_items set condition = ${condition} where id = ${id} and condition <> ${condition} returning code`);
      const states = { available: 'справна', cleaning: 'на чистці', repair: 'у ремонті', retired: 'списана' };
      if (rows[0]) await audit(tx, manager, `Річ ${rows[0].code}: ${states[condition]}`, `/manager/items?q=${rows[0].code}`);
    });
    const { rows } = await this.db.execute<InventoryItem>(sql`select ${itemColumns} from inventory_items i where i.id = ${id}`);
    if (!rows[0]) throw new NotFoundException('Такої речі немає');
    return rows[0];
  }

  async analytics(months: number): Promise<Analytics> {
    const start = sql`(date_trunc('month', ${today}) - make_interval(months => ${months - 1}))::date`;
    const paid = sql`b.status in ('issued', 'returned') and b.start_date between ${start} and ${today}`;
    const created = sql`b.status <> 'hold' and (b.created_at at time zone 'Europe/Kyiv')::date between ${start} and ${today}`;
    const returned = sql`(r.returned_at at time zone 'Europe/Kyiv')::date between ${start} and ${today}`;
    const [now, revenue, occupancy, topCostumes, profitable, themes, outcomes, replacements, damages] = await Promise.all([
      this.db.execute<Analytics['today']>(sql`
        select count(*) filter (where status = 'pending')::int as "pending",
          count(*) filter (where status = 'confirmed' and ${today} between start_date and end_date)::int as "toIssue",
          count(*) filter (where status = 'issued')::int as "issued",
          count(*) filter (where status = 'issued' and end_date < ${today})::int as "overdue",
          (select count(*)::int from inventory_items where condition = 'repair') as "inRepair"
        from bookings`),
      this.db.execute<Analytics['revenue'][number]>(sql`
        select to_char(m, 'YYYY-MM') as "month", coalesce(sum(b.total_price), 0)::int as "total", count(b.id)::int as "bookings"
        from generate_series(${start}::timestamp, ${today}::timestamp, interval '1 month') m
        left join bookings b on ${paid} and date_trunc('month', b.start_date::timestamp) = m
        group by m order by m`),
      this.db.execute<Analytics['occupancy'][number]>(sql`
        select ct.name as "name", count(*)::int as "items",
          round(100.0 * sum(coalesce(busy.days, 0)) / (count(*) * (${today} - ${start} + 1)), 1)::float as "percent"
        from inventory_items i
        join component_types ct on ct.id = i.component_type_id
        left join lateral (
          select sum(least(b.end_date, ${today}) - greatest(b.start_date, ${start}) + 1) as days
          from inventory_allocations a join bookings b on b.id = a.booking_id
          where a.inventory_item_id = i.id and b.status in ('issued', 'returned')
            and b.start_date <= ${today} and b.end_date >= ${start}
        ) busy on true
        where i.condition <> 'retired'
        group by ct.id order by "percent" desc, ct.name limit 10`),
      this.db.execute<Analytics['topCostumes'][number]>(sql`
        select c.id::int as "id", c.title as "title", count(*)::int as "bookings", sum(b.total_price)::int as "total"
        from bookings b join costumes c on c.id = b.costume_id
        where ${paid}
        group by c.id order by "bookings" desc, "total" desc, c.id limit 5`),
      this.db.execute<Analytics['profitable'][number]>(sql`
        select c.id::int as "id", c.title as "title", count(*)::int as "bookings",
          sum(b.total_price + coalesce(r.late_fee, 0) + coalesce((
            select sum(cr.charge) from condition_reports cr where cr.booking_id = b.id
          ), 0))::int as "total"
        from bookings b join costumes c on c.id = b.costume_id left join booking_returns r on r.booking_id = b.id
        where ${paid}
        group by c.id order by "total" desc, c.id limit 5`),
      this.db.execute<Analytics['themes'][number]>(sql`
        select t.name as "name", count(*)::int as "bookings", sum(b.total_price)::int as "total"
        from bookings b join costume_themes ct on ct.costume_id = b.costume_id join themes t on t.id = ct.theme_id
        where ${paid}
        group by t.id order by "bookings" desc, "total" desc, t.id`),
      this.db.execute<Analytics['outcomes']>(sql`
        select count(*)::int as "all",
          count(*) filter (where b.status = 'cancelled' and h.changed_by = b.customer_id)::int as "cancelledByClient",
          count(*) filter (where b.status = 'cancelled' and h.changed_by is distinct from b.customer_id)::int as "cancelledByManager",
          count(*) filter (where b.status = 'rejected')::int as "rejected",
          count(*) filter (where b.status = 'expired')::int as "expired"
        from bookings b
        left join lateral (
          select changed_by from booking_status_history where booking_id = b.id order by id desc limit 1
        ) h on true
        where ${created}`),
      this.db.execute<Analytics['replacements']>(sql`
        select count(*)::int as "all", count(*) filter (where status = 'accepted')::int as "accepted",
          count(*) filter (where status = 'declined')::int as "declined"
        from replacement_requests where (created_at at time zone 'Europe/Kyiv')::date between ${start} and ${today}`),
      this.db.execute<Analytics['damages']>(sql`
        with reports as (
          select cr.state, cr.charge, ct.name
          from condition_reports cr join booking_returns r on r.booking_id = cr.booking_id
          join inventory_items i on i.id = cr.inventory_item_id join component_types ct on ct.id = i.component_type_id
          where cr.state <> 'ok' and ${returned}
        )
        select count(*) filter (where state = 'damaged')::int as "damaged", count(*) filter (where state = 'lost')::int as "lost",
          coalesce(sum(charge), 0)::int as "charged",
          (
            select coalesce(json_agg(top), '[]')
            from (select name, count(*)::int as count from reports group by name order by 2 desc, 1 limit 5) top
          ) as "items"
        from reports`),
    ]);
    return {
      today: now.rows[0]!,
      revenue: revenue.rows,
      occupancy: occupancy.rows,
      topCostumes: topCostumes.rows,
      profitable: profitable.rows,
      themes: themes.rows,
      outcomes: outcomes.rows[0]!,
      replacements: replacements.rows[0]!,
      damages: damages.rows[0]!,
    };
  }

  private order(tab: BookingTab): SQL {
    if (tab === 'closed') return sql`b.id desc`;
    // Згори те, що горить: найближча видача або найдавніше повернення.
    return tab === 'issued' ? sql`b.end_date, b.id` : sql`b.start_date, b.id`;
  }
}
