import { z } from 'zod';
import { kyivDate, priceSchema, rentalPeriodIssues } from './bookings.js';
import { costumeCardSchema, rentalDays, SIZES } from './catalog.js';

const isoDate = z.iso.date('Дата має бути у форматі РРРР-ММ-ДД');

/**
 * free: є все, що вибрано. alternative: доступний з іншою комплектацією.
 * busy: повного комплекту немає. closed: дату вибрати не можна.
 */
export const DAY_STATUSES = ['free', 'alternative', 'busy', 'closed'] as const;

/** Деталь комплекту. Без кольору підходить будь-який. */
export const partChoiceSchema = z.object({
  componentId: z.number().int().positive(),
  color: z.string().min(1).max(50).optional(),
});

/** Список деталей в адресі: 3:червоний,7 */
const choicesText = z
  .string()
  .max(1000)
  .default('')
  .transform((text) =>
    text
      .split(',')
      .filter(Boolean)
      .map((part) => {
        const [componentId, color] = part.split(':');
        return color ? { componentId: Number(componentId), color } : { componentId: Number(componentId) };
      }),
  )
  .pipe(z.array(partChoiceSchema).max(20));

export const availabilityQuerySchema = z
  .object({
    size: z.enum(SIZES),
    from: isoDate,
    to: isoDate,
    choices: choicesText,
    /** День видачі вже вибрано: далі кожен день означає повернення, і перевіряється весь строк. */
    start: isoDate.optional(),
  })
  .refine(({ from, to }) => rentalDays(from, to) >= 1 && rentalDays(from, to) <= 62, {
    path: ['to'],
    message: 'Календар показує від 1 до 62 днів',
  });

export const availabilitySchema = z.object({
  days: z.array(z.object({ date: z.string(), status: z.enum(DAY_STATUSES) })),
  /** Вибрані деталі комплекту: у які дні вони зайняті або є лише в іншому кольорі. */
  parts: z.array(
    z.object({
      componentId: z.number().int(),
      name: z.string(),
      isRequired: z.boolean(),
      busyDates: z.array(z.string()),
      alternativeDates: z.array(z.string()),
    }),
  ),
});

export const periodCheckRequestSchema = z
  .object({
    costumeId: z.number().int().positive(),
    size: z.enum(SIZES, 'Виберіть розмір'),
    from: isoDate,
    to: isoDate,
    choices: z.array(partChoiceSchema).max(20).default([]),
  })
  .superRefine(({ from, to }, ctx) => {
    for (const { path, message } of rentalPeriodIssues(from, to, kyivDate())) {
      ctx.addIssue({ code: 'custom', path: [path], message });
    }
  });

/** Докладна відповідь про вибраний період: стан кожної деталі та варіанти, якщо щось зайнято. */
export const periodCheckSchema = z.object({
  status: z.enum(['free', 'alternative', 'busy']),
  parts: z.array(
    z.object({
      componentId: z.number().int(),
      name: z.string(),
      status: z.enum(['free', 'alternative', 'busy']),
      note: z.string(),
    }),
  ),
  /** Чому вибраний комплект узяти не можна. */
  reasons: z.array(z.string()),
  /** Найближчі дні видачі для оренди такої ж тривалості. */
  nearest: z.array(isoDate),
  /** Комплекти цього ж костюма, які вільні на вибраний період. */
  variants: z.array(
    z.object({
      size: z.enum(SIZES),
      choices: z.array(z.object({ componentId: z.number().int(), color: z.string() })),
      changes: z.array(z.string()),
      price: priceSchema,
    }),
  ),
  /** Інші костюми, вільні на вибраний період. */
  costumes: z.array(costumeCardSchema),
});

export type DayStatus = (typeof DAY_STATUSES)[number];
export type PartChoice = z.infer<typeof partChoiceSchema>;
export type AvailabilityQuery = z.infer<typeof availabilityQuerySchema>;
export type Availability = z.infer<typeof availabilitySchema>;
export type PeriodCheckRequest = z.infer<typeof periodCheckRequestSchema>;
export type PeriodCheck = z.infer<typeof periodCheckSchema>;
