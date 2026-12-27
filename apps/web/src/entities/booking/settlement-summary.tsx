import type { KitItem, Settlement } from '@alterwear/shared';
import { formatPrice, plural } from '@/shared/lib/format';

/** Що сталося після повернення й скільки застави віддали. */
export function SettlementSummary({ settlement, items }: { settlement: Settlement; items: KitItem[] }) {
  const nameOf = (id: number) => items.find((item) => item.id === id)?.name ?? 'Річ';
  const { lateDays, lateFee, damages, refund } = settlement;
  return (
    <section className="mt-6 rounded-2xl bg-line p-5">
      <h2 className="text-lg font-sans font-bold">Повернення</h2>
      <dl className="mt-3 space-y-2">
        {lateDays > 0 && (
          <div className="flex justify-between gap-4">
            <dt>Запізнення, {plural(lateDays, 'день', 'дні', 'днів')}</dt>
            <dd>{lateFee > 0 ? `−${formatPrice(lateFee)}` : 'без доплати'}</dd>
          </div>
        )}
        {damages.map((damage) => (
          <div key={damage.itemId} className="flex justify-between gap-4">
            <dt>
              {nameOf(damage.itemId)}: {damage.state === 'lost' ? 'втрачено' : 'пошкоджено'}
              {damage.note && <span className="block text-sm text-muted">{damage.note}</span>}
            </dt>
            <dd className="whitespace-nowrap">{damage.charge > 0 ? `−${formatPrice(damage.charge)}` : 'без доплати'}</dd>
          </div>
        ))}
        <div className="flex justify-between gap-4 font-bold">
          <dt>Повернуто застави</dt>
          <dd>{formatPrice(refund)}</dd>
        </div>
      </dl>
    </section>
  );
}
