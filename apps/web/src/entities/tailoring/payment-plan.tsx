import type { TailoringOrder } from '@alterwear/shared';
import { formatPrice } from '@/shared/lib/format';

type Props = Pick<TailoringOrder, 'sewingFee' | 'rent' | 'deposit'> & { isPrepaid?: boolean };

/** Скільки й коли платить клієнт: передоплата, потім оренда із заставою, коли забирає костюм. */
export function PaymentPlan({ sewingFee, rent, deposit, isPrepaid = false }: Props) {
  return (
    <dl>
      <div className="flex items-baseline justify-between gap-4">
        <dt>
          Передоплата за пошиття
          <span className="block text-sm text-muted">{isPrepaid ? 'Сплачено' : 'Щоб ми почали шити'}</span>
        </dt>
        <dd className="font-semibold whitespace-nowrap">{formatPrice(sewingFee)}</dd>
      </div>
      <div className="mt-4 flex items-baseline justify-between gap-4 border-t border-line pt-4">
        <dt className="text-lg font-bold">До сплати, коли забираєте костюм</dt>
        <dd className="text-2xl font-bold whitespace-nowrap text-accent">{formatPrice(rent + deposit)}</dd>
      </div>
      <div className="mt-2 flex justify-between gap-4 text-muted">
        <dt>Оренда</dt>
        <dd className="whitespace-nowrap">{formatPrice(rent)}</dd>
      </div>
      <div className="mt-1 flex justify-between gap-4 text-muted">
        <dt>Застава, повертається після огляду</dt>
        <dd className="whitespace-nowrap">{formatPrice(deposit)}</dd>
      </div>
      <div className="mt-4 flex items-baseline justify-between gap-4 border-t border-line pt-4">
        <dt>
          Усього
          <span className="block text-sm text-muted">{`З них повернемо ${formatPrice(deposit)} застави`}</span>
        </dt>
        <dd className="font-semibold whitespace-nowrap">{formatPrice(sewingFee + rent + deposit)}</dd>
      </div>
    </dl>
  );
}
