import type { PaymentMethod, Profile } from '@alterwear/shared';
import { sql } from 'drizzle-orm';
import type { DatabaseExecutor } from '../../db/client.js';

/** Скільки оренди ще не сплачено за бронню b. За скасовану беруть лише плату за пізнє скасування, решту треба повернути. */
export const rentDue = sql`(
  case when b.status in ('pending', 'confirmed', 'issued', 'returned') then b.total_price else b.cancel_fee end
  - (select coalesce(sum(pay.amount), 0) from payments pay where pay.booking_id = b.id and pay.kind = 'rent')
)::int`;

export async function recordPayment(
  tx: DatabaseExecutor,
  manager: Profile,
  payment: { bookingId: number; kind: 'rent' | 'deposit'; method: PaymentMethod; amount: number },
) {
  if (payment.amount === 0) return;
  await tx.execute(sql`
    insert into payments (booking_id, kind, method, amount, recorded_by)
    values (${payment.bookingId}, ${payment.kind}, ${payment.method}, ${payment.amount}, ${manager.id})`);
}

/** Закриває розрахунок за оренду: приймає решту або повертає зайве. Викликайте, поки бронь заблокована. */
export async function settleRent(
  tx: DatabaseExecutor,
  manager: Profile,
  bookingId: number,
  method: PaymentMethod,
): Promise<number> {
  const { rows } = await tx.execute<{ due: number }>(sql`select ${rentDue} as due from bookings b where b.id = ${bookingId}`);
  const amount = rows[0]!.due;
  await recordPayment(tx, manager, { bookingId, kind: 'rent', method, amount });
  return amount;
}
