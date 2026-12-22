import { sql, type SQL } from 'drizzle-orm';

/** Після кожної оренди річ добу чистять. */
export const CLEANING_DAYS = 1;

/** Період зайнятості: від початку першого дня до кінця чищення, за київським часом. */
export const occupiedPeriod = (from: SQL | string, to: SQL | string): SQL => sql`tstzrange(
  (${from})::date::timestamp at time zone 'Europe/Kyiv',
  ((${to})::date + ${1 + CLEANING_DAYS}::int)::timestamp at time zone 'Europe/Kyiv'
)`;

/** Річ із псевдонімом i вільна. Резерв, строк якого минув, уже не заважає. */
export const itemIsFree = (period: SQL): SQL => sql`not exists (
  select 1
  from inventory_allocations a
  join bookings b on b.id = a.booking_id
  where a.inventory_item_id = i.id
    and a.released_at is null
    and a.occupied_period && ${period}
    and not (b.status = 'hold' and b.hold_expires_at <= now())
)`;

export const itemFits = (size: SQL | string): SQL => sql`i.condition = 'available' and i.size in ((${size})::text, 'ONE')`;

/** Позиції комплекту: усі обов'язкові та вибрані клієнтом додаткові. */
export const isNeeded = (extras: number[]): SQL =>
  extras.length === 0
    ? sql`r.is_required`
    : sql`(r.is_required or r.component_type_id in (${sql.join(extras.map((id) => sql`${id}`), sql`, `)}))`;

/**
 * Комплект є в розмірі, якщо немає жодної потрібної позиції,
 * для якої не знайшлося справної речі цього розміру (або речі без розміру).
 * Якщо задано період, річ має бути ще й вільною.
 */
export const kitIsAvailable = (costumeId: SQL, size: SQL | string, period?: SQL, extras: number[] = []): SQL => sql`not exists (
  select 1
  from kit_requirements r
  where r.costume_id = ${costumeId}
    and ${isNeeded(extras)}
    and not exists (
      select 1
      from inventory_items i
      where i.component_type_id = r.component_type_id
        and ${itemFits(size)}
        ${period ? sql`and ${itemIsFree(period)}` : sql``}
    )
)`;
