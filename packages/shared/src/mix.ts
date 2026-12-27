import { z } from 'zod';
import { kitItemSchema, priceSchema, rentalPeriodIssues, kyivDate } from './bookings.js';
import { AUDIENCES, ONE_SIZE, rentalDays, SIZES } from './catalog.js';

/** Місце речі на людині. За ним конструктор знає, що можна вдягнути разом. */
export const SLOTS = {
  body: 'Сукня або костюм',
  top: 'Верх',
  bottom: 'Низ',
  vest: 'Жилетка',
  shoulders: 'Плащ або крила',
  head: 'На голову',
  face: 'Обличчя',
  hand: 'У руки',
  belt: 'На пояс',
} as const;
export type Slot = keyof typeof SLOTS;
export const SLOT_NAMES = Object.keys(SLOTS) as [Slot, ...Slot[]];

type Worn = { name: string; slot: Slot };

/** Чому дві речі не вдягнути разом, або null. Кольори тут не обмежують: незвичне поєднання й є сенсом конструктора. */
export function slotClash(first: Worn, second: Worn): string | null {
  if (first.slot === second.slot) {
    return `«${first.name}» і «${second.name}» займають одне місце: ${SLOTS[first.slot].toLowerCase()}`;
  }
  const whole = [first, second].find(({ slot }) => slot === 'body');
  const half = [first, second].find(({ slot }) => slot === 'top' || slot === 'bottom');
  return whole && half ? `«${whole.name}» вдягають цілком, тому «${half.name}» разом не підійде` : null;
}

export const slotClashes = (parts: Worn[]): string[] =>
  parts.flatMap((part, index) => parts.slice(index + 1).flatMap((other) => slotClash(part, other) ?? []));

const isoDate = z.iso.date('Виберіть дату');
export const itemSize = z.enum([...SIZES, ONE_SIZE], 'Виберіть розмір');

/** Річ образу: вид, колір і власний розмір. Конкретний екземпляр сервер добирає сам. */
export const mixPartSchema = z.object({
  componentId: z.number().int().positive(),
  color: z.string().min(1).max(50),
  size: itemSize,
});
export const mixPartsSchema = z
  .array(mixPartSchema)
  .min(1, 'Візьміть хоча б одну річ')
  .max(SLOT_NAMES.length, 'Забагато речей в одному образі')
  .refine((list) => new Set(list.map((part) => part.componentId)).size === list.length, 'Кожну річ можна взяти один раз');

export const wardrobeQuerySchema = z.object({ audience: z.enum(AUDIENCES).default('adult') });

/** Усе, з чого можна скласти образ, разом із ціною й заставою кожної речі. */
export const wardrobeSchema = z.array(
  z.object({
    componentId: z.number().int(),
    slug: z.string(),
    name: z.string(),
    slot: z.enum(SLOT_NAMES),
    /** З яких костюмів ця річ. Спершу той, де вона обов'язкова. */
    costumes: z.array(z.object({ id: z.number().int(), title: z.string(), imageUrl: z.string().nullable(), isRequired: z.boolean() })),
    options: z.array(z.object({ color: z.string(), size: itemSize, dailyPrice: z.number().int(), deposit: z.number().int() })),
  }),
);

export const mixCalendarRequestSchema = z
  .object({ parts: mixPartsSchema, from: isoDate, to: isoDate, start: isoDate.optional() })
  .refine(({ from, to }) => rentalDays(from, to) >= 1 && rentalDays(from, to) <= 62, {
    path: ['to'],
    message: 'Календар показує не більше 62 днів',
  });

export const mixCheckRequestSchema = z
  .object({ parts: mixPartsSchema, from: isoDate.optional(), to: isoDate.optional() })
  .superRefine(({ from, to }, ctx) => {
    if (Boolean(from) !== Boolean(to)) ctx.addIssue({ code: 'custom', path: ['to'], message: 'Вкажіть обидві дати' });
    if (!from || !to) return;
    for (const { path, message } of rentalPeriodIssues(from, to, kyivDate())) {
      ctx.addIssue({ code: 'custom', path: [path], message });
    }
  });

const status = z.enum(['free', 'alternative', 'busy']);
export const mixCheckSchema = z.object({
  status,
  parts: z.array(
    mixPartSchema.extend({
      name: z.string(),
      status,
      note: z.string(),
      /** Ціна саме цієї речі за добу та її застава. */
      dailyPrice: z.number().int(),
      deposit: z.number().int(),
    }),
  ),
  /** Чому ці речі не вдягнути разом. */
  clashes: z.array(z.string()),
  /** Поради щодо кольорів. Бронювати не заважають. */
  tips: z.array(z.string()),
  /** Речі, які буде зарезервовано. null, якщо взяти весь образ не можна. */
  items: z.array(kitItemSchema).nullable(),
  price: priceSchema,
  nearest: z.array(z.string()),
  variants: z.array(z.object({ parts: z.array(mixPartSchema), changes: z.array(z.string()), price: priceSchema })),
});

export type MixPart = z.infer<typeof mixPartSchema>;
export type Wardrobe = z.infer<typeof wardrobeSchema>;
export type WardrobeItem = Wardrobe[number];
export type MixCalendarRequest = z.infer<typeof mixCalendarRequestSchema>;
export type MixCheckRequest = z.infer<typeof mixCheckRequestSchema>;
export type MixCheck = z.infer<typeof mixCheckSchema>;
