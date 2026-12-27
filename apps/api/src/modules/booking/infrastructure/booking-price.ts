import { rentalDays, type Discount } from '@alterwear/shared';
import { sql } from 'drizzle-orm';
import type { DatabaseExecutor } from '../../../db/client.js';
import { calculateMixPrice, calculatePrice } from '../domain/pricing.js';
import { discountsJson } from './discounts.sql.js';

export type BookingPricing = {
  days: number;
  /** Ціна цього комплекту за вказану кількість діб. swap: ніби одну річ уже замінили на іншу. */
  totalFor: (days: number, swap?: { itemId: number; dailyPrice: number }) => number;
};

/** Діючий тариф для речей броні. */
export async function loadBookingPricing(tx: DatabaseExecutor, bookingId: number): Promise<BookingPricing> {
  const { rows } = await tx.execute<{
    startDate: string;
    endDate: string;
    /** null: власний образ, його ціна складається з цін речей. */
    dailyPrice: number | null;
    discounts: Discount[];
    items: { id: number; dailyPrice: number; basePrice: number; isRequired: boolean }[];
  }>(sql`
    select to_char(b.start_date, 'YYYY-MM-DD') as "startDate", to_char(b.end_date, 'YYYY-MM-DD') as "endDate",
      c.daily_price as "dailyPrice", ${discountsJson} as "discounts",
      json_agg(json_build_object(
        'id', i.id, 'dailyPrice', coalesce(a.daily_price, i.daily_price), 'basePrice', base.price,
        -- Комплектацію могли змінити після бронювання, тоді річ рахуємо як обов'язкову.
        'isRequired', coalesce(r.is_required, true)
      )) as "items"
    from bookings b
    left join costumes c on c.id = b.costume_id
    join inventory_allocations a on a.booking_id = b.id
    join inventory_items i on i.id = a.inventory_item_id
    left join kit_requirements r on r.costume_id = c.id and r.component_type_id = i.component_type_id
    cross join lateral (
      select min(x.daily_price) as price from inventory_items x where x.component_type_id = i.component_type_id
    ) base
    where b.id = ${bookingId}
    group by b.id, c.id`);
  const { startDate, endDate, dailyPrice, discounts, items } = rows[0]!;
  return {
    days: rentalDays(startDate, endDate),
    totalFor: (days, swap) => {
      const priced = items.map((item) => (item.id === swap?.itemId ? { ...item, dailyPrice: swap.dailyPrice } : item));
      if (dailyPrice === null) return calculateMixPrice({ days, items: priced, discounts }).total;
      return calculatePrice({
        days,
        costumeDailyPrice: dailyPrice,
        surcharges: priced.filter((item) => item.isRequired).map((item) => item.dailyPrice - item.basePrice),
        extrasDailyPrices: priced.filter((item) => !item.isRequired).map((item) => item.dailyPrice),
        deposit: 0,
        discounts,
      }).total;
    },
  };
}
