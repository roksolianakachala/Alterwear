import type { BookedItem } from '@alterwear/shared';
import { formatPrice } from '@/shared/lib/format';

/** Ціна речі власного образу. У готовому костюмі ціна одна на весь комплект. */
export const ItemPrice = ({ item: { dailyPrice, deposit } }: { item: BookedItem }) =>
  dailyPrice !== null && (
    <span className="block text-sm">
      {formatPrice(dailyPrice)} за добу, застава {formatPrice(deposit ?? 0)}
    </span>
  );
