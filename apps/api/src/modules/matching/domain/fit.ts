import type { Measurements, Size } from '@alterwear/shared';

export type MeasurementName = keyof Measurements;
export type SizeChart = { size: Size } & Record<`${MeasurementName}Min` | `${MeasurementName}Max`, number>;

/** weight: наскільки відхилення псує посадку. tolerance: скільки сантиметрів ще можна терпіти. */
const RULES: Record<MeasurementName, { weight: number; tolerance: number }> = {
  chest: { weight: 1, tolerance: 4 },
  waist: { weight: 1, tolerance: 4 },
  hips: { weight: 0.5, tolerance: 4 },
  height: { weight: 0.25, tolerance: 6 },
};
const NAMES = Object.keys(RULES) as MeasurementName[];

/** На скільки сантиметрів мірка виходить за межі розміру. Від'ємне число: річ буде завелика. */
export const deviation = (value: number, min: number, max: number): number =>
  value > max ? value - max : value < min ? value - min : 0;

/**
 * P = сума за мірками: вага · max(0, min − x, x − max).
 * null означає, що річ не можна пропонувати: хоча б одна мірка надто далеко від меж.
 */
export function fitPenalty(body: Measurements, chart: SizeChart): number | null {
  let penalty = 0;
  for (const name of NAMES) {
    const distance = Math.abs(deviation(body[name], chart[`${name}Min`], chart[`${name}Max`]));
    if (distance > RULES[name].tolerance) return null;
    penalty += RULES[name].weight * distance;
  }
  return penalty;
}

export const deviations = (body: Measurements, chart: SizeChart) =>
  NAMES.map((name) => ({ name, value: deviation(body[name], chart[`${name}Min`], chart[`${name}Max`]) })).filter(
    ({ value }) => value !== 0,
  );
