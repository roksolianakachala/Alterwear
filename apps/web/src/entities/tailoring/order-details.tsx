import type { TailoringOrder } from '@alterwear/shared';
import type { ReactNode } from 'react';
import { fileUrl } from '@/entities/costume/models';
import { colorHex } from '@/shared/lib/color-hex';
import { formatPeriod } from '@/shared/lib/format';
import { PaymentPlan } from './payment-plan';
import { describePart } from './tailoring';

const stages = [
  { status: 'accepted', label: 'Прийнято' },
  { status: 'sewing', label: 'Шиємо' },
  { status: 'fitting', label: 'Примірка' },
  { status: 'ready', label: 'Готово' },
] as const;

/** Де зараз замовлення. До погодження показувати ще нічого. */
export function OrderStages({ status }: Pick<TailoringOrder, 'status'>) {
  const current = stages.findIndex((stage) => stage.status === status);
  if (current < 0) return null;
  return (
    <ol className="mt-6 grid grid-cols-4 gap-2">
      {stages.map(({ status: stage, label }, index) => (
        <li
          key={stage}
          aria-current={index === current ? 'step' : undefined}
          className={`border-t-4 pt-2 text-sm sm:text-base ${index <= current ? 'border-accent' : 'border-line text-muted'} ${index === current ? 'font-bold' : ''}`}
        >
          {label}
        </li>
      ))}
    </ol>
  );
}

/** children: манекен у вибраних речах. */
export function OrderDetails({ order, children }: { order: TailoringOrder; children: ReactNode }) {
  const { measurements } = order;
  return (
    <div className="mt-8 space-y-8">
      <dl className="grid gap-x-10 gap-y-5 panel p-5 sm:grid-cols-2 sm:p-7">
        <Fact label="Видача й повернення">{formatPeriod(order.startDate, order.endDate)}</Fact>
        <Fact label="Мірки">
          {measurements
            ? `Зріст ${measurements.height}, груди ${measurements.chest}, талія ${measurements.waist}, стегна ${measurements.hips} см`
            : 'Видалено'}
          <span className="block text-base text-muted">Найближчий розмір {order.size}</span>
        </Fact>
        {order.theme && <Fact label="Тематика">{order.theme}</Fact>}
      </dl>
      {!['declined', 'cancelled'].includes(order.status) && (
        <section className="panel p-5 sm:p-7">
          <h2 className="mb-4 text-3xl">Скільки платити</h2>
          {['review', 'offered'].includes(order.status) && (
            <p className="mb-4 text-muted">Суми попередні, доки ціну не погоджено.</p>
          )}
          <PaymentPlan {...order} isPrepaid={['sewing', 'fitting', 'ready'].includes(order.status)} />
        </section>
      )}
      <section>
        <h2 className="text-3xl">Образ</h2>
        <p className="mt-3 max-w-prose whitespace-pre-line">{order.description}</p>
        <div className="mt-5">{children}</div>
        <ul className="mt-5 divide-y divide-line border-y border-line">
          {order.parts.map((part, index) => (
            <li key={index} className="flex items-center gap-3 py-3">
              <span
                aria-hidden="true"
                className="size-5 shrink-0 rounded-full border border-ink/40"
                style={{ background: colorHex(part.color) }}
              />
              {describePart(part)}
            </li>
          ))}
        </ul>
      </section>
      {(order.wishes || order.photos.length > 0) && (
        <section>
          <h2 className="text-3xl">Побажання</h2>
          {order.wishes && <p className="mt-3 max-w-prose whitespace-pre-line">{order.wishes}</p>}
          <ul className="mt-4 flex flex-wrap gap-3 empty:hidden">
            {order.photos.map((url, index) => (
              <li key={url}>
                <a href={fileUrl(url)} target="_blank" rel="noreferrer">
                  <img src={fileUrl(url)} alt={`Приклад ${index + 1}`} className="h-44 rounded-2xl object-cover" />
                </a>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

const Fact = ({ label, children }: { label: string; children: ReactNode }) => (
  <div>
    <dt className="text-sm text-muted">{label}</dt>
    <dd className="mt-0.5 text-lg">{children}</dd>
  </div>
);
