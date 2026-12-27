import { z } from 'zod';
import { clientRequestSchema } from './client-requests.js';
import { optionalText } from './input.js';
import { ownReviewSchema } from './reviews.js';
import { AUDIENCES, rentalDays, LONGEST_RENTAL_DAYS, SIZES } from './catalog.js';
import type { RentalRules } from './rules.js';

export const BOOKING_STATUSES = [
  'hold',
  'pending',
  'confirmed',
  'issued',
  'returned',
  'cancelled',
  'rejected',
  'expired',
] as const;

/** Дата РРРР-ММ-ДД за київським часом, де б не працював сервер чи браузер. */
export const kyivDate = (moment = new Date()) => moment.toLocaleDateString('sv-SE', { timeZone: 'Europe/Kyiv' });

export const addDays = (date: string, days: number) =>
  new Date(Date.parse(date) + days * 86_400_000).toISOString().slice(0, 10);

const isoDate = z.iso.date('Виберіть дату');

export type PeriodRules = Pick<RentalRules, 'minRentalDays' | 'maxRentalDays' | 'horizonDays'>;
/** Схеми перевіряють лише технічні межі. Діючі правила прокату знає сервер. */
const TECHNICAL_LIMITS: PeriodRules = { minRentalDays: 1, maxRentalDays: LONGEST_RENTAL_DAYS, horizonDays: 365 };

/** Правила строку оренди, спільні для бронювання, підбору й календаря. */
export function rentalPeriodIssues(
  from: string,
  to: string,
  today: string,
  { minRentalDays, maxRentalDays, horizonDays }: PeriodRules = TECHNICAL_LIMITS,
): { path: 'from' | 'to'; message: string }[] {
  const issues: { path: 'from' | 'to'; message: string }[] = [];
  // Про порожню дату вже сказала сама схема.
  if (!Date.parse(from) || !Date.parse(to)) return issues;
  const days = rentalDays(from, to);
  if (from < today) issues.push({ path: 'from', message: 'Ця дата вже минула' });
  if (from > addDays(today, horizonDays)) {
    issues.push({ path: 'from', message: `Бронювати можна не далі ніж на ${horizonDays} днів уперед` });
  }
  if (days < 1) issues.push({ path: 'to', message: 'Повернення не може бути раніше за видачу' });
  else if (days < minRentalDays) issues.push({ path: 'to', message: `Найкоротша оренда: ${minRentalDays} дн.` });
  if (days > maxRentalDays) issues.push({ path: 'to', message: `Оренда триває не довше ${maxRentalDays} днів` });
  return issues;
}

/**
 * Є два способи забронювати: вказати розмір, і сервер сам вибере вільні речі,
 * або передати items, тобто конкретні речі, які запропонував підбір.
 */
export const bookingRequestSchema = z
  .object({
    /** Немає, якщо клієнт склав власний образ із речей різних костюмів: тоді items обов'язкові. */
    costumeId: z.number().int().positive().optional(),
    /** Назва власного образу. */
    lookName: z.string().trim().min(1).max(60, 'Не довше 60 символів').optional(),
    size: z.enum(SIZES, 'Виберіть розмір').optional(),
    from: isoDate,
    to: isoDate,
    /** Необов'язкові деталі комплекту, які клієнт додає за бажанням. */
    extras: z.array(z.number().int().positive()).max(10).default([]),
    items: z.array(z.number().int().positive()).min(1).max(20).optional(),
  })
  .superRefine((request, ctx) => {
    for (const { path, message } of rentalPeriodIssues(request.from, request.to, kyivDate())) {
      ctx.addIssue({ code: 'custom', path: [path], message });
    }
    if (!request.costumeId && !request.items) ctx.addIssue({ code: 'custom', path: ['items'], message: 'Візьміть хоча б одну річ' });
    else if (!request.size && !request.items) ctx.addIssue({ code: 'custom', path: ['size'], message: 'Виберіть розмір' });
    if (request.items && (request.size || request.extras.length > 0)) {
      ctx.addIssue({ code: 'custom', path: ['items'], message: 'Для вибраних речей розмір і додаткові деталі не вказують' });
    }
  });

export const priceSchema = z.object({
  days: z.number().int(),
  costume: z.number().int(),
  /** Доплата за дорожчі варіанти обов'язкових речей. */
  surcharge: z.number().int(),
  extras: z.number().int(),
  discountPercent: z.number().int(),
  discount: z.number().int(),
  total: z.number().int(),
  deposit: z.number().int(),
});

/** price дорівнює null, коли комплект зайнятий; тоді nearestFrom підказує найближчу вільну дату. */
export const quoteSchema = z.object({
  price: priceSchema.nullable(),
  nearestFrom: z.string().nullable(),
});

export const kitItemSchema = z.object({
  id: z.number().int(),
  code: z.string(),
  name: z.string(),
  color: z.string(),
  size: z.string(),
});

export const replacementSchema = z.object({
  id: z.number().int(),
  status: z.enum(['pending', 'accepted', 'declined', 'cancelled']),
  reason: z.string(),
  /** Наскільки зміниться ціна броні після згоди. */
  priceDiff: z.number().int(),
  oldItem: kitItemSchema,
  newItem: kitItemSchema,
});

/** Річ броні. У власному образі кожна має ціну за добу й заставу, з якими погодився клієнт. */
export const bookedItemSchema = kitItemSchema.extend({
  /** Вид речі: за ним власний образ відкривають у конструкторі знову. */
  componentId: z.number().int(),
  dailyPrice: z.number().int().nullable(),
  deposit: z.number().int().nullable(),
});

/** Підсумок повернення: що утримано із застави. */
export const settlementSchema = z.object({
  lateDays: z.number().int(),
  lateFee: z.number().int(),
  damages: z.array(
    z.object({ itemId: z.number().int(), state: z.enum(['damaged', 'lost']), note: z.string(), charge: z.number().int() }),
  ),
  /** Скільки застави повернуто клієнту. */
  refund: z.number().int(),
});

export const bookingSchema = z.object({
  id: z.number().int(),
  status: z.enum(BOOKING_STATUSES),
  /** id: null, якщо це власний образ із речей різних костюмів. */
  costume: z.object({ id: z.number().int().nullable(), title: z.string(), imageUrl: z.string().nullable() }),
  /** Для кого речі: дорослий і дитячий гардероби різні. */
  audience: z.enum(AUDIENCES),
  /** null: речі підібрано за мірками, і розміри в них різні. */
  size: z.enum(SIZES).nullable(),
  startDate: z.string(),
  endDate: z.string(),
  totalPrice: z.number().int(),
  deposit: z.number().int(),
  /** Доплата за пошиття. Вона вже входить у totalPrice. */
  sewingFee: z.number().int(),
  /** Сімейне замовлення, частиною якого є ця бронь. */
  family: z
    .object({
      id: z.number().int(),
      title: z.string(),
      bookings: z.array(z.object({ id: z.number().int(), title: z.string(), status: z.enum(BOOKING_STATUSES) })),
    })
    .nullable(),
  /** Замовлення на пошиття, з якого створено бронь. */
  tailoring: z.object({ id: z.number().int(), status: z.string(), isPublished: z.boolean() }).nullable(),
  /** Скільки оренди ще не сплачено. Від'ємне: стільки треба повернути. */
  rentDue: z.number().int(),
  /** Рахує сервер, тому неправильний годинник на комп'ютері клієнта не заважає. */
  holdSecondsLeft: z.number().int().nullable(),
  items: z.array(bookedItemSchema),
  replacements: z.array(replacementSchema),
  settlement: settlementSchema.nullable(),
  review: ownReviewSchema.nullable(),
  requests: z.array(clientRequestSchema),
  /** Чому бронь має такий статус. Порожньо, якщо пояснювати нічого. */
  statusReason: z.string().nullable(),
  /** Умови скасування, з якими погодився клієнт. null: стара бронь без плати за скасування. */
  cancelTerms: z.object({ freeDays: z.number().int(), latePercent: z.number().int() }).nullable(),
  /** Скільки коштує скасувати зараз, а для скасованої броні скільки утримано. */
  cancelFee: z.number().int(),
});

/** Видача й повернення мають окремі запити, бо потребують додаткових перевірок. */
export const bookingStatusChangeSchema = z.object({
  status: z.enum(['confirmed', 'rejected', 'cancelled']),
  /** Працівник пояснює ручне рішення: причину побачить клієнт, а журнал збереже. */
  reason: optionalText('Причина', 300).default(''),
});

export type BookingStatus = (typeof BOOKING_STATUSES)[number];
export type BookingRequest = z.infer<typeof bookingRequestSchema>;
export type Price = z.infer<typeof priceSchema>;
export type Quote = z.infer<typeof quoteSchema>;
export type KitItem = z.infer<typeof kitItemSchema>;
export type Replacement = z.infer<typeof replacementSchema>;
export type Settlement = z.infer<typeof settlementSchema>;
export type BookedItem = z.infer<typeof bookedItemSchema>;
export type Booking = z.infer<typeof bookingSchema>;
export type BookingStatusChange = z.infer<typeof bookingStatusChangeSchema>;
