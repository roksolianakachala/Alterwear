import { z } from 'zod';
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

export const bookingRequestSchema = z
  .object({
    costumeId: z.number().int().positive(),
    size: z.enum(SIZES, 'Виберіть розмір'),
    from: isoDate,
    to: isoDate,
    /** Необов'язкові деталі комплекту, які клієнт додає за бажанням. */
    extras: z.array(z.number().int().positive()).max(10).default([]),
  })
  .superRefine(({ from, to }, ctx) => {
    const issue = (path: string, message: string) => ctx.addIssue({ code: 'custom', path: [path], message });
    const today = kyivDate();
    const days = rentalDays(from, to);
    if (from < today) issue('from', 'Ця дата вже минула');
    if (from > addDays(today, BOOKING_HORIZON_DAYS)) issue('from', 'Бронювати можна не далі ніж на пів року вперед');
    if (days < 1) issue('to', 'Повернення не може бути раніше за видачу');
    if (days > MAX_RENTAL_DAYS) issue('to', `Оренда триває не довше ${MAX_RENTAL_DAYS} днів`);
  });

export const priceSchema = z.object({
  days: z.number().int(),
  costume: z.number().int(),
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

export const bookingSchema = z.object({
  id: z.number().int(),
  status: z.enum(BOOKING_STATUSES),
  costume: z.object({ id: z.number().int(), title: z.string(), imageUrl: z.string().nullable() }),
  size: z.enum(SIZES),
  startDate: z.string(),
  endDate: z.string(),
  totalPrice: z.number().int(),
  deposit: z.number().int(),
  /** Рахує сервер, тому неправильний годинник на комп'ютері клієнта не заважає. */
  holdSecondsLeft: z.number().int().nullable(),
  items: z.array(z.object({ code: z.string(), name: z.string(), color: z.string(), size: z.string() })),
});

/** Видачу й повернення додасть модуль прокату. */
export const bookingStatusChangeSchema = z.object({ status: z.enum(['confirmed', 'rejected', 'cancelled']) });

export type BookingStatus = (typeof BOOKING_STATUSES)[number];
export type BookingRequest = z.infer<typeof bookingRequestSchema>;
export type Price = z.infer<typeof priceSchema>;
export type Quote = z.infer<typeof quoteSchema>;
export type AvailabilityQuery = z.infer<typeof availabilityQuerySchema>;
export type Availability = z.infer<typeof availabilitySchema>;
export type Booking = z.infer<typeof bookingSchema>;
export type BookingStatusChange = z.infer<typeof bookingStatusChangeSchema>;
