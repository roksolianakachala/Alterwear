import { z } from 'zod';
import { bookingSchema, kitItemSchema, kyivDate, priceSchema, rentalPeriodIssues } from './bookings.js';
import { AUDIENCES, rentalDays, SIZES } from './catalog.js';
import { lookChoiceSchema, lookChoicesSchema, lookPartSchema } from './looks.js';

/** Скільки людей може бути в сімейному замовленні. */
export const MIN_FAMILY = 2;
export const MAX_FAMILY = 8;

/** Сімейна тема: костюми для дорослих і дітей, які пасують одне до одного. */
export const familySetSchema = z.object({
  id: z.number().int(),
  slug: z.string(),
  title: z.string(),
  description: z.string(),
  /** Перші два дорослі костюми: мама й тато. Перші дитячі: для першої й другої дитини. */
  costumes: z.array(
    z.object({
      id: z.number().int(),
      title: z.string(),
      audience: z.enum(AUDIENCES),
      imageUrl: z.string().nullable(),
      dailyPrice: z.number().int(),
      deposit: z.number().int(),
      sizes: z.array(z.enum(SIZES)),
    }),
  ),
});

const costumeId = z.number().int().positive();
const isoDate = z.iso.date('Виберіть дату');
const familySize = <T extends z.ZodType>(member: T) =>
  z.array(member).min(MIN_FAMILY, 'У сімейному замовленні щонайменше двоє').max(MAX_FAMILY, `Не більше ${MAX_FAMILY} людей`);

export const familyMemberSchema = z.object({
  costumeId,
  size: z.enum(SIZES, 'Виберіть розмір'),
  /** Вибрані кольори. Решту сервер добирає сам. */
  choices: lookChoicesSchema.default([]),
});
/** Поки родину ще складають, календар показуємо й для однієї людини. */
const members = z.array(familyMemberSchema).min(1).max(MAX_FAMILY, `Не більше ${MAX_FAMILY} людей`);

export const familyCalendarRequestSchema = z
  .object({ members, from: isoDate, to: isoDate, start: isoDate.optional() })
  .refine(({ from, to }) => rentalDays(from, to) >= 1 && rentalDays(from, to) <= 62, {
    path: ['to'],
    message: 'Календар показує не більше 62 днів',
  });

const checkPeriod = ({ from, to }: { from?: string; to?: string }, ctx: z.RefinementCtx) => {
  if (Boolean(from) !== Boolean(to)) ctx.addIssue({ code: 'custom', path: ['to'], message: 'Вкажіть обидві дати' });
  if (!from || !to) return;
  for (const { path, message } of rentalPeriodIssues(from, to, kyivDate())) {
    ctx.addIssue({ code: 'custom', path: [path], message });
  }
};
export const familyCheckRequestSchema = z
  .object({ members, from: isoDate.optional(), to: isoDate.optional() })
  .superRefine(checkPeriod);

const status = z.enum(['free', 'alternative', 'busy']);
export const familyCheckSchema = z.object({
  status,
  /** У тому ж порядку, що й люди в запиті. */
  members: z.array(
    z.object({
      costumeId,
      title: z.string(),
      status,
      note: z.string(),
      parts: z.array(lookPartSchema),
      /** Найближчий комплект, який можна взяти. null: у цьому розмірі нічого немає. */
      choices: z.array(lookChoiceSchema).nullable(),
      items: z.array(kitItemSchema),
      price: priceSchema,
    }),
  ),
  total: z.number().int(),
  deposit: z.number().int(),
  /** Найближчі дні видачі, коли вільні костюми для всіх. */
  nearest: z.array(z.string()),
});

/** Бронюємо саме ті речі, які клієнт бачив у підсумку. */
export const familyBookingRequestSchema = z
  .object({
    setId: z.number().int().positive(),
    from: isoDate,
    to: isoDate,
    members: familySize(z.object({ costumeId, items: z.array(z.number().int().positive()).min(1).max(20) })),
  })
  .superRefine(checkPeriod)
  .refine(({ members }) => {
    const items = members.flatMap((member) => member.items);
    return new Set(items).size === items.length;
  }, 'Одну річ не можна видати двом людям');

/** Сімейне замовлення: по одній броні на кожну людину. */
export const familyBookingSchema = z.object({
  id: z.number().int(),
  title: z.string(),
  bookings: z.array(bookingSchema),
});

export type FamilySet = z.infer<typeof familySetSchema>;
export type FamilyMember = z.infer<typeof familyMemberSchema>;
export type FamilyCalendarRequest = z.infer<typeof familyCalendarRequestSchema>;
export type FamilyCheckRequest = z.infer<typeof familyCheckRequestSchema>;
export type FamilyCheck = z.infer<typeof familyCheckSchema>;
export type FamilyBookingRequest = z.infer<typeof familyBookingRequestSchema>;
export type FamilyBooking = z.infer<typeof familyBookingSchema>;
