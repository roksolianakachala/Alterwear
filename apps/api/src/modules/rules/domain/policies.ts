import { rentalPeriodIssues, type RentalRules } from '@alterwear/shared';
import type { Rule } from './rule-engine.js';

export type ConfirmationFacts = {
  rules: RentalRules;
  today: string;
  startDate: string;
  endDate: string;
  /** false: бронь оформили раніше, і день видачі вже міг настати. */
  isNew: boolean;
  totalPrice: number;
  /** Обов'язкові деталі костюма, яких у броні немає. */
  missingParts: string[];
  items: { id: number; name: string; problem: string | null }[];
  /** Чому речі комплекту не поєднуються між собою. */
  conflicts: string[];
};

export const confirmationPolicy: Rule<ConfirmationFacts>[] = [
  {
    text: 'Дати відповідають правилам прокату',
    onFail: 'refuse',
    check: ({ rules, today, startDate, endDate, isNew }) =>
      isNew
        ? (rentalPeriodIssues(startDate, endDate, today, rules)[0]?.message ?? null)
        : endDate < today
          ? 'Строк оренди вже минув'
          : null,
  },
  {
    text: 'Комплект повний',
    onFail: 'refuse',
    check: ({ missingParts }) => (missingParts.length > 0 ? `Бракує деталей: ${missingParts.join(', ')}` : null),
  },
  {
    text: 'Кожна річ справна й вільна на весь строк',
    onFail: 'refuse',
    check: ({ items }) =>
      items
        .filter(({ problem }) => problem !== null)
        .map(({ name, problem }) => `${name}: ${problem}`)
        .join('; ') || null,
  },
  {
    text: 'Речі поєднуються між собою',
    onFail: 'review',
    check: ({ conflicts }) => conflicts.join('; ') || null,
  },
  {
    text: 'Вартість розраховано й зафіксовано',
    onFail: 'review',
    check: ({ totalPrice }) => (totalPrice > 0 ? null : 'Вартість оренди дорівнює нулю'),
  },
  {
    text: 'Автоматичне підтвердження ввімкнено',
    onFail: 'review',
    check: ({ rules }) => (rules.autoConfirm ? null : 'Автоматичне підтвердження вимкнено'),
  },
];

/** Те, що дні вільні, а строк не довший за дозволений, перевіряє запит до інвентаря. */
export const extensionPolicy: Rule<{ rules: RentalRules; extraDays: number }>[] = [
  {
    text: 'Автоматичне продовження ввімкнено',
    onFail: 'review',
    check: ({ rules }) => (rules.autoExtend ? null : 'Автоматичне продовження вимкнено'),
  },
  {
    text: 'Продовження в межах дозволеного',
    onFail: 'review',
    check: ({ rules, extraDays }) =>
      extraDays <= rules.autoExtendDays ? null : `Просять ще ${extraDays} дн., а автоматично можна ${rules.autoExtendDays}`,
  },
];

export const replacementPolicy: Rule<{ rules: RentalRules; priceDiff: number; totalPrice: number }>[] = [
  {
    text: 'Автоматичну заміну ввімкнено',
    onFail: 'review',
    check: ({ rules }) => (rules.autoReplace ? null : 'Автоматичну заміну вимкнено'),
  },
  {
    text: 'Різниця в ціні в межах дозволеного',
    onFail: 'review',
    check: ({ rules, priceDiff, totalPrice }) =>
      priceDiff * 100 <= totalPrice * rules.maxReplacementPercent
        ? null
        : `Заміна дорожча більш ніж на ${rules.maxReplacementPercent}% від ціни броні`,
  },
];
