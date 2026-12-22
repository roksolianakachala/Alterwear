import { z } from 'zod';
import { clientRequestSchema } from './client-requests.js';
import { ownReviewSchema } from './reviews.js';
import { rentalDays, MAX_RENTAL_DAYS, SIZES } from './catalog.js';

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

export const HOLD_MINUTES = 15;
/** Бронювати можна не далі ніж на пів року вперед. */
export const BOOKING_HORIZON_DAYS = 180;

/** Дата РРРР-ММ-ДД за київським часом, де б не працював сервер чи браузер. */
export const kyivDate = (moment = new Date()) => moment.toLocaleDateString('sv-SE', { timeZone: 'Europe/Kyiv' });

export const addDays = (date: string, days: number) =>
  new Date(Date.parse(date) + days * 86_400_000).toISOString().slice(0, 10);

const isoDate = z.iso.date('Дата має бути у форматі РРРР-ММ-ДД');

/** Правила строку оренди, спільні для бронювання й підбору. */
export function rentalPeriodIssues(from: string, to: string, today: string): { path: 'from' | 'to'; message: string }[] {
  const days = rentalDays(from, to);
  const issues: { path: 'from' | 'to'; message: string }[] = [];
  if (from < today) issues.push({ path: 'from', message: 'Ця дата вже минула' });
  if (from > addDays(today, BOOKING_HORIZON_DAYS)) {
    issues.push({ path: 'from', message: 'Бронювати можна не далі ніж на пів року вперед' });
  }
  if (days < 1) issues.push({ path: 'to', message: 'Повернення не може бути раніше за видачу' });
  if (days > MAX_RENTAL_DAYS) issues.push({ path: 'to', message: `Оренда триває не довше ${MAX_RENTAL_DAYS} днів` });
  return issues;
}

/**
 * Є два способи забронювати: вказати розмір, і сервер сам вибере вільні речі,
 * або передати items, тобто конкретні речі, які запропонував підбір.
 */
export const bookingRequestSchema = z
  .object({
    costumeId: z.number().int().positive(),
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
    if (!request.size && !request.items) ctx.addIssue({ code: 'custom', path: ['size'], message: 'Виберіть розмір' });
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

export const availabilityQuerySchema = z
  .object({ size: z.enum(SIZES), from: isoDate, to: isoDate })
  .refine(({ from, to }) => rentalDays(from, to) >= 1 && rentalDays(from, to) <= 62, {
    path: ['to'],
    message: 'Календар показує від 1 до 62 днів',
  });

export const availabilitySchema = z.object({ busyDates: z.array(z.string()) });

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
  oldItem: kitItemSchema,
  newItem: kitItemSchema,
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
  costume: z.object({ id: z.number().int(), title: z.string(), imageUrl: z.string().nullable() }),
  /** null: речі підібрано за мірками, і розміри в них різні. */
  size: z.enum(SIZES).nullable(),
  startDate: z.string(),
  endDate: z.string(),
  totalPrice: z.number().int(),
  deposit: z.number().int(),
  /** Рахує сервер, тому неправильний годинник на комп'ютері клієнта не заважає. */
  holdSecondsLeft: z.number().int().nullable(),
  items: z.array(kitItemSchema),
  replacements: z.array(replacementSchema),
  settlement: settlementSchema.nullable(),
  review: ownReviewSchema.nullable(),
  requests: z.array(clientRequestSchema),
});

/** Видача й повернення мають окремі запити, бо потребують додаткових перевірок. */
export const bookingStatusChangeSchema = z.object({ status: z.enum(['confirmed', 'rejected', 'cancelled']) });

export type BookingStatus = (typeof BOOKING_STATUSES)[number];
export type BookingRequest = z.infer<typeof bookingRequestSchema>;
export type Price = z.infer<typeof priceSchema>;
export type Quote = z.infer<typeof quoteSchema>;
export type AvailabilityQuery = z.infer<typeof availabilityQuerySchema>;
export type Availability = z.infer<typeof availabilitySchema>;
export type KitItem = z.infer<typeof kitItemSchema>;
export type Replacement = z.infer<typeof replacementSchema>;
export type Settlement = z.infer<typeof settlementSchema>;
export type Booking = z.infer<typeof bookingSchema>;
export type BookingStatusChange = z.infer<typeof bookingStatusChangeSchema>;
