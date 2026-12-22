import type { Price } from '@alterwear/shared';
import { formatPrice, plural } from '@/shared/lib/format';

export function PriceSummary({ price }: { price: Price }) {
  const rows = [
    { label: `Костюм, ${plural(price.days, 'доба', 'доби', 'діб')}`, value: formatPrice(price.costume) },
    ...(price.surcharge > 0 ? [{ label: 'Доплата за варіант речей', value: formatPrice(price.surcharge) }] : []),
    ...(price.extras > 0 ? [{ label: 'Додаткові деталі', value: formatPrice(price.extras) }] : []),
    ...(price.discount > 0
      ? [{ label: `Знижка ${price.discountPercent}% за тривалість`, value: `−${formatPrice(price.discount)}` }]
      : []),
  ];
  return (
    <dl className="space-y-2">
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
