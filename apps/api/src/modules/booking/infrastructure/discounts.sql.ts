import { sql } from 'drizzle-orm';

/** Усі знижки одним JSON, щоб додати їх до запиту про тариф. */
export const discountsJson = sql`(
  select coalesce(json_agg(json_build_object('fromDays', d.from_days, 'percent', d.percent)), '[]') from discounts d
)`;
