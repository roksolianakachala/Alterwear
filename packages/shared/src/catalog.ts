import { z } from 'zod';

export const SIZES = ['XS', 'S', 'M', 'L', 'XL'] as const;
/** Речі без розміру (корона, маска, плащ) підходять до будь-якого комплекту. */
export const ONE_SIZE = 'ONE';

export const CATALOG_SORTS = ['relevance', 'popular', 'rating', 'price-asc', 'price-desc', 'newest'] as const;
/** Технічна межа. Справжній найдовший строк задають правила прокату. */
export const LONGEST_RENTAL_DAYS = 30;

const isoDate = z.iso.date('Дата має бути у форматі РРРР-ММ-ДД');
const kopecks = z.coerce.number().int().nonnegative();

export const rentalDays = (from: string, to: string) =>
  Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000) + 1;

/** Одна схема описує фільтри і для адресного рядка сайту, і для запиту до API. */
export const catalogQuerySchema = z
  .object({
    q: z.string().trim().max(80).optional(),
    theme: z.string().max(50).optional(),
    size: z.enum(SIZES).optional(),
    /** Відтінок із палітри, наприклад #8f1428. Шукаємо костюми з найближчими кольорами. */
    shade: z
      .string()
      .regex(/^#[0-9a-f]{6}$/, 'Виберіть колір на палітрі')
      .optional(),
    minPrice: kopecks.optional(),
    maxPrice: kopecks.optional(),
    from: isoDate.optional(),
    to: isoDate.optional(),
    sort: z.enum(CATALOG_SORTS).default('relevance'),
    page: z.coerce.number().int().min(1).max(1000).default(1),
    pageSize: z.coerce.number().int().min(1).max(48).default(12),
  })
  .superRefine((query, ctx) => {
    if (Boolean(query.from) !== Boolean(query.to)) {
      ctx.addIssue({ code: 'custom', path: ['to'], message: 'Вкажіть обидві дати' });
    }
    if (query.from && query.to) {
      const days = rentalDays(query.from, query.to);
      if (days < 1) {
        ctx.addIssue({ code: 'custom', path: ['to'], message: 'Повернення не може бути раніше за видачу' });
      } else if (days > LONGEST_RENTAL_DAYS) {
        ctx.addIssue({ code: 'custom', path: ['to'], message: `Оренда триває не довше ${LONGEST_RENTAL_DAYS} днів` });
      }
    }
    if (query.minPrice !== undefined && query.maxPrice !== undefined && query.minPrice > query.maxPrice) {
      ctx.addIssue({ code: 'custom', path: ['maxPrice'], message: 'Найбільша ціна менша за найменшу' });
    }
  });

export const themeSchema = z.object({
  slug: z.string(),
  name: z.string(),
  description: z.string(),
  costumeCount: z.number().int(),
});

export const costumeCardSchema = z.object({
  id: z.number().int(),
  title: z.string(),
  dailyPrice: z.number().int(),
  deposit: z.number().int(),
  imageUrl: z.string().nullable(),
  themes: z.array(z.object({ slug: z.string(), name: z.string() })),
  sizes: z.array(z.enum(SIZES)),
  /** Кольори, у яких є обов'язкові речі костюма. */
  colors: z.array(z.string()),
  /** Середня оцінка з перевірених відгуків. null, якщо їх ще немає. */
  rating: z.number().nullable(),
  reviewCount: z.number().int(),
});

export const catalogPageSchema = z.object({
  items: z.array(costumeCardSchema),
  total: z.number().int(),
  page: z.number().int(),
  pageSize: z.number().int(),
});

export const costumeDetailsSchema = costumeCardSchema.extend({
  description: z.string(),
  rentalTerms: z.string(),
  images: z.array(z.object({ url: z.string(), alt: z.string() })),
  modelUrl: z.string().nullable(),
  components: z.array(
    z.object({
      id: z.number().int(),
      name: z.string(),
      required: z.boolean(),
      dailyPrice: z.number().int(),
      sizes: z.array(z.string()),
      colors: z.array(z.string()),
    }),
  ),
});

export type Size = (typeof SIZES)[number];
export type CatalogQuery = z.infer<typeof catalogQuerySchema>;
export type Theme = z.infer<typeof themeSchema>;
export type CostumeCard = z.infer<typeof costumeCardSchema>;
export type CatalogPage = z.infer<typeof catalogPageSchema>;
export type CostumeDetails = z.infer<typeof costumeDetailsSchema>;
