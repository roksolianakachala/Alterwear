import { sql, type SQL } from 'drizzle-orm';
import type { DatabaseExecutor } from '../../../db/client.js';
import type { KitItem } from '../application/inventory-reservation.port.js';
import { itemIsFree } from './availability.sql.js';

/** Позиція комплекту разом з усіма вільними речами, які можуть її зайняти. */
export type KitPosition = {
  costumeId: number;
  componentTypeId: number;
  name: string;
  isRequired: boolean;
  items: KitItem[];
};

/** positions: умова на рядок r з kit_requirements, matches: умова на річ i. Без period показує й зайняті речі. */
export async function loadKitPositions(
  db: DatabaseExecutor,
  { positions, matches, period }: { positions: SQL; matches: SQL; period?: SQL },
): Promise<KitPosition[]> {
  const { rows } = await db.execute<KitPosition>(sql`
    select r.costume_id::int as "costumeId",
      r.component_type_id::int as "componentTypeId",
      (select ct.name from component_types ct where ct.id = r.component_type_id) as "name",
      r.is_required as "isRequired",
      (
        select coalesce(json_agg(json_build_object(
          'id', i.id,
          'code', i.code,
          'name', i.name,
          'color', i.color,
          'size', i.size,
          'componentTypeId', i.component_type_id,
          'isRequired', r.is_required,
          'dailyPrice', i.daily_price,
          'surcharge', case when r.is_required then i.daily_price - (
            select min(base.daily_price) from inventory_items base
            where base.component_type_id = i.component_type_id and base.condition = 'available'
          ) else 0 end
        ) order by i.id), '[]')
        from inventory_items i
        where i.component_type_id = r.component_type_id and ${matches}
          ${period ? sql`and ${itemIsFree(period)}` : sql``}
      ) as "items"
    from kit_requirements r
    where ${positions}
    order by r.costume_id, r.is_required desc, r.component_type_id`);
  return rows;
}

type Variant = Pick<KitItem, 'componentTypeId' | 'color'>;

/** Повертає функцію, яка каже, чому дві речі не поєднуються, або null. */
export async function loadConflictReasons(db: DatabaseExecutor): Promise<(a: Variant, b: Variant) => string | null> {
  const { rows } = await db.execute<{ first: string; second: string; reason: string }>(sql`
    select first_type_id || ':' || first_color as first, second_type_id || ':' || second_color as second, reason
    from compatibility_rules`);
  const reasons = new Map(
    rows.flatMap(({ first, second, reason }) => [
      [`${first}|${second}`, reason],
      [`${second}|${first}`, reason],
    ]),
  );
  const key = (item: Variant) => `${item.componentTypeId}:${item.color}`;
  return (a, b) => reasons.get(`${key(a)}|${key(b)}`) ?? null;
}

/** Коротка перевірка для підбору: чи заборонене поєднання. */
export async function loadConflicts(db: DatabaseExecutor): Promise<(a: Variant, b: Variant) => boolean> {
  const reasonOf = await loadConflictReasons(db);
  return (a, b) => reasonOf(a, b) !== null;
}
