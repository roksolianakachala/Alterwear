/**
 * Підбір комплекту як задача з обмеженнями (CSP).
 *
 * Змінна:     позиція комплекту (сукня, корона, плащ).
 * Значення:   речі, які можуть її зайняти.
 * Обмеження:  речі сумісні між собою, сума не більша за maxCost.
 * Мета:       найменший штраф, а за однакового штрафу найменша ціна.
 *
 * Модуль не знає ні про базу, ні про NestJS.
 */
export type Candidate = {
  id: number;
  cost: number;
  /** Чим гірше річ відповідає побажанням, тим більше число. */
  penalty: number;
};

export type SolverOptions<C extends Candidate> = {
  conflicts?: (a: C, b: C) => boolean;
  maxCost?: number;
  /** Штраф за загальну ціну. Має не зменшуватися зі зростанням ціни, інакше відсікання гілок буде хибним. */
  costPenalty?: (cost: number) => number;
  /** Перебір експоненційний, тому кількість кроків обмежена. */
  maxSteps?: number;
};

export type Solution<C extends Candidate> = {
  /** У тому ж порядку, що й позиції на вході. */
  items: C[];
  cost: number;
  penalty: number;
  steps: number;
  /** false: перебір зупинено за лімітом, тож кращий варіант міг лишитися незнайденим. */
  isComplete: boolean;
};

type Domain<C> = { position: number; candidates: C[] };

const EPSILON = 1e-9;
const minOf = <C>(items: C[], value: (item: C) => number) => items.reduce((min, item) => Math.min(min, value(item)), Infinity);

export function solveKit<C extends Candidate>(positions: C[][], options: SolverOptions<C> = {}): Solution<C> | null {
  const { conflicts = () => false, maxCost = Infinity, costPenalty = () => 0, maxSteps = 20_000 } = options;
  const chosen = new Array<C>(positions.length);
  let best: { items: C[]; cost: number; penalty: number } | null = null;
  let steps = 0;
  let isComplete = true;

  const search = (domains: Domain<C>[], cost: number, penalty: number): void => {
    if (steps >= maxSteps) {
      isComplete = false;
      return;
    }
    steps += 1;

    // Branch and bound: найкраще, чого ще може досягти ця гілка.
    const lowestCost = cost + domains.reduce((sum, domain) => sum + minOf(domain.candidates, (c) => c.cost), 0);
    if (lowestCost > maxCost) return;
    const lowestPenalty =
      penalty + domains.reduce((sum, domain) => sum + minOf(domain.candidates, (c) => c.penalty), 0) + costPenalty(lowestCost);
    if (best) {
      const difference = lowestPenalty - best.penalty;
      if (difference > EPSILON || (difference > -EPSILON && lowestCost >= best.cost)) return;
    }

    if (domains.length === 0) {
      best = { items: [...chosen], cost, penalty: lowestPenalty };
      return;
    }

    // MRV: спершу позиція з найменшою кількістю варіантів, щоб глухий кут виявився раніше.
    const next = domains.reduce((a, b) => (b.candidates.length < a.candidates.length ? b : a));
    const rest = domains.filter((domain) => domain !== next);

    for (const candidate of [...next.candidates].sort((a, b) => a.penalty - b.penalty || a.cost - b.cost || a.id - b.id)) {
      // Поширення обмежень: прибираємо з інших позицій речі, несумісні з вибраною.
      const reduced = rest.map((domain) => ({
        position: domain.position,
        candidates: domain.candidates.filter((other) => !conflicts(candidate, other)),
      }));
      if (reduced.some((domain) => domain.candidates.length === 0)) continue;

      chosen[next.position] = candidate;
      search(reduced, cost + candidate.cost, penalty + candidate.penalty);
      // Повернення назад: наступна ітерація пробує іншу річ на цій самій позиції.
    }
  };

  if (positions.length === 0 || positions.some((candidates) => candidates.length === 0)) return null;
  search(
    positions.map((candidates, position) => ({ position, candidates })),
    0,
    0,
  );
  // TypeScript не бачить, що best змінюється всередині search.
  const found = best as { items: C[]; cost: number; penalty: number } | null;
  return found && { ...found, steps, isComplete };
}
