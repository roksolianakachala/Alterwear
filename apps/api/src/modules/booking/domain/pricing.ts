import { discountPercentFor, type Discount, type Price } from '@alterwear/shared';

/** Знижки, з якими починає новий прокат. Далі їх змінює адміністратор. */
export const DEFAULT_DISCOUNTS: Discount[] = [
  { fromDays: 7, percent: 15 },
  { fromDays: 5, percent: 10 },
  { fromDays: 3, percent: 5 },
];

/** Власний образ коштує стільки, скільки всі його речі разом. Застава теж складається з їхніх застав. */
export const calculateMixPrice = (input: {
  days: number;
  items: { dailyPrice: number; deposit?: number }[];
  discounts: Discount[];
}): Price =>
  calculatePrice({
    days: input.days,
    costumeDailyPrice: sumOf(input.items.map((item) => item.dailyPrice)),
    extrasDailyPrices: [],
    deposit: sumOf(input.items.map((item) => item.deposit ?? 0)),
    discounts: input.discounts,
  });

const sumOf = (prices: number[]) => prices.reduce((sum, price) => sum + price, 0);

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
