import type { TailoringOrder } from '@alterwear/shared';
import { formatPrice } from '@/shared/lib/format';

type Props = Pick<TailoringOrder, 'sewingFee' | 'rent' | 'deposit'> & { isPrepaid?: boolean };

/** Скільки клієнтові лишилося заплатити і коли: передоплата, потім оренда із заставою під час видачі. */
export function PaymentPlan({ sewingFee, rent, deposit, isPrepaid = false }: Props) {
  const onPickup = rent + deposit;
  return (
    <dl>
      <div className="flex items-baseline justify-between gap-4 border-b border-gold pb-3">
        <dt className="text-xl font-bold">До сплати</dt>
        <dd className="text-3xl font-bold whitespace-nowrap text-accent">
          {formatPrice(isPrepaid ? onPickup : sewingFee + onPickup)}
        </dd>
      </div>
      <div className="mt-4 flex items-baseline justify-between gap-4">
        <dt>
          Передоплата за пошиття
          <span className="block text-sm text-muted">{isPrepaid ? 'Сплачено' : 'Щоб ми почали шити'}</span>
        </dt>
        <dd className={`font-semibold whitespace-nowrap ${isPrepaid ? 'text-muted' : ''}`}>{formatPrice(sewingFee)}</dd>
      </div>
      <div className="mt-4 flex items-baseline justify-between gap-4 border-t border-line pt-4">
        <dt>Коли забираєте костюм</dt>
        <dd className="font-semibold whitespace-nowrap">{formatPrice(onPickup)}</dd>
      </div>
      <div className="mt-2 flex justify-between gap-4 pl-4 text-muted">
        <dt>Оренда</dt>
        <dd className="whitespace-nowrap">{formatPrice(rent)}</dd>
      </div>
      <div className="mt-1 flex justify-between gap-4 pl-4 text-muted">
        <dt>Застава, повертається після огляду</dt>
        <dd className="whitespace-nowrap">{formatPrice(deposit)}</dd>
      </div>
    </dl>
  );
}
