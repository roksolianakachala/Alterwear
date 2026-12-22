import { sql, type SQL } from 'drizzle-orm';
import type { DatabaseExecutor } from '../../../db/client.js';
import type { KitItem } from '../application/inventory-reservation.port.js';
import { itemIsFree } from './availability.sql.js';

/** Позиція комплекту разом з усіма вільними речами, які можуть її зайняти. */
export type KitPosition = { costumeId: number; isRequired: boolean; items: KitItem[] };

/** positions: умова на рядок r з kit_requirements, matches: умова на річ i. */
export async function loadKitPositions(
  db: DatabaseExecutor,
  { positions, matches, period }: { positions: SQL; matches: SQL; period: SQL },
): Promise<KitPosition[]> {
  const { rows } = await db.execute<KitPosition>(sql`
    select r.costume_id::int as "costumeId",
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
        where i.component_type_id = r.component_type_id and ${matches} and ${itemIsFree(period)}
      ) as "items"
    from kit_requirements r
    where ${positions}
    order by r.costume_id, r.is_required desc, r.component_type_id`);
  return rows;
}

type Variant = Pick<KitItem, 'componentTypeId' | 'color'>;

/** Повертає перевірку, чи заборонене поєднання двох речей. */
export async function loadConflicts(db: DatabaseExecutor): Promise<(a: Variant, b: Variant) => boolean> {
  const { rows } = await db.execute<{ first: string; second: string }>(sql`
    select first_type_id || ':' || first_color as first, second_type_id || ':' || second_color as second
    from compatibility_rules`);
  const pairs = new Set(rows.flatMap(({ first, second }) => [`${first}|${second}`, `${second}|${first}`]));
  const key = (item: Variant) => `${item.componentTypeId}:${item.color}`;
  return (a, b) => pairs.has(`${key(a)}|${key(b)}`);
}
