import { sql } from 'drizzle-orm';
import type { DatabaseExecutor } from '../../db/client.js';

/**
 * Бронь костюма на замовлення скасовано. До початку пошиття або якщо відмовився сам прокат,
 * замовлення закривається разом із бронню. Коли передумав клієнт, костюм дошиваємо для каталогу:
 * пошиття він уже оплатив.
 */
export async function closeCancelledTailoring(tx: DatabaseExecutor, bookingId: number, changedBy: string | null) {
  const { rows } = await tx.execute<{ id: number; costumeId: number }>(sql`
    update tailoring_orders set status = 'cancelled', status_changed_at = now()
    where booking_id = ${bookingId}
      and (status = 'accepted' or status in ('sewing', 'fitting') and customer_id is distinct from ${changedBy}::uuid)
    returning id::int as "id", costume_id::int as "costumeId"`);
  if (!rows[0]) return;
  const { id, costumeId } = rows[0];
  await tx.execute(sql`
    update inventory_items set condition = 'retired'
    where condition = 'sewing' and id in (select inventory_item_id from inventory_allocations where booking_id = ${bookingId})`);
  // Назва знову вільна для нової заявки.
  await tx.execute(sql`update costumes set title = title || ${` (скасовано, №${id})`}::text where id = ${costumeId}`);
}
