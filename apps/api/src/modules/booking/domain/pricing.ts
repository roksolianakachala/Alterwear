import type { Discount, Price } from '@alterwear/shared';

/** Знижки, з якими починає новий прокат. Далі їх змінює адміністратор. */
export const DEFAULT_DISCOUNTS: Discount[] = [
  { fromDays: 7, percent: 15 },
  { fromDays: 5, percent: 10 },
  { fromDays: 3, percent: 5 },
];

const sumOf = (prices: number[]) => prices.reduce((sum, price) => sum + price, 0);

/** Діє знижка за найдовший строк, якого досягла оренда. */
export function discountPercentFor(days: number, discounts: Discount[]): number {
  const reached = discounts.filter(({ fromDays }) => days >= fromDays);
  return reached.sort((a, b) => b.fromDays - a.fromDays)[0]?.percent ?? 0;
}

export function calculatePrice(input: {
  days: number;
  costumeDailyPrice: number;
  /** Наскільки вибрані обов'язкові речі дорожчі за базові. */
  surcharges?: number[];
  extrasDailyPrices: number[];
  deposit: number;
  discounts: Discount[];
}): Price {
  const costume = input.costumeDailyPrice * input.days;
  const surcharge = sumOf(input.surcharges ?? []) * input.days;
  const extras = sumOf(input.extrasDailyPrices) * input.days;
  const discountPercent = discountPercentFor(input.days, input.discounts);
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
