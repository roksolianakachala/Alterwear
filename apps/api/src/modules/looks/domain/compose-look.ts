import type { LookPart, PartChoice } from '@alterwear/shared';
import type { KitItem } from '../../inventory/application/inventory-reservation.port.js';
import { solveKit } from '../../inventory/domain/kit-solver.js';

/** Замінити колір краще, ніж зовсім прибрати деталь. */
const PENALTY = { otherColor: 10, withoutPart: 25 };

export type LookPosition = {
  componentTypeId: number;
  name: string;
  isRequired: boolean;
  /** Усі справні речі потрібного розміру. */
  items: KitItem[];
  /** Які з них вільні на вибрані дати. */
  freeIds: ReadonlySet<number>;
};

export type ComposedLook = { parts: LookPart[]; problems: string[]; items: KitItem[] | null };
type Candidate = { id: number; cost: number; penalty: number; item: KitItem | null };

const priceOf = (item: KitItem) => (item.isRequired ? item.surcharge : item.dailyPrice);

/**
 * Перевіряє вибраний образ. Якщо взяти його неможливо, той самий алгоритм,
 * що й у підборі, шукає найближчий: змінює якнайменше деталей.
 */
export function composeLook(
  positions: LookPosition[],
  choices: PartChoice[],
  conflictOf: (a: KitItem, b: KitItem) => string | null,
): ComposedLook {
  const colorOf = new Map(choices.map((choice) => [choice.componentId, choice.color]));
  const chosen = positions.flatMap(({ componentTypeId, items }) => {
    const sample = items.find((item) => item.color === colorOf.get(componentTypeId));
    return sample ? [sample] : [];
  });

  const parts = positions.map(({ componentTypeId, name, isRequired, items, freeIds }): LookPart => {
    const others = chosen.filter((item) => item.componentTypeId !== componentTypeId);
    return {
      componentId: componentTypeId,
      name,
      isRequired,
      options: [...Map.groupBy(items, (item) => item.color)].map(([color, variants]) => ({
        color,
        dailyPrice: Math.min(...variants.map(priceOf)),
        isFree: variants.some((item) => freeIds.has(item.id)),
        conflict: others.map((other) => conflictOf(variants[0]!, other)).find((reason) => reason !== null) ?? null,
      })),
    };
  });

  const included = positions.filter(({ componentTypeId, isRequired }) => isRequired || colorOf.has(componentTypeId));
  // Перша деталь головна, тому за рівних умов змінюємо другорядну: плащ, а не сукню.
  const domains = included.map(({ componentTypeId, isRequired, items, freeIds }, index) => {
    const color = colorOf.get(componentTypeId);
    const candidates: Candidate[] = items
      .filter((item) => freeIds.has(item.id))
      .map((item) => ({
        id: item.id,
        cost: priceOf(item),
        penalty: color === undefined || item.color === color ? 0 : PENALTY.otherColor + (included.length - index) / 10,
        item,
      }));
    if (!isRequired) candidates.push({ id: 0, cost: 0, penalty: PENALTY.withoutPart, item: null });
    return candidates;
  });
  const solution = solveKit(domains, {
    conflicts: (a, b) => a.item !== null && b.item !== null && conflictOf(a.item, b.item) !== null,
  });

  return {
    parts,
    problems: findProblems(included, colorOf, chosen, conflictOf),
    items: solution?.items.flatMap(({ item }) => (item ? [item] : [])) ?? null,
  };
}

function findProblems(
  positions: LookPosition[],
  colorOf: ReadonlyMap<number, string | undefined>,
  chosen: KitItem[],
  conflictOf: (a: KitItem, b: KitItem) => string | null,
): string[] {
  const busy = positions.flatMap(({ componentTypeId, name, items, freeIds }) => {
    const color = colorOf.get(componentTypeId);
    const suitable = items.filter((item) => color === undefined || item.color === color);
    if (suitable.some((item) => freeIds.has(item.id))) return [];
    const label = color === undefined ? name : `${name}, ${color}`;
    return [suitable.length === 0 ? `${label}: немає у вашому розмірі` : `${label}: зайнято на ці дати`];
  });
  const clashes = chosen.flatMap((item, index) => chosen.slice(index + 1).flatMap((other) => conflictOf(item, other) ?? []));
  return [...busy, ...new Set(clashes)];
}
