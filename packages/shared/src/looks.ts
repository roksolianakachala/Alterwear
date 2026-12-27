import { z } from 'zod';
import { kitItemSchema, kyivDate, priceSchema, rentalPeriodIssues } from './bookings.js';
import { AUDIENCES, SIZES } from './catalog.js';
import { itemSize, mixPartsSchema } from './mix.js';

/** Вид речі та її колір. Конкретний екземпляр сервер добирає сам. */
export const lookChoiceSchema = z.object({ componentId: z.number().int().positive(), color: z.string().min(1).max(50) });

export const lookChoicesSchema = z
  .array(lookChoiceSchema)
  .max(20)
  .refine(
    (list) => new Set(list.map((choice) => choice.componentId)).size === list.length,
    'Кожну деталь можна вибрати один раз',
  );

export const lookRequestSchema = z
  .object({
    costumeId: z.number().int().positive(),
    size: z.enum(SIZES, 'Виберіть розмір'),
    /** Без дат показуємо ціну за добу й не перевіряємо зайнятість. */
    from: z.iso.date().optional(),
    to: z.iso.date().optional(),
    choices: lookChoicesSchema.default([]),
  })
  .superRefine(({ from, to }, ctx) => {
    if (Boolean(from) !== Boolean(to)) ctx.addIssue({ code: 'custom', path: ['to'], message: 'Вкажіть обидві дати' });
    if (from && to) {
      for (const { path, message } of rentalPeriodIssues(from, to, kyivDate())) {
        ctx.addIssue({ code: 'custom', path: [path], message });
      }
    }
  });

export const lookPartSchema = z.object({
  componentId: z.number().int(),
  name: z.string(),
  isRequired: z.boolean(),
  options: z.array(
    z.object({
      color: z.string(),
      /** Доплата за добу. Для обов'язкової речі це різниця з найдешевшим варіантом. */
      dailyPrice: z.number().int(),
      isFree: z.boolean(),
      /** Чому цей колір не пасує до решти вибраного. */
      conflict: z.string().nullable(),
    }),
  ),
});

export const lookResultSchema = z.object({
  parts: z.array(lookPartSchema),
  /** Що заважає взяти саме те, що вибрано. Порожньо, якщо все гаразд. */
  problems: z.array(z.string()),
  /** Вибраний образ або найближчий до нього, який справді можна взяти. */
  look: z.object({ choices: z.array(lookChoiceSchema), items: z.array(kitItemSchema), price: priceSchema }).nullable(),
});

const name = z
  .string()
  .overwrite((text) => text.trim())
  .min(1, 'Дайте образу назву')
  .max(60, 'Не довше 60 символів');
export const savedLookRequestSchema = z.union([
  z.object({ costumeId: z.number().int().positive(), name, size: z.enum(SIZES), choices: lookChoicesSchema.min(1) }),
  /** Образ із речей різних костюмів. */
  z.object({ name, parts: mixPartsSchema }),
]);
export const savedLookSchema = z.object({
  id: z.number().int(),
  name: z.string(),
  audience: z.enum(AUDIENCES),
  size: z.enum(SIZES).nullable(),
  /** Розмір має кожна річ образу, складеного з різних костюмів. */
  choices: z.array(lookChoiceSchema.extend({ name: z.string(), size: itemSize.nullable() })),
  /** null: образ складено з речей різних костюмів. */
  costume: z.object({ id: z.number().int(), title: z.string(), imageUrl: z.string().nullable() }).nullable(),
});

export type LookChoice = z.infer<typeof lookChoiceSchema>;
export type LookRequest = z.infer<typeof lookRequestSchema>;
export type LookPart = z.infer<typeof lookPartSchema>;
export type LookResult = z.infer<typeof lookResultSchema>;
export type SavedLookRequest = z.infer<typeof savedLookRequestSchema>;
export type SavedLook = z.infer<typeof savedLookSchema>;
