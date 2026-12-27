import type { Check } from '@alterwear/shared';
import { sql } from 'drizzle-orm';
import type { DatabaseExecutor } from '../../db/client.js';

/** Записує дію працівника в журнал. Викликайте в тій самій транзакції, що й зміну. */
export async function audit(
  tx: DatabaseExecutor,
  actor: { id: string } | null,
  text: string,
  link: string | null = null,
  { bookingId = null, details = [] }: { bookingId?: number | null; details?: Check[] } = {},
) {
  await tx.execute(sql`
    insert into audit_log (actor_id, text, link, booking_id, details)
    values (${actor?.id ?? null}, ${text}, ${link}, ${bookingId}, ${JSON.stringify(details)}::jsonb)`);
}

/** Рішення системи щодо броні разом із перевірками, на яких воно ґрунтується. */
export const auditDecision = (tx: DatabaseExecutor, bookingId: number, text: string, details: Check[] = []) =>
  audit(tx, null, `Бронь №${bookingId}: ${text}`, `/manager/bookings/${bookingId}`, { bookingId, details });

/** Увесь журнал: рішення системи, дії працівників і зміни статусів, які вони зробили. Псевдонім e. */
export const journal = sql`(
  select a.created_at as at, a.actor_id, a.text, a.link, a.booking_id, a.details, a.id from audit_log a
  union all
  select h.changed_at, h.changed_by, 'Бронь №' || h.booking_id || ': ' || case h.status
      when 'confirmed' then 'схвалено' when 'issued' then 'видано' when 'returned' then 'повернено'
      when 'rejected' then 'відхилено' else 'скасовано' end || coalesce('. ' || h.reason, ''),
    '/manager/bookings/' || h.booking_id, h.booking_id, '[]'::jsonb, h.id
  from booking_status_history h join bookings hb on hb.id = h.booking_id
  where h.changed_by <> hb.customer_id
) e`;
export const journalColumns = sql`
  e.at as "at",
  case when e.actor_id is not null then (
    select coalesce(ap.full_name, nullif(ap.email, ''), 'Працівник') from profiles ap where ap.id = e.actor_id
  ) end as "actor",
  e.text as "text", e.link as "link", e.details as "details"`;
