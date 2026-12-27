import type { PaymentMethod, Profile } from '@alterwear/shared';
import { sql } from 'drizzle-orm';
import type { DatabaseExecutor } from '../../db/client.js';
import { audit } from '../admin/audit.js';
import { moneyText } from '../notifications/messages.js';

/** Скільки оренди ще не сплачено за бронню b. За скасовану беруть лише плату за пізнє скасування, решту треба повернути. */
export const rentDue = sql`(
  case when b.status in ('pending', 'confirmed', 'issued', 'returned') then b.total_price else b.cancel_fee end
  - (select coalesce(sum(pay.amount), 0) from payments pay where pay.booking_id = b.id and pay.kind = 'rent')
)::int`;

const METHODS: Record<PaymentMethod, string> = { cash: 'готівка', card: 'картка' };
const ACTIONS = {
  rent: { taken: 'прийнято оплату оренди', given: 'повернуто оплату оренди' },
  deposit: { taken: 'прийнято заставу', given: 'повернуто заставу' },
};

/** Кожен рух грошей потрапляє і в касу, і в журнал. */
export async function recordPayment(
  tx: DatabaseExecutor,
  manager: Profile,
  payment: { bookingId: number; kind: 'rent' | 'deposit'; method: PaymentMethod; amount: number },
) {
  if (payment.amount === 0) return;
  await tx.execute(sql`
    insert into payments (booking_id, kind, method, amount, recorded_by)
    values (${payment.bookingId}, ${payment.kind}, ${payment.method}, ${payment.amount}, ${manager.id})`);
  const { bookingId, kind, method, amount } = payment;
  const action = ACTIONS[kind][amount > 0 ? 'taken' : 'given'];
  const text = `Бронь №${bookingId}: ${action} ${moneyText(Math.abs(amount))}, ${METHODS[method]}`;
  await audit(tx, manager, text, `/manager/bookings/${bookingId}`, { bookingId });
}

export async function loadRentDue(tx: DatabaseExecutor, bookingId: number): Promise<number> {
  const { rows } = await tx.execute<{ due: number }>(sql`select ${rentDue} as due from bookings b where b.id = ${bookingId}`);
  return rows[0]!.due;
}

/** Закриває розрахунок за оренду: приймає решту або повертає зайве. Викликайте, поки бронь заблокована. */
export async function settleRent(
  tx: DatabaseExecutor,
  manager: Profile,
  bookingId: number,
  method: PaymentMethod,
): Promise<number> {
  const amount = await loadRentDue(tx, bookingId);
  await recordPayment(tx, manager, { bookingId, kind: 'rent', method, amount });
  return amount;
}
