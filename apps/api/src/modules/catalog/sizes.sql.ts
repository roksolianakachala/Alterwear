import { audienceOf, SIZES } from '@alterwear/shared';
import { sql } from 'drizzle-orm';

/** Усі розміри як таблиця s: розмір, його місце в сітці й для кого він. */
export const allSizes = sql`(values ${sql.join(
  SIZES.map((size, index) => sql`(${size}::text, ${index}::int, ${audienceOf(size)}::text)`),
  sql`, `,
)}) as s(size, position, audience)`;
