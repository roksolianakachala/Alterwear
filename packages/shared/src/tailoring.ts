import { z } from 'zod';
import { AUDIENCES, ONE_SIZE, rentalDays, SIZES, type Audience } from './catalog.js';
import { kyivDate, rentalPeriodIssues } from './bookings.js';
import { closestColors, colorHex } from './colors.js';
import { ALWAYS, clientReasonSchema, money, optionalText, requiredText } from './input.js';
import { discountSchema } from './admin.js';
import { measurementIssues, rawMeasurements } from './customers.js';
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
  wig: { label: 'Перука', cost: 90_000, isSized: false },
  footwear: { label: 'Взуття', cost: 90_000, isSized: false },
  mask: { label: 'Маска', cost: 50_000, isSized: false },
  accessory: { label: 'Аксесуар', cost: 40_000, isSized: false },
} as const;

/** Фасони, які вміє показати манекен. Перший у списку звичайний: він стоїть, доки клієнт не вибере інший. */
export const STYLES = {
  dress: { full: 'пишна до підлоги', slim: 'вузька до підлоги', short: 'коротка пишна' },
  jacket: { open: 'розстебнутий камзол', closed: 'застебнутий жупан', short: 'короткий жакет' },
  corset: { laced: 'на шнурівці' },
  shirt: { plain: 'з коміром-стійкою', lace: 'з мереживним жабо' },
  skirt: { full: 'пишна до підлоги', slim: 'вузька до підлоги', short: 'коротка пишна' },
  trousers: { straight: 'прямі', wide: 'шаровари' },
  cloak: { cape: 'на плечах', hooded: 'з каптуром' },
  headwear: { crown: 'корона', diadem: 'діадема', tricorn: 'трикутний капелюх', pointed: 'гостроверхий капелюх' },
  wig: { long: 'довге волосся', bob: 'каре з чубчиком', curls: 'локони', braids: 'дві коси', updo: 'висока зачіска' },
  footwear: { boots: 'високі чоботи', curled: 'чоботи із загнутими носками', shoes: 'черевики' },
  mask: { venetian: 'венеційська' },
  accessory: { belt: 'пояс', necklace: 'намисто', gloves: 'рукавички', sabre: 'шабля', staff: 'посох' },
} as const satisfies Record<keyof typeof GARMENTS, Record<string, string>>;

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
  'рожевий',
  'мідний',
  'золотий',
  'коричневий',
  'зелений',
  'смарагдовий',
  'блакитний',
  'синій',
  'фіолетовий',
  'чорний',
  'сірий',
  'срібний',
  'кремовий',
  'білий',
] as const;

export type Garment = keyof typeof GARMENTS;
export type Fabric = keyof typeof FABRICS;
const keysOf = <T extends object>(object: T) => Object.keys(object) as [keyof T & string, ...(keyof T & string)[]];
export const GARMENT_NAMES = keysOf(GARMENTS);
export const FABRIC_NAMES = keysOf(FABRICS);
/** Дітям корсетів не шиємо. */
export const garmentsFor = (audience: Audience): Garment[] =>
  GARMENT_NAMES.filter((garment) => audience === 'adult' || garment !== 'corset');
/** Дитячий костюм менший, тому дешевший. */
const CHILD_COST = 0.6;
export const MAX_TAILORING_PHOTOS = 3;
export const MAX_TAILORING_PARTS = 12;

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

export const tailoringPartSchema = z
  .object({
    garment: z.enum(GARMENT_NAMES, 'Виберіть річ'),
    /** Немає в заявках, які надіслали до появи манекена. */
    style: z.string().max(20).optional(),
    fabric: z.enum(FABRIC_NAMES, 'Виберіть тканину'),
    /** Назва кольору. Для власного відтінку це найближча назва: за нею костюм знаходять у каталозі. */
    color: z.enum(TAILORING_COLORS, 'Виберіть колір'),
    /** Точний відтінок, якщо його вибрали на палітрі. */
    shade: z
      .string()
      .regex(/^#[0-9a-f]{6}$/, 'Код кольору: # і шість цифр або літер від a до f')
      .optional(),
  })
  .refine(({ garment, style }) => style === undefined || style in STYLES[garment], {
    path: ['style'],
    message: 'Виберіть фасон',
  });

/** Найближча назва до відтінку з палітри. */
export const colorNameOf = (shade: string) => closestColors(shade, [...TAILORING_COLORS]).names[0] as TailoringPart['color'];
/** Яким кольором малювати річ. */
export const shadeOf = ({ color, shade }: Pick<TailoringPart, 'color' | 'shade'>) => shade ?? colorHex(color);

/** Перуку шиють не з тканини, тому її не вибирають і в ціні не враховують. */
export const hasFabric = (garment: Garment) => garment !== 'wig';
export const stylesOf = (garment: Garment): [name: string, label: string][] => Object.entries(STYLES[garment]);
export const styleOf = ({ garment, style }: Pick<TailoringPart, 'garment' | 'style'>) => style ?? stylesOf(garment)[0]![0];
const photoUrl = z.string().regex(/^\/api\/v1\/files\/[0-9a-f-]{36}$/, 'Невідоме фото');
const isoDate = z.iso.date('Виберіть дату');

export const tailoringRequestSchema = z
  .object({
    audience: z.enum(AUDIENCES).default('adult'),
    title: requiredText('Назва', 3, 60),
    /** З'явиться в каталозі, коли костюм здаватимуть іншим. */
    description: requiredText('Опис', 1, 1000).min(10, 'Опишіть образ хоча б одним реченням'),
    /** Лише для майстра. */
    wishes: optionalText('Побажання', 1000).default(''),
    themeSlug: z.string().max(100).nullable().default(null),
    parts: z
      .array(tailoringPartSchema)
      .min(1, 'Додайте хоча б одну річ')
      .max(MAX_TAILORING_PARTS, `Не більше ${MAX_TAILORING_PARTS} речей`),
    measurements: rawMeasurements,
    photos: z.array(photoUrl).max(MAX_TAILORING_PHOTOS, `Не більше ${MAX_TAILORING_PHOTOS} фото`).default([]),
    from: isoDate,
    to: isoDate,
  })
  .superRefine(({ from, to, audience, parts, measurements }, ctx) => {
    for (const issue of measurementIssues(audience, measurements)) ctx.addIssue({ code: 'custom', ...issue });
    if (Array.isArray(parts) && parts.some(({ garment }) => !garmentsFor(audience).includes(garment)))
      ctx.addIssue({ code: 'custom', path: ['parts'], message: 'Корсетів для дітей не шиємо' });
    if (from === kyivDate()) ctx.addIssue({ code: 'custom', path: ['from'], message: 'Видача має бути щонайменше завтра' });
    for (const { path, message } of rentalPeriodIssues(from, to, kyivDate()))
      ctx.addIssue({ code: 'custom', path: [path], message });
  }, ALWAYS);

/** Майстер підтверджує заявку. Якщо ціна або дата інші, клієнт має погодитися. */
export const tailoringOfferSchema = z.object({
  sewingFee: money('Доплата', 0, 1_000_000),
  /** День видачі. Тривалість оренди лишається такою, як просив клієнт. */
  startDate: isoDate.refine((date) => date > kyivDate(), 'Видача має бути щонайменше завтра'),
  note: optionalText('Пояснення', 300).default(''),
});
export const tailoringReasonSchema = clientReasonSchema;
/** accept: клієнт згоден із пропозицією. cancel: відмовляється від пропозиції або забирає заявку. */
export const tailoringAnswerSchema = z.object({ answer: z.enum(['accept', 'cancel']) });
export const tailoringStartSchema = z.object({ method: z.enum(PAYMENT_METHODS).default('cash') });
export const tailoringStageSchema = z.object({
  status: z.enum(['fitting', 'ready']),
  /** Фото готового костюма для каталогу. */
  photos: z.array(photoUrl).max(10).default([]),
});

/** Найраніший день, до якого майстерня зазвичай устигає, з урахуванням черги. */
export const tailoringTermsSchema = z.object({
  earliestDate: z.string(),
  discounts: z.array(discountSchema),
  /** Чи можна одягнути манекен за фото. */
  canReadPhoto: z.boolean(),
});

/** Речі, які розпізнали на фото. */
export const tailoringLookSchema = z.object({ parts: z.array(tailoringPartSchema) });

/** Лишає з відповіді моделі тільки те, що вміє показати манекен. */
export function toTailoringParts(answer: unknown): TailoringPart[] {
  const found = z.object({ parts: z.array(z.record(z.string(), z.unknown())) }).safeParse(answer);
  const parts: TailoringPart[] = [];
  for (const item of found.data?.parts ?? []) {
    const garment = GARMENT_NAMES.find((name) => name === item.garment);
    if (!garment) continue;
    const parsed = tailoringPartSchema.safeParse({
      garment,
      style: stylesOf(garment).some(([name]) => name === item.style) ? item.style : stylesOf(garment)[0]![0],
      fabric: (hasFabric(garment) && FABRIC_NAMES.find((name) => name === item.fabric)) || 'cotton',
      color: item.color,
    });
    if (!parsed.success) continue;
    // Аксесуарів може бути кілька різних, інших речей по одній.
    const isTaken = parts.some(
      (part) => part.garment === garment && (garment !== 'accessory' || part.style === parsed.data.style),
    );
    if (!isTaken) parts.push(parsed.data);
  }
  const hasDress = parts.some(({ garment }) => garment === 'dress');
  return parts.filter(({ garment }) => !hasDress || (garment !== 'shirt' && garment !== 'skirt')).slice(0, MAX_TAILORING_PARTS);
}

export const tailoringOrderSchema = z.object({
  id: z.number().int(),
  status: z.enum(TAILORING_STATUSES),
  title: z.string(),
  audience: z.enum(AUDIENCES),
  description: z.string(),
  wishes: z.string(),
  theme: z.string().nullable(),
  parts: z.array(tailoringPartSchema),
  /** Порожньо, коли клієнт видалив свої дані. */
  measurements: rawMeasurements.nullable(),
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
export function tailoringPrice(
  parts: Pick<TailoringPart, 'garment' | 'fabric'>[],
  rates: TailoringRates,
  audience: Audience = 'adult',
) {
  const cost =
    (audience === 'child' ? CHILD_COST : 1) *
    parts.reduce(
      (sum, { garment, fabric }) => sum + GARMENTS[garment].cost * (hasFabric(garment) ? FABRICS[fabric].factor : 1),
      0,
    );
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
export type TailoringLook = z.infer<typeof tailoringLookSchema>;
export type TailoringTerms = z.infer<typeof tailoringTermsSchema>;
export type TailoringOrder = z.infer<typeof tailoringOrderSchema>;
