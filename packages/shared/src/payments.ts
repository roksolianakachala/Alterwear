import { z } from 'zod';

export const PAYMENT_METHODS = ['cash', 'card'] as const;
export const PAYMENT_KINDS = ['rent', 'deposit'] as const;

/** Видаємо лише ті речі, коди яких менеджер відсканував або ввів. */
export const issueRequestSchema = z.object({
  codes: z.array(z.string().trim().toUpperCase().max(20, 'Код: не довше 20 символів')).min(1, 'Перевірте речі за кодами').max(20),
  /** Як клієнт платить решту оренди й заставу. */
  method: z.enum(PAYMENT_METHODS).default('cash'),
});
export const settleRentSchema = z.object({ method: z.enum(PAYMENT_METHODS) });

export const paymentSchema = z.object({
  id: z.number().int(),
  at: z.string(),
  kind: z.enum(PAYMENT_KINDS),
  method: z.enum(PAYMENT_METHODS),
  /** Копійки. Від'ємна сума: гроші віддали клієнту. */
  amount: z.number().int(),
  /** Порожньо, якщо запис створила система. */
  by: z.string().nullable(),
});

export const monthSchema = z.object({ month: z.string().regex(/^20\d\d-(0[1-9]|1[0-2])$/, 'Місяць у форматі 2027-03') });

export const cashSchema = z.object({
  /** Оренда за місяць, повернення вже відняті. */
  rent: z.object({ cash: z.number().int(), card: z.number().int() }),
  /** Утримано із застав за місяць: пошкодження й запізнення. */
  withheld: z.number().int(),
  /** Скільки чужих застав зараз у касі. */
  depositsHeld: z.number().int(),
  /** Броні, де оренду не доплатили або треба повернути. */
  unsettled: z.array(z.object({ bookingId: z.number().int(), customer: z.string(), rentDue: z.number().int() })),
  payments: z.array(paymentSchema.extend({ bookingId: z.number().int(), customer: z.string() })),
});

export const calendarSchema = z.array(
  z.object({
    /** Порожньо для власних образів: вони в календарі одним рядком. */
    costumeId: z.number().int().nullable(),
    title: z.string(),
    bookings: z.array(
      z.object({
        id: z.number().int(),
        startDate: z.iso.date(),
        endDate: z.iso.date(),
        status: z.enum(['pending', 'confirmed', 'issued', 'returned']),
        size: z.string().nullable(),
      }),
    ),
  }),
);

export type PaymentMethod = (typeof PAYMENT_METHODS)[number];
export type Payment = z.infer<typeof paymentSchema>;
export type IssueRequest = z.infer<typeof issueRequestSchema>;
export type Cash = z.infer<typeof cashSchema>;
export type Calendar = z.infer<typeof calendarSchema>;
