import { ConflictException } from '@nestjs/common';
import type { ReplacementOption, RentalRules } from '@alterwear/shared';
import { sql } from 'drizzle-orm';
import type { DatabaseExecutor } from '../../db/client.js';
import { auditDecision } from '../admin/audit.js';
import { raiseException, resolveExceptions } from '../automation/exceptions.js';
import { loadBookingPricing } from '../booking/infrastructure/booking-price.js';
import { itemIsFree } from '../inventory/infrastructure/availability.sql.js';
import { PostgresInventory } from '../inventory/infrastructure/postgres-inventory.js';
import { recordEvent } from '../notifications/outbox.js';
import { replacementPolicy } from '../rules/domain/policies.js';
import { evaluate } from '../rules/domain/rule-engine.js';

/** Чому річ не можна видати, словами для клієнта й журналу. */
export const PROBLEM_TEXTS: Record<string, string> = {
  cleaning: 'ще на чищенні',
  repair: 'у ремонті',
  retired: 'більше не здається',
  sewing: 'ще шиється',
  overdue: 'попередній клієнт вчасно не повернув',
};

/** Вільні речі того самого виду. Спершу той самий розмір, сумісні кольори та схожий вигляд. */
export async function findReplacements(db: DatabaseExecutor, bookingId: number, itemId: number): Promise<ReplacementOption[]> {
  const { rows } = await db.execute<Omit<ReplacementOption, 'priceDiff'> & { dailyPrice: number }>(sql`
    select i.id::int as "id", i.code as "code", i.name as "name", i.color as "color", i.size as "size",
      i.size = old.size as "isSameSize", i.daily_price as "dailyPrice",
      rule.reason as "conflict"
    from inventory_allocations a
    join bookings b on b.id = a.booking_id
    join inventory_items old on old.id = a.inventory_item_id
    join inventory_items i on i.component_type_id = old.component_type_id and i.id <> old.id
    left join lateral (
      select r.reason
      from inventory_allocations other
      join inventory_items o on o.id = other.inventory_item_id
      join compatibility_rules r
        on (r.first_type_id, r.first_color, r.second_type_id, r.second_color)
             = (i.component_type_id, i.color, o.component_type_id, o.color)
        or (r.second_type_id, r.second_color, r.first_type_id, r.first_color)
             = (i.component_type_id, i.color, o.component_type_id, o.color)
      where other.booking_id = b.id and b.costume_id is not null and o.id <> old.id
      limit 1
    ) rule on true
    where b.id = ${bookingId} and old.id = ${itemId}
      and i.condition = 'available' and ${itemIsFree(sql`a.occupied_period`)}
    order by i.size = old.size desc, rule.reason is null desc, i.color = old.color desc, abs(i.daily_price - old.daily_price), i.id
    limit 20`);
  if (rows.length === 0) return [];
  const { days, totalFor } = await loadBookingPricing(db, bookingId);
  return rows.map(({ dailyPrice, ...option }) => ({
    ...option,
    priceDiff: totalFor(days, { itemId, dailyPrice }) - totalFor(days),
  }));
}

/** Міняє річ одним записом: стара звільняється, нова займається, а обмеження в базі ще раз перевіряє дати. */
export async function swapItem(
  tx: DatabaseExecutor,
  { bookingId, oldItemId, newItemId, priceDiff }: { bookingId: number; oldItemId: number; newItemId: number; priceDiff: number },
) {
  // Той самий рядок блокує й бронювання, тому річ не займуть, поки ми перевіряємо.
  await tx.execute(sql`select 1 from inventory_items where id = ${newItemId} for update`);
  await new PostgresInventory(tx).releaseExpiredHolds(sql`a.inventory_item_id = ${newItemId}`);
  const { rowCount } = await tx.execute(sql`
    update inventory_allocations a set inventory_item_id = ${newItemId},
      -- Ціна речі у власному образі: коли замінює прокат, вона не зростає.
      daily_price = case
        when a.daily_price is null then null
        when ${priceDiff}::int > 0 then i.daily_price
        else least(a.daily_price, i.daily_price)
      end
    from inventory_items i
    where a.booking_id = ${bookingId} and a.inventory_item_id = ${oldItemId}
      and i.id = ${newItemId} and i.condition = 'available' and ${itemIsFree(sql`(
        select own.occupied_period from inventory_allocations own where own.booking_id = ${bookingId} limit 1
      )`)}`);
  if (!rowCount) throw new ConflictException('Цю річ щойно зайняли. Ми підберемо іншу.');
  await tx.execute(sql`
    update bookings b set total_price = greatest(0, b.total_price + ${priceDiff}::int), size = (
      select case when count(distinct i.size) = 1 then min(i.size) end
      from inventory_allocations a join inventory_items i on i.id = a.inventory_item_id
      where a.booking_id = b.id and i.size <> 'ONE'
    )
    where b.id = ${bookingId}`);
  await resolveExceptions(tx, { bookingId, kinds: ['replacement'], itemId: oldItemId }, 'Річ замінено');
}

export type ReplacementOutcome = 'swapped' | 'proposed' | 'failed';

/**
 * Шукає заміну речі, яку прокат не зможе видати. Таку саму річ міняє одразу,
 * іншу пропонує клієнтові, а коли підхожої немає, передає випадок працівнику.
 * Замінює прокат, тому ціна для клієнта не зростає. Викликайте, поки бронь заблокована.
 */
export async function replaceAutomatically(
  tx: DatabaseExecutor,
  {
    bookingId,
    item,
    problem,
    rules,
  }: { bookingId: number; item: { id: number; name: string }; problem: string; rules: RentalRules },
): Promise<ReplacementOutcome> {
  const reason = `${item.name}: ${PROBLEM_TEXTS[problem] ?? 'недоступна'}`;
  const fail = async (text: string, details: ReturnType<typeof evaluate>['checks'] = []) => {
    await raiseException(tx, { kind: 'replacement', bookingId, itemId: item.id, text: `${reason}. ${text}`, details });
    return 'failed' as const;
  };

  const { rows: requests } = await tx.execute<{ id: number; status: string; isFree: boolean }>(sql`
    select q.id::int as "id", q.status as "status", i.condition = 'available' and ${itemIsFree(sql`(
      select own.occupied_period from inventory_allocations own where own.booking_id = q.booking_id limit 1
    )`)} as "isFree"
    from replacement_requests q join inventory_items i on i.id = q.new_item_id
    where q.booking_id = ${bookingId} and q.old_item_id = ${item.id}`);
  if (requests.some(({ status }) => status === 'declined')) return fail('Клієнт відмовився від заміни');
  const waiting = requests.find(({ status }) => status === 'pending');
  if (waiting?.isFree) return 'proposed';
  if (waiting) {
    await tx.execute(sql`update replacement_requests set status = 'cancelled', decided_at = now() where id = ${waiting.id}`);
  }

  const options = (await findReplacements(tx, bookingId, item.id)).filter(
    ({ isSameSize, conflict }) => isSameSize && conflict === null,
  );
  const best = options[0];
  if (!best) return fail('Сумісної вільної речі такого ж розміру немає');

  const { rows } = await tx.execute<{ color: string; totalPrice: number }>(sql`
    select i.color as "color", b.total_price as "totalPrice" from inventory_items i, bookings b
    where i.id = ${item.id} and b.id = ${bookingId}`);
  const { color, totalPrice } = rows[0]!;
  const decision = evaluate(replacementPolicy, { rules, priceDiff: best.priceDiff, totalPrice });
  if (decision.verdict !== 'accept') return fail(decision.reasons.join('. '), decision.checks);

  const priceDiff = Math.min(0, best.priceDiff);
  const isSame = best.color === color;
  await tx.execute(sql`
    insert into replacement_requests (booking_id, old_item_id, new_item_id, reason, price_diff, status, decided_at)
    values (${bookingId}, ${item.id}, ${best.id}, ${reason}, ${priceDiff}, ${isSame ? 'accepted' : 'pending'}, ${isSame ? sql`now()` : null})`);
  if (isSame) {
    await swapItem(tx, { bookingId, oldItemId: item.id, newItemId: best.id, priceDiff });
    await recordEvent(tx, 'replacement.done', { bookingId, item: item.name });
  } else {
    await recordEvent(tx, 'replacement.proposed', { bookingId });
  }
  await auditDecision(
    tx,
    bookingId,
    isSame
      ? `${item.name} замінено на таку саму річ ${best.code}`
      : `клієнтові запропоновано заміну: ${item.name}, ${best.color}`,
    [{ text: reason, passed: false }, { text: 'Річ такого ж розміру, сумісна й вільна', passed: true }, ...decision.checks],
  );
  return isSame ? 'swapped' : 'proposed';
}
