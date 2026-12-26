import { z } from 'zod';
import { LONGEST_RENTAL_DAYS } from './catalog.js';

const whole = (min: number, max: number) =>
  z.number({ error: 'Вкажіть число' }).int('Лише цілі числа').min(min, `Не менше ${min}`).max(max, `Не більше ${max}`);

/**
 * Правила прокату. Сервер застосовує їх автоматично, адміністратор змінює в кабінеті.
 * Значення за замовчуванням діють, поки в базі немає іншого.
 */
export const rentalRulesSchema = z
  .object({
    autoConfirm: z.boolean().default(true),
    holdMinutes: whole(5, 120).default(15),
    maxActiveHolds: whole(1, 10).default(3),
    minRentalDays: whole(1, 7).default(1),
    maxRentalDays: whole(1, LONGEST_RENTAL_DAYS).default(14),
    horizonDays: whole(7, 365).default(180),
    /** Скільки днів річ зайнята до видачі та після повернення. */
    preparationDays: whole(0, 7).default(0),
    cleaningDays: whole(0, 7).default(1),
    /** Скасування безкоштовне, якщо до видачі лишилося щонайменше стільки днів. */
    freeCancelDays: whole(0, 30).default(1),
    lateCancelPercent: whole(0, 100).default(20),
    closeNoShow: z.boolean().default(true),
    autoExtend: z.boolean().default(true),
    autoExtendDays: whole(1, LONGEST_RENTAL_DAYS).default(7),
    autoReplace: z.boolean().default(true),
    /** Наскільки дорожчим може стати комплект із заміною, якщо різницю бере на себе прокат. */
    maxReplacementPercent: whole(0, 100).default(20),
    /** За скільки днів до видачі шукати заміну речі, яка ще може повернутися з ремонту. */
    replaceWithinDays: whole(0, 60).default(3),
    replacementAnswerHours: whole(1, 168).default(24),
    /** Доба запізнення у відсотках від звичайної ціни доби. */
    lateFeePercent: whole(0, 300).default(100),
    /** Скільки днів шиють костюм і скільки замовлень майстерня веде одночасно. */
    tailoringDays: whole(1, 60).default(10),
    tailoringCapacity: whole(1, 50).default(3),
    /** Частка вартості пошиття, яку доплачує клієнт, та ціна доби й застава від тієї самої вартості. */
    tailoringSharePercent: whole(0, 100).default(40),
    tailoringDailyPercent: whole(1, 100).default(6),
    tailoringDepositPercent: whole(0, 100).default(30),
    /** Скільки днів чекаємо на передоплату. */
    tailoringPrepayDays: whole(1, 30).default(2),
  })
  .refine((rules) => rules.minRentalDays <= rules.maxRentalDays, {
    path: ['maxRentalDays'],
    message: 'Найдовша оренда коротша за найменшу',
  });

export type RentalRules = z.infer<typeof rentalRulesSchema>;
export const DEFAULT_RULES: RentalRules = rentalRulesSchema.parse({});
