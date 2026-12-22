import { sql, type SQL } from 'drizzle-orm';

/** Після кожної оренди річ добу чистять. */
export const CLEANING_DAYS = 1;

/** Період зайнятості: від початку першого дня до кінця чищення, за київським часом. */
export const occupiedPeriod = (from: string, to: string): SQL => sql`tstzrange(
  ${from}::date::timestamp at time zone 'Europe/Kyiv',
  (${to}::date + ${1 + CLEANING_DAYS}::int)::timestamp at time zone 'Europe/Kyiv'
)`;

const itemIsFree = (period: SQL): SQL => sql`not exists (
  select 1
  from inventory_allocations a
  join bookings b on b.id = a.booking_id
  where a.inventory_item_id = i.id
    and a.released_at is null
    and a.occupied_period && ${period}
    and not (b.status = 'hold' and b.hold_expires_at <= now())
)`;

/**
 * Комплект є в розмірі, якщо немає жодної обов'язкової позиції,
 * для якої не знайшлося справної речі цього розміру (або речі без розміру).
 * Якщо задано період, річ має бути ще й вільною.
 */
export const kitIsAvailable = (costumeId: SQL, size: SQL, period?: SQL): SQL => sql`not exists (
  select 1
  from kit_requirements r
  where r.costume_id = ${costumeId}
    and r.is_required
    and not exists (
      select 1
      from inventory_items i
      where i.component_type_id = r.component_type_id
        and i.condition = 'available'
        and i.size in (${size}, 'ONE')
        ${period ? sql`and ${itemIsFree(period)}` : sql``}
    )
)`;
