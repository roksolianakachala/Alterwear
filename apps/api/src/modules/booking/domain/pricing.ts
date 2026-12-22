import type { Price } from '@alterwear/shared';

/** Чим довша оренда, тим більша знижка. Від найдовшого строку до найкоротшого. */
const DISCOUNTS = [
  { fromDays: 7, percent: 15 },
  { fromDays: 5, percent: 10 },
  { fromDays: 3, percent: 5 },
];

export function calculatePrice(input: {
  days: number;
  costumeDailyPrice: number;
  extrasDailyPrices: number[];
  deposit: number;
}): Price {
  const costume = input.costumeDailyPrice * input.days;
  const extras = input.extrasDailyPrices.reduce((sum, price) => sum + price, 0) * input.days;
  const discountPercent = DISCOUNTS.find(({ fromDays }) => input.days >= fromDays)?.percent ?? 0;
  const discount = Math.round(((costume + extras) * discountPercent) / 100);
  return {
    days: input.days,
    costume,
    extras,
    discountPercent,
    discount,
    total: costume + extras - discount,
    deposit: input.deposit,
  };
}
