import { z } from 'zod';
import { checkSchema } from './automation.js';
import { SLOT_NAMES } from './mix.js';
import { AUDIENCES, LONGEST_RENTAL_DAYS, ONE_SIZE, SIZES } from './catalog.js';
import { ROLES } from './customers.js';
import { money, requiredText, searchText, whole } from './input.js';

const id = z.number().int().positive();
const name = (label: string, max = 80) => requiredText(label, 2, max);

// Костюми

/** Або картинка із сайту, або завантажена адміністратором. */
const imageUrl = z.string().regex(/^\/(costumes\/(?:child\/)?[\w-]+\.\w+|api\/v1\/files\/[0-9a-f-]{36})$/, 'Невідома картинка');

export const MAX_COSTUME_PHOTOS = 10;
export const costumeInputSchema = z.object({
  title: name('Назва'),
  audience: z.enum(AUDIENCES).default('adult'),
  description: name('Опис', 2000),
  rentalTerms: name('Умови прокату', 2000),
  dailyPrice: money('Ціна', 1, 100_000),
  deposit: money('Застава', 0, 1_000_000),
  isPublished: z.boolean(),
  themeIds: z.array(id).max(20, 'Не більше 20 тематик'),
  components: z
    .array(z.object({ componentTypeId: id, isRequired: z.boolean() }))
    .max(20, 'Не більше 20 речей')
    .refine((list) => list.some((item) => item.isRequired), 'Додайте хоча б одну обов’язкову річ')
    .refine((list) => new Set(list.map((item) => item.componentTypeId)).size === list.length, 'Річ додано двічі'),
  images: z.array(imageUrl).max(MAX_COSTUME_PHOTOS, `Не більше ${MAX_COSTUME_PHOTOS} фото`),
  /** Завантажена 3D-модель у форматі GLB. */
  modelUrl: z
    .string()
    .regex(/^\/api\/v1\/files\/[0-9a-f-]{36}$/, 'Невідома модель')
    .nullable()
    .default(null),
});
export const adminCostumeSchema = costumeInputSchema.extend({ id });
export const adminCostumeRowSchema = z.object({
  id,
  title: z.string(),
  audience: z.enum(AUDIENCES),
  imageUrl: z.string().nullable(),
  dailyPrice: z.number().int(),
  deposit: z.number().int(),
  isPublished: z.boolean(),
  /** Розміри, у яких є повний комплект справних речей. */
  sizes: z.array(z.string()),
});

/** Після стискання в браузері фото важить значно менше. */
export const MAX_IMAGE_BYTES = 2 * 1024 * 1024;
export const MAX_MODEL_BYTES = 10 * 1024 * 1024;

// Довідники

export const themeInputSchema = z.object({ name: name('Назва', 40), description: name('Опис', 200) });
/** slot: місце речі в конструкторі. Без нього речі цього виду там не показуємо. */
export const componentInputSchema = z.object({ name: name('Назва', 60), slot: z.enum(SLOT_NAMES).nullable().default(null) });
const color = name('Колір', 30).transform((text) => text.toLowerCase());
export const ruleInputSchema = z
  .object({ firstTypeId: id, firstColor: color, secondTypeId: id, secondColor: color, reason: name('Пояснення', 200) })
  .refine((rule) => rule.firstTypeId !== rule.secondTypeId, { path: ['secondTypeId'], message: 'Виберіть дві різні речі' });
export const discountSchema = z.object({
  fromDays: whole(2, LONGEST_RENTAL_DAYS),
  percent: whole(1, 90),
});
export const discountsSchema = z
  .array(discountSchema)
  .max(10, 'Не більше 10 знижок')
  .refine(
    (list) => new Set(list.map((item) => item.fromDays)).size === list.length,
    'Для однієї тривалості може бути лише одна знижка',
  );

export const referencesSchema = z.object({
  themes: z.array(z.object({ id, name: z.string(), description: z.string(), costumeCount: z.number().int() })),
  components: z.array(
    z.object({ id, name: z.string(), slot: z.enum(SLOT_NAMES).nullable(), itemCount: z.number().int(), costumeCount: z.number().int(), colors: z.array(z.string()) }),
  ),
  rules: z.array(
    z.object({ id, firstTypeId: id, firstColor: z.string(), secondTypeId: id, secondColor: z.string(), reason: z.string() }),
  ),
  discounts: z.array(discountSchema),
});

// Речі

export const itemInputSchema = z.object({
  name: name('Назва'),
  color,
  size: z.enum([...SIZES, ONE_SIZE], 'Виберіть розмір'),
  dailyPrice: money('Ціна', 0, 100_000),
  /** Застава за цю річ, коли її беруть у власний образ. */
  deposit: money('Застава', 0, 100_000),
});
/** Код на бирці речі. */
export const ITEM_CODE = /^[A-ZА-ЯІЇЄҐ0-9-]{2,20}$/;
export const newItemSchema = itemInputSchema.extend({
  componentTypeId: z.number({ error: 'Виберіть вид речі' }).int().positive(),
  code: z.string().trim().toUpperCase().regex(ITEM_CODE, 'Код: літери, цифри й дефіс, від 2 до 20 символів'),
});

// Користувачі й журнал

export const usersQuerySchema = z.object({
  q: searchText.optional(),
  page: z.coerce.number().int().min(1).max(1000).default(1),
});
export const adminUserSchema = z.object({
  id: z.uuid(),
  email: z.string(),
  fullName: z.string().nullable(),
  phone: z.string().nullable(),
  role: z.enum(ROLES),
  bookings: z.number().int(),
  createdAt: z.string(),
});
const page = { total: z.number().int(), page: z.number().int(), pageSize: z.number().int() };
export const usersPageSchema = z.object({ items: z.array(adminUserSchema), ...page });
export const roleChangeSchema = z.object({ role: z.enum(ROLES) });

/** auto: рішення системи, manual: дії працівників. */
export const logQuerySchema = z.object({
  by: z.enum(['all', 'auto', 'manual']).default('all'),
  page: z.coerce.number().int().min(1).max(1000).default(1),
});
export const logEntrySchema = z.object({
  at: z.string(),
  /** null: рішення ухвалила система. */
  actor: z.string().nullable(),
  text: z.string(),
  link: z.string().nullable(),
  /** Перевірки, на яких ґрунтується рішення. */
  details: z.array(checkSchema),
});
export const logPageSchema = z.object({ items: z.array(logEntrySchema), ...page });

/** Стан фонових задач: події, які ще не стали сповіщеннями, і листи. */
export const systemStatusSchema = z.object({
  emailsEnabled: z.boolean(),
  waiting: z.number().int(),
  failedEvents: z.number().int(),
  failedEmails: z.number().int(),
  lastError: z.string().nullable(),
});

export type SystemStatus = z.infer<typeof systemStatusSchema>;
export type CostumeInput = z.infer<typeof costumeInputSchema>;
export type AdminCostume = z.infer<typeof adminCostumeSchema>;
export type AdminCostumeRow = z.infer<typeof adminCostumeRowSchema>;
export type ThemeInput = z.infer<typeof themeInputSchema>;
export type ComponentInput = z.infer<typeof componentInputSchema>;
export type RuleInput = z.infer<typeof ruleInputSchema>;
export type Discount = z.infer<typeof discountSchema>;

/** Діє знижка за найдовший строк, якого досягла оренда. */
export function discountPercentFor(days: number, discounts: Discount[]): number {
  const reached = discounts.filter(({ fromDays }) => days >= fromDays);
  return reached.sort((a, b) => b.fromDays - a.fromDays)[0]?.percent ?? 0;
}
export type References = z.infer<typeof referencesSchema>;
export type ItemInput = z.infer<typeof itemInputSchema>;
export type NewItem = z.infer<typeof newItemSchema>;
export type UsersQuery = z.infer<typeof usersQuerySchema>;
export type AdminUser = z.infer<typeof adminUserSchema>;
export type UsersPage = z.infer<typeof usersPageSchema>;
export type LogQuery = z.infer<typeof logQuerySchema>;
export type LogPage = z.infer<typeof logPageSchema>;
