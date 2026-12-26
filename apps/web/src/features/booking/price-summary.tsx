import type { Price } from '@alterwear/shared';
import { formatPrice, plural } from '@/shared/lib/format';

type Props = {
  price: Price;
  /** Власний образ: ціна кожної речі окремо замість одного рядка про костюм. */
  items?: { componentId: number; name: string; dailyPrice: number; deposit: number }[];
};

export function PriceSummary({ price, items }: Props) {
  const days = plural(price.days, 'доба', 'доби', 'діб');
  const rows = [
    ...(items ? [] : [{ label: `Костюм, ${days}`, value: formatPrice(price.costume) }]),
    ...(price.surcharge > 0 ? [{ label: 'Доплата за варіант речей', value: formatPrice(price.surcharge) }] : []),
    ...(price.extras > 0 ? [{ label: 'Додаткові деталі', value: formatPrice(price.extras) }] : []),
    ...(price.discount > 0
      ? [{ label: `Знижка ${price.discountPercent}% за тривалість`, value: `−${formatPrice(price.discount)}` }]
      : []),
  ];
  return (
    <dl className="space-y-2">
      {items && (
        <div className="flex justify-between gap-4 text-sm text-muted">
          <dt>Кожна річ окремо, {days}</dt>
          <dd>оренда та застава</dd>
        </div>
      )}
      {items?.map(({ componentId, name, dailyPrice, deposit }) => (
        <div key={componentId} className="flex justify-between gap-4">
          <dt className="min-w-0">{name}</dt>
          <dd className="shrink-0 text-right">
            {formatPrice(dailyPrice * price.days)}
            <span className="block text-sm text-muted">застава {formatPrice(deposit)}</span>
          </dd>
        </div>
      ))}
      {rows.map((row) => (
        <div key={row.label} className="flex justify-between gap-4 text-muted">
          <dt>{row.label}</dt>
          <dd>{row.value}</dd>
        </div>
      ))}
      <div className="flex justify-between gap-4 border-t border-line pt-3 text-xl font-bold">
        <dt>Разом</dt>
        <dd>{formatPrice(price.total)}</dd>
      </div>
      <div className="flex justify-between gap-4 text-sm text-muted">
        <dt>Застава, повертається після огляду</dt>
        <dd>{formatPrice(price.deposit)}</dd>
      </div>
    </dl>
  );
}
