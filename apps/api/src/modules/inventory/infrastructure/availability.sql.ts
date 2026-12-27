import { DEFAULT_RULES } from '@alterwear/shared';
import { sql, type SQL } from 'drizzle-orm';

/** Правило прокату в днях. База обчислює такий підзапит один раз на весь запит. */
const daysOf = (key: 'preparationDays' | 'cleaningDays'): SQL =>
  sql`coalesce((select br.value::int from business_rules br where br.key = ${key}), ${DEFAULT_RULES[key]}::int)`;

/** Період зайнятості: від початку підготовки до кінця чищення, за київським часом. */
export const occupiedPeriod = (from: SQL | string, to: SQL | string): SQL => sql`tstzrange(
  ((${from})::date - ${daysOf('preparationDays')})::timestamp at time zone 'Europe/Kyiv',
  ((${to})::date + 1 + ${daysOf('cleaningDays')})::timestamp at time zone 'Europe/Kyiv'
)`;

/** Річ видано, а строк оренди минув. Коли її повернуть, невідомо. */
export const itemIsOverdue: SQL = sql`exists (
  select 1
  from inventory_allocations late
  join bookings lb on lb.id = late.booking_id
  where late.inventory_item_id = i.id
    and lb.status = 'issued'
    and lb.end_date < (now() at time zone 'Europe/Kyiv')::date
)`;

/** Що зараз із річчю i. Після повернення вона чиститься, поки не мине строк чищення. */
export const itemState = sql`case
  when i.condition <> 'available' then i.condition::text
  when ${itemIsOverdue} then 'overdue'
  when exists (
    select 1 from inventory_allocations a join bookings b on b.id = a.booking_id
    where a.inventory_item_id = i.id and b.status = 'issued'
  ) then 'rented'
  when exists (
    select 1 from inventory_allocations a join bookings b on b.id = a.booking_id
    where a.inventory_item_id = i.id and b.status = 'returned' and a.occupied_period @> now()
  ) then 'cleaning'
  else 'free'
end`;

/**
 * Річ із псевдонімом i вільна. Резерв, строк якого минув, уже не заважає.
 * Псевдоніми busy і holder особливі, щоб не перекрити таблицю, з якої беруть period.
 */
export const itemIsFree = (period: SQL): SQL => sql`not exists (
  select 1
  from inventory_allocations busy
  join bookings holder on holder.id = busy.booking_id
  where busy.inventory_item_id = i.id
    and busy.released_at is null
    and busy.occupied_period && ${period}
    and not (holder.status = 'hold' and holder.hold_expires_at <= now())
) and not ${itemIsOverdue}`;

/** Для кого вид речей: за костюмом, до комплекту якого він входить. */
export const audienceOfType = (typeId: SQL): SQL => sql`
  select k.audience from kit_requirements q join costumes k on k.id = q.costume_id
  where q.component_type_id = ${typeId} order by k.is_published desc, k.id limit 1`;

export const itemFits = (size: SQL | string): SQL => sql`i.condition = 'available' and i.size in ((${size})::text, 'ONE')`;

/** Конкретні речі, які клієнт уже бачив у підборі. */
export const itemIsChosen = (ids: number[]): SQL =>
  sql`i.condition = 'available' and i.id in (${sql.join(ids.map((id) => sql`${id}`), sql`, `)})`;

/** Позиції комплекту: усі обов'язкові та вибрані клієнтом додаткові. */
export const isNeeded = (extras: number[]): SQL =>
  extras.length === 0
    ? sql`r.is_required`
    : sql`(r.is_required or r.component_type_id in (${sql.join(extras.map((id) => sql`${id}`), sql`, `)}))`;

/**
 * Комплект є, якщо немає жодної потрібної позиції без відповідної речі.
 * matches каже, які речі підходять: itemFits або itemIsChosen.
 * Якщо задано період, річ має бути ще й вільною.
 */
export const kitIsAvailable = (costumeId: SQL, matches: SQL, period?: SQL, extras: number[] = []): SQL => sql`not exists (
  select 1
  from kit_requirements r
  where r.costume_id = ${costumeId}
    and ${isNeeded(extras)}
    and not exists (
      select 1
      from inventory_items i
      where i.component_type_id = r.component_type_id
        and ${matches}
        ${period ? sql`and ${itemIsFree(period)}` : sql``}
    )
)`;
