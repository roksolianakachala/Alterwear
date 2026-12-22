import type { Check, ExceptionKind } from '@alterwear/shared';
import { sql } from 'drizzle-orm';
import type { DatabaseExecutor } from '../../db/client.js';
import { auditDecision } from '../admin/audit.js';
import { recordEvent } from '../notifications/outbox.js';

type Exception = { kind: ExceptionKind; bookingId: number; itemId?: number; text: string; details?: Check[] };

/** Передає випадок людині. Поки він відкритий, повтор нічого не змінює й нікого не турбує. */
export async function raiseException(tx: DatabaseExecutor, { kind, bookingId, itemId, text, details = [] }: Exception) {
  const { rowCount } = await tx.execute(sql`
    insert into exceptions (kind, booking_id, item_id, text, details)
    values (${kind}, ${bookingId}, ${itemId ?? null}, ${text}, ${JSON.stringify(details)}::jsonb)
    on conflict do nothing`);
  if (!rowCount) return;
  await auditDecision(tx, bookingId, `передано працівнику. ${text}`, details);
  await recordEvent(tx, 'exception.raised', { bookingId, text });
}

/** Закриває відкриті випадки. actor null: причина зникла сама або її усунула система. */
export async function resolveExceptions(
  tx: DatabaseExecutor,
  { bookingId, kinds, itemId }: { bookingId: number; kinds?: ExceptionKind[]; itemId?: number },
  resolution: string,
  actor: { id: string } | null = null,
) {
  if (kinds?.length === 0) return;
  await tx.execute(sql`
    update exceptions set resolved_at = now(), resolved_by = ${actor?.id ?? null}, resolution = ${resolution}
    where booking_id = ${bookingId} and resolved_at is null
      and ${
        kinds
          ? sql`kind in (${sql.join(
              kinds.map((kind) => sql`${kind}`),
              sql`, `,
            )})`
          : sql`true`
      }
      and ${itemId === undefined ? sql`true` : sql`item_id = ${itemId}`}`);
}
