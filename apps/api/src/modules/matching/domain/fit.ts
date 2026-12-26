import { audienceOf, type Measurements, type Size, type SizeFit } from '@alterwear/shared';

export type MeasurementName = keyof Measurements;
export type SizeChart = { size: Size } & Record<`${MeasurementName}Min` | `${MeasurementName}Max`, number>;

/** weight: наскільки відхилення псує посадку. tolerance: скільки сантиметрів ще можна терпіти. */
const RULES: Record<MeasurementName, { weight: number; tolerance: number }> = {
  chest: { weight: 1, tolerance: 4 },
  waist: { weight: 1, tolerance: 4 },
  hips: { weight: 0.5, tolerance: 4 },
  height: { weight: 0.25, tolerance: 6 },
};
/** Дитячий розмір це передусім зріст. */
const weightOf = (name: MeasurementName, { size }: SizeChart) =>
  name === 'height' && audienceOf(size) === 'child' ? 1 : RULES[name].weight;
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
    penalty += weightOf(name, chart) * distance;
  }
  return penalty;
}

const FIT_TEXTS: Record<MeasurementName, { label: string; over: string; under: string }> = {
  chest: { label: 'Груди', over: 'може тиснути', under: 'може бути вільно' },
  waist: { label: 'Талія', over: 'може тиснути', under: 'може бути вільно' },
  hips: { label: 'Стегна', over: 'може тягнути', under: 'може бути вільно' },
  height: { label: 'Зріст', over: 'буде коротким', under: 'буде довгим' },
};
/** Скільки відсотків відповідності забирає одиниця штрафу. */
const PERCENT_PER_POINT = 8;

/** Наскільки розмір личить тілу і на що зважати. */
export function assessFit(body: Measurements, chart: SizeChart): SizeFit {
  const found = deviations(body, chart);
  const penalty = found.reduce((sum, { name, value }) => sum + weightOf(name, chart) * Math.abs(value), 0);
  return {
    size: chart.size,
    percent: Math.max(0, Math.round(100 - penalty * PERCENT_PER_POINT)),
    isWearable: fitPenalty(body, chart) !== null,
    notes: found.map(({ name, value }) => {
      const { label, over, under } = FIT_TEXTS[name];
      return `${label} на ${Math.abs(value)} см ${value > 0 ? `більше за розмір: ${over}` : `менше за розмір: ${under}`}`;
    }),
  };
}

/** Найближчий розмір, навіть якщо мірки поза таблицею: костюм однаково шиємо за мірками. */
export function closestSize(body: Measurements, charts: SizeChart[]): Size {
  const penaltyOf = (chart: SizeChart) =>
    deviations(body, chart).reduce((sum, { name, value }) => sum + weightOf(name, chart) * Math.abs(value), 0);
  return charts.reduce((best, chart) => (penaltyOf(chart) < penaltyOf(best) ? chart : best)).size;
}

export const deviations = (body: Measurements, chart: SizeChart) =>
  NAMES.map((name) => ({ name, value: deviation(body[name], chart[`${name}Min`], chart[`${name}Max`]) })).filter(
    ({ value }) => value !== 0,
  );
