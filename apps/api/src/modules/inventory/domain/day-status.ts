import type { PartChoice } from '@alterwear/shared';
import type { KitItem } from '../application/inventory-reservation.port.js';
import { solveKit } from './kit-solver.js';

export type PartPosition = { componentTypeId: number; name: string; isRequired: boolean; items: KitItem[] };
export type KitStatus = 'free' | 'alternative' | 'busy';
export type PartStatus = { componentId: number; name: string; isRequired: boolean; status: KitStatus };

type Conflicts = (a: KitItem, b: KitItem) => string | null;

const canCompose = (domains: KitItem[][], conflictOf?: Conflicts) =>
  solveKit(
    domains.map((items) => items.map((item) => ({ id: item.id, cost: 0, penalty: 0, item }))),
    conflictOf && { conflicts: (a, b) => conflictOf(a.item, b.item) !== null },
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
  const required = selected.filter(({ isRequired }) => isRequired).map(({ free }) => free);
  return { status: canCompose(exact, conflictOf) ? 'free' : canCompose(required) ? 'alternative' : 'busy', parts };
}
