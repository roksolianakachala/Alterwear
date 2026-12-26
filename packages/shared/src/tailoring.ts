import { z } from 'zod';
import { ONE_SIZE, rentalDays, SIZES } from './catalog.js';
import { kyivDate, rentalPeriodIssues } from './bookings.js';
import { discountSchema } from './admin.js';
import { measurementsSchema } from './customers.js';
import { PAYMENT_METHODS } from './payments.js';
import type { RentalRules } from './rules.js';

/** Що можна пошити. cost: повна вартість пошиття з бавовни, у копійках. */
export const GARMENTS = {
  dress: { label: 'Сукня', cost: 320_000, isSized: true },
  jacket: { label: 'Камзол або жакет', cost: 280_000, isSized: true },
  corset: { label: 'Корсет', cost: 180_000, isSized: true },
  shirt: { label: 'Сорочка', cost: 120_000, isSized: true },
  skirt: { label: 'Спідниця', cost: 160_000, isSized: true },
  trousers: { label: 'Штани', cost: 150_000, isSized: true },
  cloak: { label: 'Плащ', cost: 220_000, isSized: false },
  headwear: { label: 'Головний убір', cost: 70_000, isSized: false },
  mask: { label: 'Маска', cost: 50_000, isSized: false },
  accessory: { label: 'Аксесуар', cost: 40_000, isSized: false },
} as const;

/** Наскільки тканина дорожча за бавовну. */
export const FABRICS = {
  cotton: { label: 'бавовна', factor: 1 },
  linen: { label: 'льон', factor: 1.1 },
  satin: { label: 'атлас', factor: 1.2 },
  velvet: { label: 'оксамит', factor: 1.4 },
  brocade: { label: 'парча', factor: 1.6 },
} as const;

export const TAILORING_COLORS = [
  'бордовий',
  'червоний',
  'золотий',
  'коричневий',
  'зелений',
  'смарагдовий',
  'синій',
  'фіолетовий',
  'чорний',
  'сірий',
  'срібний',
  'білий',
] as const;

export type Garment = keyof typeof GARMENTS;
export type Fabric = keyof typeof FABRICS;
const keysOf = <T extends object>(object: T) => Object.keys(object) as [keyof T & string, ...(keyof T & string)[]];
export const GARMENT_NAMES = keysOf(GARMENTS);
export const FABRIC_NAMES = keysOf(FABRICS);
export const MAX_TAILORING_PHOTOS = 3;

/**
 * review: заявку розглядає майстер. offered: він змінив ціну або дату й чекає на згоду клієнта.
 * accepted: чекаємо на передоплату. Далі sewing, fitting і ready: костюм готовий, його можна видати.
 */
export const TAILORING_STATUSES = [
  'review',
  'offered',
  'accepted',
  'sewing',
  'fitting',
  'ready',
  'declined',
  'cancelled',
] as const;
export type TailoringStatus = (typeof TAILORING_STATUSES)[number];

export const tailoringPartSchema = z.object({
  garment: z.enum(GARMENT_NAMES, 'Виберіть річ'),
  fabric: z.enum(FABRIC_NAMES, 'Виберіть тканину'),
  color: z.enum(TAILORING_COLORS, 'Виберіть колір'),
});
const photoUrl = z.string().regex(/^\/api\/v1\/files\/[0-9a-f-]{36}$/, 'Невідоме фото');
const isoDate = z.iso.date('Виберіть дату');

export const tailoringRequestSchema = z
  .object({
    title: z.string().trim().min(3, 'Назва: щонайменше 3 символи').max(60, 'Назва: не довше 60 символів'),
    /** З'явиться в каталозі, коли костюм здаватимуть іншим. */
    description: z.string().trim().min(10, 'Опишіть образ хоча б одним реченням').max(1000, 'Опис: не довше 1000 символів'),
    /** Лише для майстра. */
    wishes: z.string().trim().max(1000, 'Побажання: не довше 1000 символів').default(''),
    themeSlug: z.string().max(100).nullable().default(null),
    parts: z.array(tailoringPartSchema).min(1, 'Додайте хоча б одну річ').max(8, 'Не більше 8 речей'),
    measurements: measurementsSchema,
    photos: z.array(photoUrl).max(MAX_TAILORING_PHOTOS, `Не більше ${MAX_TAILORING_PHOTOS} фото`).default([]),
    from: isoDate,
    to: isoDate,
  })
  .superRefine(({ from, to }, ctx) => {
    for (const { path, message } of rentalPeriodIssues(from, to, kyivDate()))
      ctx.addIssue({ code: 'custom', path: [path], message });
  });

/** Майстер підтверджує заявку. Якщо ціна або дата інші, клієнт має погодитися. */
export const tailoringOfferSchema = z.object({
  sewingFee: z.number({ error: 'Вкажіть суму' }).int().min(0, 'Не менше нуля').max(100_000_000),
  /** День видачі. Тривалість оренди лишається такою, як просив клієнт. */
  startDate: isoDate,
  note: z.string().trim().max(300).default(''),
});
export const tailoringReasonSchema = z.object({ reason: z.string().trim().min(3, 'Поясніть клієнтові причину').max(300) });
/** accept: клієнт згоден із пропозицією. cancel: відмовляється від пропозиції або забирає заявку. */
export const tailoringAnswerSchema = z.object({ answer: z.enum(['accept', 'cancel']) });
export const tailoringStartSchema = z.object({ method: z.enum(PAYMENT_METHODS).default('cash') });
export const tailoringStageSchema = z.object({
  status: z.enum(['fitting', 'ready']),
  /** Фото готового костюма для каталогу. */
  photos: z.array(photoUrl).max(10).default([]),
});

/** Найраніший день, до якого майстерня зазвичай устигає, з урахуванням черги. */
export const tailoringTermsSchema = z.object({ earliestDate: z.string(), discounts: z.array(discountSchema) });

export const tailoringOrderSchema = z.object({
  id: z.number().int(),
  status: z.enum(TAILORING_STATUSES),
  title: z.string(),
  description: z.string(),
  wishes: z.string(),
  theme: z.string().nullable(),
  parts: z.array(tailoringPartSchema),
  /** Порожньо, коли клієнт видалив свої дані. */
  measurements: measurementsSchema.nullable(),
  /** Найближчий розмір за таблицею: під ним костюм буде в каталозі. */
  size: z.enum(SIZES),
  photos: z.array(z.string()),
  startDate: z.string(),
  endDate: z.string(),
  sewingFee: z.number().int(),
  rent: z.number().int(),
  deposit: z.number().int(),
  dailyPrice: z.number().int(),
  /** Пояснення майстра. */
  note: z.string().nullable(),
  /** До якого дня чекаємо на передоплату. */
  prepayUntil: z.string().nullable(),
  bookingId: z.number().int().nullable(),
  costumeId: z.number().int().nullable(),
  /** Костюм уже в каталозі. */
  isPublished: z.boolean(),
  customer: z.object({ fullName: z.string().nullable(), email: z.string(), phone: z.string().nullable() }),
  createdAt: z.string(),
});

/** Ціни округлюємо до 10 грн. */
const rounded = (kopecks: number) => Math.round(kopecks / 1000) * 1000;

export type TailoringRates = Pick<RentalRules, 'tailoringSharePercent' | 'tailoringDailyPercent' | 'tailoringDepositPercent'>;

/** Клієнт оплачує частку пошиття, решту прокат повертає собі подальшими орендами. */
export function tailoringPrice(parts: Pick<TailoringPart, 'garment' | 'fabric'>[], rates: TailoringRates) {
  const cost = parts.reduce((sum, { garment, fabric }) => sum + GARMENTS[garment].cost * FABRICS[fabric].factor, 0);
  return {
    sewingFee: rounded((cost * rates.tailoringSharePercent) / 100),
    dailyPrice: Math.max(1000, rounded((cost * rates.tailoringDailyPercent) / 100)),
    deposit: rounded((cost * rates.tailoringDepositPercent) / 100),
  };
}

export const garmentSize = (garment: Garment, size: (typeof SIZES)[number]) => (GARMENTS[garment].isSized ? size : ONE_SIZE);
export const tailoringDays = ({ startDate, endDate }: Pick<TailoringOrder, 'startDate' | 'endDate'>) =>
  rentalDays(startDate, endDate);

export type TailoringPart = z.infer<typeof tailoringPartSchema>;
export type TailoringRequest = z.infer<typeof tailoringRequestSchema>;
export type TailoringOffer = z.infer<typeof tailoringOfferSchema>;
export type TailoringStart = z.infer<typeof tailoringStartSchema>;
export type TailoringStage = z.infer<typeof tailoringStageSchema>;
export type TailoringTerms = z.infer<typeof tailoringTermsSchema>;
export type TailoringOrder = z.infer<typeof tailoringOrderSchema>;
