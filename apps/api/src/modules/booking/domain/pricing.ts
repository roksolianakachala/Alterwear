import type { Price } from '@alterwear/shared';

/** Чим довша оренда, тим більша знижка. Від найдовшого строку до найкоротшого. */
const DISCOUNTS = [
  { fromDays: 7, percent: 15 },
  { fromDays: 5, percent: 10 },
  { fromDays: 3, percent: 5 },
];

const sumOf = (prices: number[]) => prices.reduce((sum, price) => sum + price, 0);

export const discountPercentFor = (days: number) => DISCOUNTS.find(({ fromDays }) => days >= fromDays)?.percent ?? 0;

export function calculatePrice(input: {
  days: number;
  costumeDailyPrice: number;
  /** Наскільки вибрані обов'язкові речі дорожчі за базові. */
  surcharges?: number[];
  extrasDailyPrices: number[];
  deposit: number;
}): Price {
  const costume = input.costumeDailyPrice * input.days;
  const surcharge = sumOf(input.surcharges ?? []) * input.days;
  const extras = sumOf(input.extrasDailyPrices) * input.days;
  const discountPercent = discountPercentFor(input.days);
  const discount = Math.round(((costume + surcharge + extras) * discountPercent) / 100);
  return {
    days: input.days,
    costume,
    surcharge,
    extras,
    discountPercent,
    discount,
    total: costume + surcharge + extras - discount,
    deposit: input.deposit,
  };
}
