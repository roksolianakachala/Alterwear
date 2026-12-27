import type { PartChoice } from '@alterwear/shared';
import type { KitItem } from '../application/inventory-reservation.port.js';
import { solveKit } from './kit-solver.js';

export type PartPosition = { componentTypeId: number; name: string; isRequired: boolean; items: KitItem[] };
export type KitStatus = 'free' | 'alternative' | 'busy';
export type PartStatus = {
  componentId: number;
  name: string;
  isRequired: boolean;
  status: KitStatus;
  /** Річ вільна, але до решти комплекту не пасує: чому. */
  clash?: string;
};

type Conflicts = (a: KitItem, b: KitItem) => string | null;

const canCompose = (domains: KitItem[][], conflictOf: Conflicts) =>
  solveKit(
    domains.map((items) => items.map((item) => ({ id: item.id, cost: 0, penalty: 0, item }))),
    { conflicts: (a, b) => conflictOf(a.item, b.item) !== null },
  ) !== null;

/** Деталі, які клієнт бере: усі обов'язкові та вибрані додаткові. */
export const selectParts = <P extends PartPosition>(positions: P[], choices: PartChoice[]) =>
  positions.filter(
    ({ componentTypeId, isRequired }) => isRequired || choices.some(({ componentId }) => componentId === componentTypeId),
  );

/**
 * Чи можна взяти вибраний комплект, якщо вільні лише речі з freeIds.
 * alternative: саме такого немає, але вистачить речей для іншої комплектації.
 */
export function kitStatus(
  positions: PartPosition[],
  choices: PartChoice[],
  freeIds: ReadonlySet<number>,
  conflictOf: Conflicts,
): { status: KitStatus; parts: PartStatus[] } {
  const colorOf = new Map(choices.map(({ componentId, color }) => [componentId, color]));
  const selected = selectParts(positions, choices).map((position) => {
    const color = colorOf.get(position.componentTypeId);
    const free = position.items.filter((item) => freeIds.has(item.id));
    return { ...position, free, exact: free.filter((item) => color === undefined || item.color === color) };
  });
  const parts = selected.map(({ componentTypeId, name, isRequired, free, exact }): PartStatus => ({
    componentId: componentTypeId,
    name,
    isRequired,
    status: exact.length > 0 ? 'free' : free.length > 0 ? 'alternative' : 'busy',
  }));
  const exact = selected.map((part) => part.exact);
  if (parts.every(({ status }) => status === 'free') && !canCompose(exact, conflictOf)) markClash(selected, parts, conflictOf);
  const required = selected.filter(({ isRequired }) => isRequired).map(({ free }) => free);
  return { status: canCompose(exact, conflictOf) ? 'free' : canCompose(required, conflictOf) ? 'alternative' : 'busy', parts };
}

type Selected = { free: KitItem[]; exact: KitItem[] };

/**
 * Кожна деталь вільна, але разом вони не поєднуються. Знаходить ту, що заважає, щоб назвати її клієнтові.
 * Перша деталь головна, тому за рівних умов називаємо другорядну: плащ, а не сукню.
 */
function markClash(selected: Selected[], parts: PartStatus[], conflictOf: Conflicts): void {
  const others = (index: number) => selected.filter((_, other) => other !== index);
  const suits = (item: KitItem, index: number) =>
    others(index).every(({ exact }) => exact.some((other) => conflictOf(item, other) === null));
  for (let index = selected.length - 1; index >= 0; index -= 1) {
    const { exact, free } = selected[index]!;
    if (exact.some((item) => suits(item, index))) continue;
    const reason = others(index)
      .flatMap((part) => part.exact)
      .map((other) => conflictOf(exact[0]!, other))
      .find((text) => text !== null);
    parts[index] = {
      ...parts[index]!,
      status: free.some((item) => suits(item, index)) ? 'alternative' : 'busy',
      clash: reason ?? undefined,
    };
    return;
  }
}
