import { PAYMENT_METHODS, type Payment, type PaymentMethod } from '@alterwear/shared';
import { formatDateTime, formatPrice } from '@/shared/lib/format';
import { inputClass } from '@/shared/ui/field';

export const methodLabels: Record<PaymentMethod, string> = { cash: 'Готівка', card: 'Картка' };

const titleOf = ({ kind, amount }: Payment) => {
  if (kind === 'rent') return amount > 0 ? 'Оплата оренди' : 'Повернення оплати';
  return amount > 0 ? 'Застава' : 'Повернення застави';
};

export function MethodSelect({ value, onChange }: { value: PaymentMethod; onChange: (method: PaymentMethod) => void }) {
  return (
    <select
      aria-label="Спосіб розрахунку"
      className={`${inputClass} sm:w-44`}
      value={value}
      onChange={(event) => onChange(event.target.value as PaymentMethod)}
    >
      {PAYMENT_METHODS.map((method) => (
        <option key={method} value={method}>
          {methodLabels[method]}
        </option>
      ))}
    </select>
  );
}

export function PaymentLine({ payment }: { payment: Payment }) {
  return (
    <div className="flex items-baseline justify-between gap-4">
      <span>
        <span className="font-semibold">{titleOf(payment)}</span>
        <span className="block text-sm text-muted">
          {formatDateTime(payment.at)}, {methodLabels[payment.method].toLowerCase()}
          {payment.by && `, ${payment.by}`}
        </span>
      </span>
      <span className="font-semibold whitespace-nowrap">{formatPrice(payment.amount)}</span>
    </div>
  );
}
