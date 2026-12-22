import type { Discount, Match, MatchingRequest, Measurements } from '@alterwear/shared';
import { rentalDays } from '@alterwear/shared';
import { calculatePrice, discountPercentFor } from '../../booking/domain/pricing.js';
import type { KitItem } from '../../inventory/application/inventory-reservation.port.js';
import { solveKit } from '../../inventory/domain/kit-solver.js';
import { deviations, fitPenalty, type MeasurementName, type SizeChart } from './fit.js';

/** Ваги м'яких побажань. Одиниця приблизно дорівнює одному сантиметру поганої посадки. */
const PENALTY = { theme: 6, color: 3, missingExtra: 1, overBudget: 20 };
/** Обмежує перебір, якщо речей одного виду стане дуже багато. */
const MAX_CANDIDATES = 20;

export type MatchingCostume = {
  id: number;
  title: string;
  imageUrl: string | null;
  dailyPrice: number;
  deposit: number;
  themes: { slug: string; name: string }[];
  /** Для кожної позиції всі вільні речі будь-якого розміру. */
  positions: { isRequired: boolean; items: KitItem[] }[];
};

export type MatchingContext = {
  charts: ReadonlyMap<string, SizeChart>;
  conflicts: (a: KitItem, b: KitItem) => boolean;
  discounts: Discount[];
};

export type RankedMatch = { match: Match; penalty: number };

type Candidate = { id: number; cost: number; penalty: number; item: KitItem | null };

/** Найкращий комплект цього костюма або null, якщо жорсткі вимоги виконати неможливо. */
export function matchCostume(
  costume: MatchingCostume,
  request: MatchingRequest,
  { charts, conflicts, discounts }: MatchingContext,
): RankedMatch | null {
  const days = rentalDays(request.from, request.to);
  const positions = costume.positions.filter(({ isRequired }) => isRequired || request.withExtras);

  const domains = positions.map(({ isRequired, items }) => {
    const candidates = items
      .flatMap((item): Candidate[] => {
        const fit = fitOf(item, request, charts);
        if (fit === null) return [];
        const isWrongColor = request.color !== undefined && item.color !== request.color;
        return [
          {
            id: item.id,
            cost: isRequired ? item.surcharge : item.dailyPrice,
            penalty: fit + (isWrongColor ? PENALTY.color / positions.length : 0),
            item,
          },
        ];
      })
      .sort((a, b) => a.penalty - b.penalty || a.cost - b.cost || a.id - b.id)
      .slice(0, MAX_CANDIDATES);
    // Від необов'язкової деталі можна відмовитися: це ще один варіант для позиції.
    if (!isRequired) candidates.push({ id: 0, cost: 0, penalty: PENALTY.missingExtra, item: null });
    return candidates;
  });

  const { budget } = request;
  const percentToPay = 100 - discountPercentFor(days, discounts);
  const totalOf = (cost: number) => ((costume.dailyPrice + cost) * days * percentToPay) / 100;

  const solution = solveKit(domains, {
    conflicts: (a, b) => a.item !== null && b.item !== null && conflicts(a.item, b.item),
    // Бюджет заданий за весь строк зі знижкою, а алгоритм рахує доплату за добу.
    maxCost:
      budget !== undefined && request.strictBudget
        ? Math.floor((budget * 100) / (days * percentToPay)) - costume.dailyPrice
        : undefined,
    costPenalty:
      budget === undefined ? undefined : (cost) => (Math.max(0, totalOf(cost) - budget) / budget) * PENALTY.overBudget,
  });
  if (!solution) return null;

  const items = solution.items.flatMap(({ item }) => (item ? [item] : []));
  const price = calculatePrice({
    days,
    costumeDailyPrice: costume.dailyPrice,
    surcharges: items.map((item) => item.surcharge),
    extrasDailyPrices: items.filter((item) => !item.isRequired).map((item) => item.dailyPrice),
    deposit: costume.deposit,
    discounts,
  });
  const hasTheme = !request.theme || costume.themes.some(({ slug }) => slug === request.theme);

  return {
    penalty: solution.penalty + (hasTheme ? 0 : PENALTY.theme),
    match: {
      costume: { id: costume.id, title: costume.title, imageUrl: costume.imageUrl },
      items: items.map(({ id, code, name, color, size }) => ({ id, code, name, color, size })),
      price,
      ...explain(costume, request, items, price.total, hasTheme, charts),
    },
  };
}

/** 0: підходить ідеально. null: річ не можна пропонувати. */
function fitOf(item: KitItem, request: MatchingRequest, charts: MatchingContext['charts']): number | null {
  const chart = charts.get(item.size);
  // Розміру немає в довіднику, отже річ універсальна: корона, маска, плащ.
  if (!chart) return 0;
  if (request.measurements) return fitPenalty(request.measurements, chart);
  return item.size === request.size ? 0 : null;
}

const MEASUREMENT_LABELS: Record<MeasurementName, string> = {
  chest: 'груди',
  waist: 'талія',
  hips: 'стегна',
  height: 'зріст',
};
const uah = (kopecks: number) => `${new Intl.NumberFormat('uk-UA', { maximumFractionDigits: 2 }).format(kopecks / 100)} грн`;
const listNames = (items: KitItem[]) => items.map((item) => item.name.toLowerCase()).join(', ');

function explain(
  costume: MatchingCostume,
  request: MatchingRequest,
  items: KitItem[],
  total: number,
  hasTheme: boolean,
  charts: MatchingContext['charts'],
): Pick<Match, 'reasons' | 'warnings'> {
  const reasons = ['Усі речі вільні на ваші дати'];
  const warnings: string[] = [];

  if (request.measurements) {
    const misfits = misfitsOf(request.measurements, items, charts);
    if (misfits.length === 0) reasons.push('Розмір відповідає вашим міркам');
    warnings.push(...misfits);
  } else if (items.some((item) => charts.has(item.size))) {
    reasons.push(`Є ваш розмір ${request.size}`);
  }

  if (request.theme) {
    if (hasTheme) reasons.push('Відповідає вибраній темі');
    else warnings.push(`Інша тема: ${costume.themes.map(({ name }) => name).join(', ')}`);
  }

  if (request.color) {
    const colored = items.filter((item) => item.color === request.color);
    if (colored.length > 0) reasons.push(`Колір «${request.color}»: ${listNames(colored)}`);
    else warnings.push(`Немає речей кольору «${request.color}»`);
  }

  const extras = items.filter((item) => !item.isRequired);
  if (extras.length > 0) reasons.push(`Додано деталі: ${listNames(extras)}`);

  if (request.budget !== undefined) {
    const rest = request.budget - total;
    if (rest >= 0) reasons.push(rest === 0 ? 'Рівно у ваш бюджет' : `У межах бюджету, лишається ${uah(rest)}`);
    else warnings.push(`Дорожче за бюджет на ${uah(-rest)}`);
  }
  return { reasons, warnings };
}

/** Одне пояснення на кожен розмір: «Розмір M: груди більші за норму на 2 см». */
function misfitsOf(body: Measurements, items: KitItem[], charts: MatchingContext['charts']): string[] {
  return [...new Set(items.map((item) => item.size))].flatMap((size) => {
    const chart = charts.get(size);
    const found = chart ? deviations(body, chart) : [];
    if (found.length === 0) return [];
    const details = found.map(({ name, value }) => `${MEASUREMENT_LABELS[name]} на ${Math.abs(value)} см ${value > 0 ? 'більше' : 'менше'}`);
    return [`Розмір ${size} трохи не за мірками: ${details.join(', ')}`];
  });
}
