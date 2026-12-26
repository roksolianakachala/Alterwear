import { addDays, kyivDate, tailoringOfferSchema, tailoringReasonSchema, type TailoringOrder } from '@alterwear/shared';
import { useState, type FormEvent } from 'react';
import { fieldErrors } from '@/shared/lib/zod-errors';
import { Button } from '@/shared/ui/button';
import { Field } from '@/shared/ui/field';
import { MoneyField } from '@/shared/ui/money-field';

type Props = { order: TailoringOrder; isPending: boolean; onSubmit: (action: 'offer' | 'decline', body: object) => void };

/** Майстер підтверджує заявку, пропонує інші умови або відмовляє. */
export function OrderReview({ order, isPending, onSubmit }: Props) {
  const [values, setValues] = useState({ sewingFee: order.sewingFee, startDate: order.startDate, note: order.note ?? '' });
  const [errors, setErrors] = useState<Record<string, string | undefined>>({});
  const isSame = order.status === 'review' && values.sewingFee === order.sewingFee && values.startDate === order.startDate;

  const offer = (event: FormEvent) => {
    event.preventDefault();
    const parsed = tailoringOfferSchema.safeParse(values);
    setErrors(fieldErrors(parsed.error));
    if (parsed.success) onSubmit('offer', parsed.data);
  };
  const decline = () => {
    const parsed = tailoringReasonSchema.safeParse({ reason: values.note });
    setErrors({ note: parsed.error?.issues[0]?.message });
    if (parsed.success) onSubmit('decline', parsed.data);
  };

  return (
    <form onSubmit={offer} noValidate className="mt-6 space-y-5 rounded-3xl bg-surface p-5 sm:p-7">
      <div className="grid gap-5 sm:grid-cols-2">
        <MoneyField
          label="Доплата за пошиття, грн"
          error={errors.sewingFee}
          value={values.sewingFee}
          onChange={(sewingFee) => setValues({ ...values, sewingFee })}
        />
        <Field
          label="Видача"
          type="date"
          min={addDays(kyivDate(), 1)}
          error={errors.startDate}
          value={values.startDate}
          onChange={(event) => setValues({ ...values, startDate: event.target.value })}
        />
      </div>
      <Field
        label="Пояснення для клієнта"
        maxLength={300}
        error={errors.note}
        value={values.note}
        onChange={(event) => setValues({ ...values, note: event.target.value })}
      />
      <p className="text-muted">
        {isSame
          ? 'Ціна й дата такі, як бачив клієнт, тому замовлення одразу стане прийнятим.'
          : 'Ціна або дата інші, тому спершу має погодитися клієнт.'}
      </p>
      <div className="flex flex-wrap gap-3">
        <Button type="submit" disabled={isPending}>
          {isSame ? 'Прийняти замовлення' : 'Надіслати пропозицію'}
        </Button>
        <Button variant="secondary" disabled={isPending} onClick={decline}>
          Відмовити
        </Button>
      </div>
    </form>
  );
}
