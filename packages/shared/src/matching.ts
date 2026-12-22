import { z } from 'zod';
import { kitItemSchema, kyivDate, priceSchema, rentalPeriodIssues } from './bookings.js';
import { SIZES } from './catalog.js';
import { measurementsSchema } from './customers.js';

export const matchingRequestSchema = z
  .object({
    from: z.iso.date('Вкажіть дату видачі'),
    to: z.iso.date('Вкажіть дату повернення'),
    /** Мірки точніші. Якщо їх немає, вистачить звичного розміру. */
    measurements: measurementsSchema.optional(),
    size: z.enum(SIZES).optional(),
    theme: z.string().max(50).optional(),
    color: z.string().max(50).optional(),
    /** Ціна за весь строк без застави, у копійках. */
    budget: z.number().int().positive('Бюджет має бути більшим за нуль').optional(),
    /** true: дорожчі комплекти не показувати. false: показувати нижче. */
    strictBudget: z.boolean().default(true),
    /** Додавати необов'язкові деталі, якщо вони підходять і вкладаються в бюджет. */
    withExtras: z.boolean().default(false),
  })
  .superRefine((request, ctx) => {
    for (const { path, message } of rentalPeriodIssues(request.from, request.to, kyivDate())) {
      ctx.addIssue({ code: 'custom', path: [path], message });
    }
    if (!request.measurements && !request.size) {
      ctx.addIssue({ code: 'custom', path: ['size'], message: 'Вкажіть розмір або мірки' });
    }
  });

export const matchSchema = z.object({
  costume: z.object({ id: z.number().int(), title: z.string(), imageUrl: z.string().nullable() }),
  items: z.array(kitItemSchema),
  price: priceSchema,
  /** Чому алгоритм вибрав саме цей комплект. */
  reasons: z.array(z.string()),
  /** Що варто знати перед вибором. */
  warnings: z.array(z.string()),
});

export const matchingResultSchema = z.object({ matches: z.array(matchSchema) });
export const matchingOptionsSchema = z.object({ colors: z.array(z.string()) });

export type MatchingRequest = z.infer<typeof matchingRequestSchema>;
export type Match = z.infer<typeof matchSchema>;
export type MatchingResult = z.infer<typeof matchingResultSchema>;
export type MatchingOptions = z.infer<typeof matchingOptionsSchema>;
