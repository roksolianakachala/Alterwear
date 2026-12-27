import { Inject, Injectable } from '@nestjs/common';
import type { Notification, Notifications, SystemStatus } from '@alterwear/shared';
import { sql, type SQL } from 'drizzle-orm';
import type { Database, DatabaseExecutor } from '../../db/client.js';
import { DB } from '../../db/database.module.js';
import { bookingTitle } from '../booking/infrastructure/postgres-booking.store.js';
import { Mailer, type Mail } from './mailer.js';
import {
  messageFor,
  reminderFor,
  tailoringMessageFor,
  type BookingFacts,
  type Message,
  type OutboxEvent,
  type ReminderKind,
  type TailoringFacts,
} from './messages.js';

const LIST_SIZE = 50;
const BATCH_SIZE = 50;
const MAX_ATTEMPTS = 8;
const MAX_EMAIL_ATTEMPTS = 6;
/** Старі сповіщення листами не наздоганяємо, наприклад коли пошту щойно підключили. */
const emailIsDue = sql`n.emailed_at is null and n.created_at > now() - interval '1 day'
  and p.wants_emails and p.deleted_at is null and p.email <> ''`;
const today = sql`(now() at time zone 'Europe/Kyiv')::date`;

const bookingFacts = sql`
  b.id::int as "id", b.customer_id as "customerId", coalesce(p.full_name, p.email) as "customer", ${bookingTitle} as "costume",
  to_char(b.start_date, 'YYYY-MM-DD') as "startDate", to_char(b.end_date, 'YYYY-MM-DD') as "endDate",
  (
    select b.deposit - ret.late_fee - coalesce((select sum(cr.charge) from condition_reports cr where cr.booking_id = b.id), 0)
    from booking_returns ret where ret.booking_id = b.id
  )::int as "refund"
  from bookings b join profiles p on p.id = b.customer_id left join costumes c on c.id = b.costume_id`;

const reminders: { kind: ReminderKind; when: SQL }[] = [
  { kind: 'issue', when: sql`b.status = 'confirmed' and b.start_date = ${today} + 1` },
  {
    kind: 'return',
    when: sql`b.status = 'issued' and b.end_date between ${today} and ${today} + 1 and b.start_date < b.end_date`,
  },
  { kind: 'overdue', when: sql`b.status = 'issued' and b.end_date < ${today}` },
];

@Injectable()
export class NotificationsService {
  constructor(
    @Inject(DB) private readonly db: Database,
    @Inject(Mailer) private readonly mailer: Mailer,
  ) {}

  async list(profileId: string): Promise<Notifications> {
    const [items, unread] = await Promise.all([
      this.db.execute<Notification>(sql`
        select id::int as "id", title as "title", body as "text", link as "link",
          read_at is not null as "isRead", created_at as "createdAt"
        from notifications where profile_id = ${profileId} order by id desc limit ${LIST_SIZE}`),
      this.db.execute<{ count: number }>(sql`
        select count(*)::int as count from notifications where profile_id = ${profileId} and read_at is null`),
    ]);
    return { unread: unread.rows[0]!.count, items: items.rows };
  }

  async markRead(profileId: string, upTo: number): Promise<void> {
    await this.db.execute(sql`
      update notifications set read_at = now() where profile_id = ${profileId} and read_at is null and id <= ${upTo}`);
  }

  /** Обробляє чергу подій. Подія, що не вдалася, не затримує інших: її повторимо пізніше. */
  async processEvents(): Promise<number> {
    const { rows } = await this.db.execute<{ id: number }>(sql`
      select id::int as id from outbox_events
      where processed_at is null and attempts < ${MAX_ATTEMPTS} and next_attempt_at <= now()
      order by id limit ${BATCH_SIZE}`);
    for (const { id } of rows) {
      try {
        await this.db.transaction((tx) => this.processEvent(tx, id));
      } catch (error) {
        // Пауза подвоюється: 1, 2, 4 хвилини й далі.
        await this.db.execute(sql`
          update outbox_events
          set next_attempt_at = now() + make_interval(mins => power(2, attempts)::int), attempts = attempts + 1,
            last_error = ${String(error).slice(0, 500)}
          where id = ${id}`);
      }
    }
    return rows.length;
  }

  /** Спробу записуємо до відправлення: збій посеред роботи не засипле людину однаковими листами. */
  async sendEmails(): Promise<void> {
    if (!this.mailer.isEnabled) return;
    const { rows } = await this.db.execute<Mail & { id: number }>(sql`
      update notifications n
      set email_attempts = n.email_attempts + 1,
        email_next_at = now() + make_interval(mins => power(2, n.email_attempts)::int)
      from profiles p
      where p.id = n.profile_id and n.id in (
        select n.id from notifications n join profiles p on p.id = n.profile_id
        where ${emailIsDue} and n.email_attempts < ${MAX_EMAIL_ATTEMPTS} and n.email_next_at <= now()
        order by n.id limit ${BATCH_SIZE} for update of n skip locked
      )
      returning n.id::int as "id", p.email as "to", p.full_name as "name", n.title as "title", n.body as "body", n.link as "link"`);
    for (const { id, ...mail } of rows) {
      try {
        await this.mailer.send(mail);
        await this.db.execute(sql`update notifications set emailed_at = now(), email_error = null where id = ${id}`);
      } catch (error) {
        await this.db.execute(sql`update notifications set email_error = ${String(error).slice(0, 500)} where id = ${id}`);
      }
    }
  }

  async status(): Promise<SystemStatus> {
    const { rows } = await this.db.execute<Omit<SystemStatus, 'emailsEnabled'>>(sql`
      select
        (select count(*)::int from outbox_events where processed_at is null and attempts < ${MAX_ATTEMPTS}) as "waiting",
        (select count(*)::int from outbox_events where processed_at is null and attempts >= ${MAX_ATTEMPTS}) as "failedEvents",
        (
          select count(*)::int from notifications n join profiles p on p.id = n.profile_id
          where ${emailIsDue} and n.email_error is not null
        ) as "failedEmails",
        coalesce(
          (select last_error from outbox_events where processed_at is null and last_error is not null order by id desc limit 1),
          (
            select n.email_error from notifications n join profiles p on p.id = n.profile_id
            where ${emailIsDue} and n.email_error is not null order by n.id desc limit 1
          )
        ) as "lastError"`);
    return { emailsEnabled: this.mailer.isEnabled, ...rows[0]! };
  }

  /** Дає невдалим задачам ще одне коло спроб, коли причину усунули. */
  async retryFailed(): Promise<void> {
    await this.db.execute(sql`
      update outbox_events set attempts = 0, next_attempt_at = now() where processed_at is null and last_error is not null`);
    await this.db.execute(sql`
      update notifications set email_attempts = 0, email_next_at = now() where emailed_at is null and email_error is not null`);
  }

  /** Одне нагадування кожного виду на бронь і дату: після продовження оренди нагадаємо ще раз. */
  async remind(): Promise<void> {
    for (const { kind, when } of reminders) {
      const { rows } = await this.db.execute<BookingFacts>(sql`select ${bookingFacts} where ${when}`);
      for (const booking of rows) {
        const date = kind === 'issue' ? booking.startDate : booking.endDate;
        await this.send(this.db, booking, reminderFor(kind, booking), `${kind}:${booking.id}:${date}`);
      }
    }
  }

  private async processEvent(tx: DatabaseExecutor, id: number) {
    // skip locked: дві копії сервера не візьмуть ту саму подію.
    const { rows } = await tx.execute<OutboxEvent>(sql`
      select type, payload from outbox_events where id = ${id} and processed_at is null for update skip locked`);
    if (!rows[0]) return;
    const { bookingId, tailoringId, status } = rows[0].payload;
    if (tailoringId !== undefined) {
      const { rows: orders } = await tx.execute<TailoringFacts>(sql`
        select t.id::int as "id", t.customer_id as "customerId", coalesce(p.full_name, p.email) as "customer", t.title as "title",
          to_char(t.start_date, 'YYYY-MM-DD') as "startDate", t.sewing_fee as "sewingFee", t.note as "note",
          t.costume_id::int as "costumeId"
        from tailoring_orders t join profiles p on p.id = t.customer_id where t.id = ${tailoringId}`);
      const message = orders[0] && tailoringMessageFor(status ?? '', orders[0]);
      if (message) await this.send(tx, orders[0]!, message, `event:${id}`);
    }
    const { rows: bookings } = await tx.execute<BookingFacts>(sql`
      select ${bookingFacts} where b.id = ${bookingId ?? null}`);
    const message = bookings[0] && messageFor(rows[0], bookings[0]);
    if (message) await this.send(tx, bookings[0]!, message, `event:${id}`);
    await tx.execute(sql`update outbox_events set processed_at = now() where id = ${id}`);
  }

  private async send(
    tx: DatabaseExecutor,
    booking: Pick<BookingFacts, 'id' | 'customerId'>,
    { to, title, body, link }: Message,
    dedupeKey: string,
  ) {
    const isClient = to === 'client';
    await tx.execute(sql`
      insert into notifications (profile_id, dedupe_key, title, body, link)
      select id, ${dedupeKey}, ${title}, ${body}, ${link ?? `${isClient ? '' : '/manager'}/bookings/${booking.id}`}
      from profiles
      where deleted_at is null and ${isClient ? sql`id = ${booking.customerId}` : sql`role in ('manager', 'admin')`}
      on conflict (profile_id, dedupe_key) do nothing`);
  }
}
