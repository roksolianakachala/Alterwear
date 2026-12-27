import { addDays, kyivDate, tailoringOfferSchema, tailoringReasonSchema, type TailoringOrder } from '@alterwear/shared';
import { useState, type FormEvent } from 'react';
import { useFormCheck } from '@/shared/lib/use-form-check';
import { Button } from '@/shared/ui/button';
import { Field } from '@/shared/ui/field';
import { MoneyField } from '@/shared/ui/money-field';

type Props = { order: TailoringOrder; isPending: boolean; onSubmit: (action: 'offer' | 'decline', body: object) => void };

/** Майстер підтверджує заявку, пропонує інші умови або відмовляє. */
export function OrderReview({ order, isPending, onSubmit }: Props) {
  const [values, setValues] = useState({ sewingFee: order.sewingFee, startDate: order.startDate, note: order.note ?? '' });
  const check = useFormCheck(tailoringOfferSchema, values);
  const [reasonError, setReasonError] = useState<string>();
  const { errors } = check;
  const isSame = order.status === 'review' && values.sewingFee === order.sewingFee && values.startDate === order.startDate;

  const offer = (event: FormEvent<HTMLFormElement>) => {
    const body = check.submit(event);
    if (body) onSubmit('offer', body);
  };
  const decline = () => {
    const parsed = tailoringReasonSchema.safeParse({ reason: values.note });
    setReasonError(parsed.error?.issues[0]?.message);
    if (parsed.success) onSubmit('decline', parsed.data);
  };

  return (
    <form onSubmit={offer} onBlur={check.onBlur} noValidate className="mt-6 space-y-5 panel p-5 sm:p-7">
      <div className="grid gap-5 sm:grid-cols-2">
        <MoneyField
          label="Доплата за пошиття, грн"
          name="sewingFee"
          error={errors.sewingFee}
          value={values.sewingFee}
          onChange={(sewingFee) => setValues({ ...values, sewingFee })}
        />
        <Field
          label="Видача"
          name="startDate"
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
        name="note"
        error={reasonError ?? errors.note}
        value={values.note}
        onChange={(event) => {
          setReasonError(undefined);
          setValues({ ...values, note: event.target.value });
        }}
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
