import { z } from 'zod';
import { decisionSchema } from './automation.js';
import { rawMeasurements } from './customers.js';
import { money, optionalText, reasonText, searchText } from './input.js';
import { PAYMENT_METHODS, paymentSchema } from './payments.js';
import { BOOKING_STATUSES, bookingSchema, kitItemSchema } from './bookings.js';

/** Вкладки кабінету: які статуси показує кожна. */
export const BOOKING_TABS = {
  pending: ['pending'],
  confirmed: ['confirmed'],
  issued: ['issued'],
  closed: ['returned', 'cancelled', 'rejected', 'expired'],
} as const;
export type BookingTab = keyof typeof BOOKING_TABS;

export const managerBookingsQuerySchema = z.object({
  tab: z.enum(Object.keys(BOOKING_TABS) as [BookingTab, ...BookingTab[]]).default('confirmed'),
  /** Номер броні, ім'я або пошта клієнта. */
  q: searchText.optional(),
  page: z.coerce.number().int().min(1).max(1000).default(1),
});

/** Чому річ не можна видати. */
export const ITEM_PROBLEMS = ['cleaning', 'repair', 'retired', 'overdue', 'sewing'] as const;

export const managerBookingSchema = bookingSchema.extend({
  customer: z.object({ fullName: z.string().nullable(), email: z.string(), phone: z.string().nullable() }),
  /** Скільки днів клієнт тримає костюм понад строк. */
  daysOverdue: z.number().int(),
  problems: z.array(z.object({ itemId: z.number().int(), problem: z.enum(ITEM_PROBLEMS) })),
});

export const managerBookingDetailsSchema = managerBookingSchema.extend({
  payments: z.array(paymentSchema),
  /** Плата за запізнення за правилами прокату. Працівник може її змінити. */
  lateFee: z.number().int(),
  measurements: rawMeasurements.nullable(),
  history: z.array(z.object({ status: z.enum(BOOKING_STATUSES), changedAt: z.string(), changedBy: z.string().nullable(), reason: z.string().nullable() })),
  /** Рішення системи та працівників щодо цієї броні. */
  decisions: z.array(decisionSchema),
});

export const managerBookingsPageSchema = z.object({
  items: z.array(managerBookingSchema),
  total: z.number().int(),
  page: z.number().int(),
  pageSize: z.number().int(),
  /** Кількість броней у кожній вкладці без урахування пошуку. */
  counts: z.record(z.string(), z.number().int()),
});

/** Менеджер радить клієнтові інший костюм на ті самі дати. */
export const alternativeOfferSchema = z.object({ costumeId: z.number().int().positive() });
export type AlternativeOffer = z.infer<typeof alternativeOfferSchema>;

export const RETURN_STATES = ['ok', 'damaged', 'lost'] as const;

export const returnRequestSchema = z.object({
  items: z
    .array(
      z
        .object({
          itemId: z.number().int().positive(),
          state: z.enum(RETURN_STATES),
          note: optionalText('Примітка', 300).default(''),
          /** Скільки утримати із застави за цю річ, у копійках. */
          charge: money('Сума', 0, 1_000_000).default(0),
        })
        .superRefine(({ state, note, charge }, ctx) => {
          if (state === 'damaged' && !/\p{L}{2}/u.test(note)) ctx.addIssue({ code: 'custom', path: ['note'], message: 'Опишіть пошкодження словами' });
          if (state === 'ok' && charge > 0) {
            ctx.addIssue({ code: 'custom', path: ['charge'], message: 'За справну річ нічого не утримують' });
          }
        }),
    )
    .min(1)
    .max(20),
  lateFee: money('Сума', 0, 1_000_000).default(0),
  /** Доплата за оренду, яку бачив працівник. Якщо вона вже інша, сервер попросить перевірити ще раз. */
  rentDue: z.number().int().optional(),
  /** Як розрахувалися. */
  method: z.enum(PAYMENT_METHODS).default('cash'),
});

export const replacementRequestSchema = z.object({
  oldItemId: z.number().int().positive(),
  newItemId: z.number({ error: 'Виберіть річ на заміну' }).int().positive(),
  reason: reasonText('Поясніть клієнту причину словами'),
});
/** Клієнт погоджує або відхиляє, менеджер може відкликати. */
export const replacementDecisionSchema = z.object({ status: z.enum(['accepted', 'declined', 'cancelled']) });

export const replacementOptionSchema = kitItemSchema.extend({
  isSameSize: z.boolean(),
  /** Наскільки зміниться ціна броні. */
  priceDiff: z.number().int(),
  /** Чому річ не пасує до решти комплекту. */
  conflict: z.string().nullable(),
});

export const ITEM_STATES = ['free', 'rented', 'overdue', 'cleaning', 'repair', 'retired', 'sewing'] as const;
/** Стани, які задає працівник. Річ, яку ще шиють (sewing), змінює лише замовлення на пошиття. */
export const ITEM_CONDITIONS = ['available', 'cleaning', 'repair', 'retired'] as const;

export const inventoryQuerySchema = z.object({
  q: searchText.optional(),
  state: z.enum(ITEM_STATES).optional(),
  page: z.coerce.number().int().min(1).max(1000).default(1),
});

export const inventoryItemSchema = kitItemSchema.extend({
  dailyPrice: z.number().int(),
  deposit: z.number().int(),
  condition: z.enum([...ITEM_CONDITIONS, 'sewing']),
  state: z.enum(ITEM_STATES),
  /** Остання примітка про пошкодження. */
  note: z.string().nullable(),
  /** Майбутні броні з цією річчю. */
  bookingIds: z.array(z.number().int()),
});
export const inventoryPageSchema = z.object({
  items: z.array(inventoryItemSchema),
  total: z.number().int(),
  page: z.number().int(),
  pageSize: z.number().int(),
});
/** Усе для друку етикеток. */
export const itemLabelsSchema = z.array(kitItemSchema);
export const itemConditionChangeSchema = z.object({ condition: z.enum(ITEM_CONDITIONS) });

export const ANALYTICS_PERIODS = [3, 6, 12] as const;
export const analyticsQuerySchema = z.object({
  months: z.coerce
    .number()
    .pipe(z.literal([...ANALYTICS_PERIODS]))
    .default(6),
});

const costumeResultSchema = z.object({
  id: z.number().int(),
  title: z.string(),
  bookings: z.number().int(),
  total: z.number().int(),
});

export const analyticsSchema = z.object({
  today: z.object({
    pending: z.number().int(),
    toIssue: z.number().int(),
    issued: z.number().int(),
    overdue: z.number().int(),
    inRepair: z.number().int(),
  }),
  /** Лише видані й повернені костюми. Місяць визначає дата видачі. */
  revenue: z.array(z.object({ month: z.string(), total: z.number().int(), bookings: z.number().int() })),
  /** Частка днів, коли речі цього виду були в оренді. */
  occupancy: z.array(z.object({ name: z.string(), percent: z.number(), items: z.number().int() })),
  topCostumes: z.array(costumeResultSchema),
  /** За доходом разом з утриманим із застав. */
  profitable: z.array(costumeResultSchema),
  themes: z.array(z.object({ name: z.string(), bookings: z.number().int(), total: z.number().int() })),
  /** Чим закінчилися броні, створені за період. */
  outcomes: z.object({
    all: z.number().int(),
    cancelledByClient: z.number().int(),
    cancelledByManager: z.number().int(),
    rejected: z.number().int(),
    expired: z.number().int(),
  }),
  replacements: z.object({ all: z.number().int(), accepted: z.number().int(), declined: z.number().int() }),
  damages: z.object({
    damaged: z.number().int(),
    lost: z.number().int(),
    charged: z.number().int(),
    /** Види речей, які псують найчастіше. */
    items: z.array(z.object({ name: z.string(), count: z.number().int() })),
  }),
});

export type ManagerBookingsQuery = z.infer<typeof managerBookingsQuerySchema>;
export type ManagerBooking = z.infer<typeof managerBookingSchema>;
export type ManagerBookingDetails = z.infer<typeof managerBookingDetailsSchema>;
export type ManagerBookingsPage = z.infer<typeof managerBookingsPageSchema>;
export type ReturnRequest = z.infer<typeof returnRequestSchema>;
export type ReplacementRequest = z.infer<typeof replacementRequestSchema>;
export type ReplacementDecision = z.infer<typeof replacementDecisionSchema>;
export type ReplacementOption = z.infer<typeof replacementOptionSchema>;
export type ItemState = (typeof ITEM_STATES)[number];
export type ItemProblem = (typeof ITEM_PROBLEMS)[number];
export type InventoryQuery = z.infer<typeof inventoryQuerySchema>;
export type InventoryItem = z.infer<typeof inventoryItemSchema>;
export type InventoryPage = z.infer<typeof inventoryPageSchema>;
export type ItemConditionChange = z.infer<typeof itemConditionChangeSchema>;
export type Analytics = z.infer<typeof analyticsSchema>;
