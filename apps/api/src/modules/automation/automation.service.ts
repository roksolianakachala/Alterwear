import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import type { AutomationDecision, ExceptionsPage, ExceptionsQuery, Overview, Profile, RentalException } from '@alterwear/shared';
import { sql } from 'drizzle-orm';
import type { Database } from '../../db/client.js';
import { DB } from '../../db/database.module.js';
import { audit, journal, journalColumns } from '../admin/audit.js';
import { bookingTitle } from '../booking/infrastructure/postgres-booking.store.js';
import { itemIsOverdue, itemState } from '../inventory/infrastructure/availability.sql.js';

const PAGE_SIZE = 20;
const today = sql`(now() at time zone 'Europe/Kyiv')::date`;
const recent = sql`now() - interval '30 days'`;

/** Центр моніторингу: що система зробила сама й де потрібна людина. */
@Injectable()
export class AutomationService {
  constructor(@Inject(DB) private readonly db: Database) {}

  async overview(): Promise<Overview> {
    const [open, now, automation, decisions] = await Promise.all([
      this.db.execute<{ count: number }>(sql`select count(*)::int as count from exceptions where resolved_at is null`),
      this.db.execute<Overview['today']>(sql`
        select count(*) filter (where status = 'confirmed' and ${today} between start_date and end_date)::int as "toIssue",
          count(*) filter (where status = 'issued' and end_date = ${today})::int as "toReturn",
          count(*) filter (where status = 'issued' and end_date < ${today})::int as "overdue",
          (select count(*)::int from inventory_items i where ${itemState} = 'cleaning') as "cleaning",
          (select count(*)::int from inventory_items where condition = 'repair') as "repair",
          (select count(*)::int from tailoring_orders where status = 'review') as "tailoring"
        from bookings`),
      this.db.execute<Overview['automation']>(sql`
        select
          (select count(*)::int from booking_status_history
            where status = 'confirmed' and changed_by is null and changed_at > ${recent}) as "confirmedAuto",
          (select count(*)::int from booking_status_history
            where status = 'confirmed' and changed_by is not null and changed_at > ${recent}) as "confirmedManually",
          (select count(*)::int from client_requests
            where kind = 'extension' and status = 'accepted' and decided_by is null and decided_at > ${recent}) as "extendedAuto",
          (select count(*)::int from replacement_requests
            where status = 'accepted' and created_by is null and decided_at > ${recent}) as "replacedAuto",
          (select count(*)::int from booking_status_history
            where status in ('cancelled', 'expired') and changed_by is null and changed_at > ${recent}) as "closedAuto",
          (select count(*)::int from exceptions where created_at > ${recent}) as "exceptions"`),
      this.db.execute<AutomationDecision>(sql`
        select ${journalColumns} from ${journal} where e.actor_id is null order by e.at desc, e.id desc limit 10`),
    ]);
    return {
      openExceptions: open.rows[0]!.count,
      today: now.rows[0]!,
      automation: automation.rows[0]!,
      decisions: decisions.rows,
    };
  }

  async exceptions({ state, page }: ExceptionsQuery): Promise<ExceptionsPage> {
    const isOpen = state === 'open';
    const where = isOpen ? sql`x.resolved_at is null` : sql`x.resolved_at is not null`;
    const [items, total] = await Promise.all([
      this.db.execute<RentalException>(sql`
        select x.id::int as "id", x.kind as "kind", x.text as "text", x.details as "details", b.id::int as "bookingId",
          coalesce(p.full_name, nullif(p.email, ''), 'Клієнт') as "customer", ${bookingTitle} as "costume",
          to_char(b.start_date, 'YYYY-MM-DD') as "startDate", x.created_at as "createdAt", x.resolved_at as "resolvedAt",
          coalesce(by.full_name, by.email) as "resolvedBy", x.resolution as "resolution"
        from exceptions x join bookings b on b.id = x.booking_id
        left join costumes c on c.id = b.costume_id join profiles p on p.id = b.customer_id
        left join profiles by on by.id = x.resolved_by
        where ${where}
        order by ${isOpen ? sql`b.start_date, x.id` : sql`x.resolved_at desc, x.id desc`}
        limit ${PAGE_SIZE} offset ${(page - 1) * PAGE_SIZE}`),
      this.db.execute<{ total: number }>(sql`select count(*)::int as total from exceptions x where ${where}`),
    ]);
    return { items: items.rows, total: total.rows[0]!.total, page, pageSize: PAGE_SIZE };
  }

  /** Працівник вирішив випадок поза системою, наприклад телефоном. Пояснення лишається в журналі. */
  async resolve(actor: Profile, id: number, resolution: string): Promise<void> {
    await this.db.transaction(async (tx) => {
      const { rows } = await tx.execute<{ bookingId: number; text: string }>(sql`
        update exceptions set resolved_at = now(), resolved_by = ${actor.id}, resolution = ${resolution}
        where id = ${id} and resolved_at is null returning booking_id::int as "bookingId", text`);
      if (!rows[0]) {
        const { rows: known } = await tx.execute(sql`select 1 from exceptions where id = ${id}`);
        if (known.length === 0) throw new NotFoundException('Такого випадку немає');
        return;
      }
      const { bookingId, text } = rows[0];
      await audit(
        tx,
        actor,
        `Бронь №${bookingId}: випадок закрито. ${text} Рішення: ${resolution}`,
        `/manager/bookings/${bookingId}`,
        {
          bookingId,
        },
      );
    });
  }

  /** Броні, у яких є річ, що її не вийде видати, а час шукати заміну вже настав. */
  async findBrokenItems(replaceWithinDays: number) {
    const { rows } = await this.db.execute<{ bookingId: number; itemId: number }>(sql`
      select b.id::int as "bookingId", i.id::int as "itemId"
      from bookings b join inventory_allocations a on a.booking_id = b.id and a.released_at is null
      join inventory_items i on i.id = a.inventory_item_id
      where b.status = 'confirmed' and b.end_date >= ${today} and (
        i.condition = 'retired'
        or i.condition = 'cleaning' and b.start_date <= ${today} + 1
        or (i.condition = 'repair' or ${itemIsOverdue}) and b.start_date <= ${today} + ${replaceWithinDays}::int
      )
      order by b.start_date, b.id, i.id limit 200`);
    return rows;
  }
}
