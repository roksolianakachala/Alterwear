import type { PartChoice } from '@alterwear/shared';
import type { KitItem } from '../../inventory/application/inventory-reservation.port.js';
import { composeLook, type ComposedLook, type LookPosition } from './compose-look.js';

type Member = { positions: Omit<LookPosition, 'freeIds'>[]; choices: PartChoice[] };
type Conflict = (a: KitItem, b: KitItem) => string | null;
export type FamilyStatus = 'free' | 'alternative' | 'busy';

/** free: усе, що вибрано. alternative: вийде лише інший колір. busy: комплекту немає. */
export function statusOf({ items }: ComposedLook, choices: PartChoice[]): FamilyStatus {
  if (!items) return 'busy';
  const isKept = choices.every(({ componentId, color }) =>
    items.some((item) => item.componentTypeId === componentId && (color === undefined || item.color === color)),
  );
  return isKept ? 'free' : 'alternative';
}

/**
 * Одягає родину так, щоб одна річ не дісталася двом. Першими вибирають ті, хто назвав кольори,
 * а кому не вистачило, той у наступній спробі йде попереду.
 */
export function composeFamily(members: Member[], freeIds: ReadonlySet<number>, conflictOf: Conflict): ComposedLook[] {
  let order = members.map((_, index) => index).sort((a, b) => members[b]!.choices.length - members[a]!.choices.length || a - b);
  let best: { looks: ComposedLook[]; dressed: number } | undefined;

  for (let attempt = 0; attempt < members.length; attempt += 1) {
    const looks: ComposedLook[] = [];
    const left = new Set(freeIds);
    for (const index of order) {
      const { positions, choices } = members[index]!;
      const look = composeLook(
        positions.map((position) => ({ ...position, freeIds: left })),
        choices,
        conflictOf,
      );
      looks[index] = look;
      for (const { id } of look.items ?? []) left.delete(id);
    }
    const dressed = looks.filter(({ items }) => items !== null).length;
    if (!best || dressed > best.dressed) best = { looks, dressed };
    if (dressed === members.length) break;
    const unlucky = order.find((index) => looks[index]!.items === null)!;
    order = [unlucky, ...order.filter((index) => index !== unlucky)];
  }

  // Кожен бачить кольори, які лишилися після решти родини.
  const { looks } = best!;
  return looks.map((look, index) => {
    const taken = new Set(looks.flatMap(({ items }, other) => (other === index ? [] : (items ?? []).map(({ id }) => id))));
    const { positions, choices } = members[index]!;
    const own = new Set([...freeIds].filter((id) => !taken.has(id)));
    return {
      ...look,
      ...pickInfo(
        composeLook(
          positions.map((position) => ({ ...position, freeIds: own })),
          choices,
          conflictOf,
        ),
      ),
    };
  });
}

const pickInfo = ({ parts, problems }: ComposedLook) => ({ parts, problems });
