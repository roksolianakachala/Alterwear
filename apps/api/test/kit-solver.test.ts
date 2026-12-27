import { describe, expect, it } from 'vitest';
import { fitPenalty, type SizeChart } from '../src/modules/matching/domain/fit.js';
import { solveKit, type Candidate } from '../src/modules/inventory/domain/kit-solver.js';

const item = (id: number, cost: number, penalty: number): Candidate => ({ id, cost, penalty });
const ids = (solution: ReturnType<typeof solveKit>) => solution?.items.map((candidate) => candidate.id);

describe('підбір комплекту', () => {
  // Приклад із документа: найкращі речі окремо разом не вкладаються в бюджет.
  const dresses = [item(1, 500, 0), item(2, 400, 2)];
  const crowns = [item(3, 450, 0), item(4, 300, 1)];

  it('враховує спільний бюджет, а не вибирає речі окремо', () => {
    expect(solveKit([dresses, crowns], { maxCost: 900 })).toMatchObject({ cost: 800, penalty: 1 });
    expect(ids(solveKit([dresses, crowns], { maxCost: 900 }))).toEqual([1, 4]);
    expect(ids(solveKit([dresses, crowns]))).toEqual([1, 3]);
  });

  it('не поєднує несумісні речі', () => {
    const conflicts = (a: Candidate, b: Candidate) => [a.id, b.id].sort().join() === '1,3';
    expect(ids(solveKit([dresses, crowns], { conflicts }))).toEqual([1, 4]);
  });

  it('повертає null, коли комплект неможливий', () => {
    expect(solveKit([dresses, crowns], { maxCost: 699 })).toBeNull();
    expect(solveKit([dresses, []])).toBeNull();
    expect(solveKit([dresses, crowns], { conflicts: () => true })).toBeNull();
  });

  it('за однакового штрафу вибирає дешевше', () => {
    expect(ids(solveKit([[item(1, 500, 0), item(2, 300, 0)]]))).toEqual([2]);
  });

  it('знаходить те саме, що й повний перебір, але за менше кроків', () => {
    let seed = 42;
    const random = (max: number) => {
      seed = (seed * 1_103_515_245 + 12_345) % 2_147_483_648;
      return Math.floor((seed / 2_147_483_648) * max);
    };
    let solverSteps = 0;
    let allCombinations = 0;

    for (let round = 0; round < 200; round += 1) {
      let id = 0;
      const positions = Array.from({ length: 4 }, () =>
        Array.from({ length: 2 + random(5) }, () => item((id += 1), 100 + random(400), random(6))),
      );
      const forbidden = new Set(Array.from({ length: 12 }, () => `${1 + random(id)}-${1 + random(id)}`));
      const conflicts = (a: Candidate, b: Candidate) => forbidden.has(`${a.id}-${b.id}`) || forbidden.has(`${b.id}-${a.id}`);
      const maxCost = 700 + random(900);
      const costPenalty = (cost: number) => Math.max(0, cost - 900) / 100;

      const combinations = positions.reduce<Candidate[][]>(
        (rows, candidates) => rows.flatMap((row) => candidates.map((candidate) => [...row, candidate])),
        [[]],
      );
      const expected = combinations
        .filter((row) => row.every((a, i) => row.slice(i + 1).every((b) => !conflicts(a, b))))
        .map((row) => {
          const cost = row.reduce((sum, candidate) => sum + candidate.cost, 0);
          return { cost, penalty: row.reduce((sum, candidate) => sum + candidate.penalty, 0) + costPenalty(cost) };
        })
        .filter(({ cost }) => cost <= maxCost)
        .sort((a, b) => a.penalty - b.penalty || a.cost - b.cost)[0];

      const actual = solveKit(positions, { conflicts, maxCost, costPenalty });
      expect(actual === null).toBe(expected === undefined);
      if (expected) expect(actual!.penalty).toBeCloseTo(expected.penalty, 6);
      expect(actual?.cost).toBe(expected?.cost);
      solverSteps += actual?.steps ?? 0;
      allCombinations += combinations.length;
    }
    expect(solverSteps).toBeLessThan(allCombinations / 3);
  });

  it('зупиняється на великій задачі й чесно про це каже', () => {
    const positions = Array.from({ length: 12 }, (_, p) =>
      Array.from({ length: 20 }, (_, i) => item(p * 100 + i, 100 + ((i * 37 + p * 11) % 90), (i * 7 + p) % 13)),
    );
    const solution = solveKit(positions, { maxCost: 1300, maxSteps: 5000 });
    expect(solution?.steps ?? 5000).toBeLessThanOrEqual(5000);
    if (solution) expect(solution.isComplete).toBe(false);
  });
});

describe('посадка', () => {
  const chart: SizeChart = {
    size: 'M', chestMin: 90, chestMax: 98, waistMin: 70, waistMax: 78, hipsMin: 96, hipsMax: 104, heightMin: 160, heightMax: 178,
  };
  const body = { height: 168, chest: 94, waist: 74, hips: 100 };

  it('не штрафує в межах розміру й зважує відхилення', () => {
    expect(fitPenalty(body, chart)).toBe(0);
    expect(fitPenalty({ ...body, waist: 80 }, chart)).toBe(2);
    expect(fitPenalty({ ...body, waist: 80, hips: 94 }, chart)).toBe(3);
  });

  it('відкидає річ, якщо відхилення завелике', () => {
    expect(fitPenalty({ ...body, chest: 103 }, chart)).toBeNull();
    expect(fitPenalty({ ...body, height: 150 }, chart)).toBeNull();
  });
});
