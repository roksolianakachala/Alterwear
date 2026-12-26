import { ADULT_SIZES, addDays, kyivDate } from '@alterwear/shared';
import { sql } from 'drizzle-orm';
import { calculatePrice, DEFAULT_DISCOUNTS } from '../modules/booking/domain/pricing.js';
import { occupiedPeriod } from '../modules/inventory/infrastructure/availability.sql.js';
import { isLocalDatabase } from './connection-string.js';
import { createDatabase, type DatabaseExecutor } from './client.js';
import { databaseUrl } from './env.js';

/*
 * Вигадані минулі оренди, щоб на графіках було що показати.
 * Повторний запуск замінює їх новими, а з --remove лише прибирає.
 * Справжні броні не змінюються.
 */
const CUSTOMERS = [
  { id: 'dede0000-0000-4000-8000-000000000001', email: 'demo.olena@example.com', name: 'Олена (демо)' },
  { id: 'dede0000-0000-4000-8000-000000000002', email: 'demo.taras@example.com', name: 'Тарас (демо)' },
  { id: 'dede0000-0000-4000-8000-000000000003', email: 'demo.iryna@example.com', name: 'Ірина (демо)' },
];
const RENTALS = 90;
const DAYS_BACK = 150;

/** Випадкові числа, однакові для кожного запуску. */
let seed = 7;
const random = () => {
  seed = (seed * 48271) % 2147483647;
  return seed / 2147483647;
};
const pick = <T>(items: readonly T[]): T => items[Math.floor(random() * items.length)]!;

async function remove(tx: DatabaseExecutor) {
  const demo = sql`(select id from bookings where customer_id in (${sql.join(CUSTOMERS.map(({ id }) => sql`${id}`), sql`, `)}))`;
  for (const table of ['payments', 'condition_reports', 'booking_returns', 'booking_status_history', 'inventory_allocations']) {
    await tx.execute(sql`delete from ${sql.identifier(table)} where booking_id in ${demo}`);
  }
  await tx.execute(sql`delete from bookings where id in ${demo}`);
  await tx.execute(sql`delete from profiles where id in (${sql.join(CUSTOMERS.map(({ id }) => sql`${id}`), sql`, `)})`);
}

type Costume = { id: number; dailyPrice: number; deposit: number };

async function create(tx: DatabaseExecutor): Promise<number> {
  for (const { id, email, name } of CUSTOMERS) {
    await tx.execute(sql`insert into profiles (id, email, full_name) values (${id}, ${email}, ${name})`);
  }
  const { rows: costumes } = await tx.execute<Costume>(sql`
    select id::int as "id", daily_price as "dailyPrice", deposit from costumes where audience = 'adult' order by id`);

  let created = 0;
  for (let index = 0; index < RENTALS; index += 1) {
    // Перші костюми популярніші: так графік схожий на справжній.
    const costume = costumes[Math.floor(random() ** 2 * costumes.length)]!;
    const days = pick([1, 1, 2, 2, 3, 5]);
    const from = addDays(kyivDate(), -8 - Math.floor(random() * DAYS_BACK));
    const to = addDays(from, days - 1);
    const size = pick(ADULT_SIZES);
    const { rows: kit } = await tx.execute<{ itemId: number | null }>(sql`
      select (
        select i.id::int from inventory_items i
        where i.component_type_id = r.component_type_id and i.size in (${size}, 'ONE')
          and not exists (
            select 1 from inventory_allocations a
            where a.inventory_item_id = i.id and a.released_at is null and a.occupied_period && ${occupiedPeriod(from, to)}
          )
        order by i.daily_price, i.id limit 1
      ) as "itemId"
      from kit_requirements r where r.costume_id = ${costume.id} and r.is_required`);
    if (kit.some(({ itemId }) => itemId === null)) continue;

    const customer = pick(CUSTOMERS).id;
    const { total } = calculatePrice({
      days,
      costumeDailyPrice: costume.dailyPrice,
      extrasDailyPrices: [],
      deposit: costume.deposit,
      discounts: DEFAULT_DISCOUNTS,
    });
    const { rows } = await tx.execute<{ id: number }>(sql`
      insert into bookings (customer_id, costume_id, size, start_date, end_date, status, total_price, deposit, created_at)
      values (${customer}, ${costume.id}, ${size}, ${from}, ${to}, 'returned', ${total}, ${costume.deposit}, ${addDays(from, -3)}::date)
      returning id::int as id`);
    const id = rows[0]!.id;
    for (const { itemId } of kit) {
      await tx.execute(sql`
        insert into inventory_allocations (booking_id, inventory_item_id, occupied_period)
        values (${id}, ${itemId}, ${occupiedPeriod(from, to)})`);
    }
    await tx.execute(sql`
      insert into booking_status_history (booking_id, status, changed_by, changed_at) values
        (${id}, 'pending', ${customer}, ${addDays(from, -3)}::date + interval '12 hours'),
        (${id}, 'issued', null, ${from}::date + interval '10 hours'),
        (${id}, 'returned', null, ${to}::date + interval '18 hours')`);
    await tx.execute(sql`
      insert into payments (booking_id, kind, method, amount, created_at) values
        (${id}, 'rent', ${pick(['cash', 'card'])}, ${total}, ${from}::date + interval '10 hours'),
        (${id}, 'deposit', 'cash', ${costume.deposit}, ${from}::date + interval '10 hours'),
        (${id}, 'deposit', 'cash', ${-costume.deposit}, ${to}::date + interval '18 hours')`);
    created += 1;
  }
  return created;
}

const url = databaseUrl();
if (!isLocalDatabase(url)) throw new Error('Демонстраційні оренди додаються лише в локальну базу');
const { db, pool } = createDatabase(url);
try {
  const created = await db.transaction(async (tx) => {
    await remove(tx);
    return process.argv.includes('--remove') ? 0 : create(tx);
  });
  console.log(created > 0 ? `Додано вигаданих оренд: ${created}` : 'Вигадані оренди прибрано');
} finally {
  await pool.end();
}
