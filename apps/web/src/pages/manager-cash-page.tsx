import type { Cash } from '@alterwear/shared';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router';
import { cashOptions } from '@/entities/booking/manager-queries';
import { PaymentLine } from '@/entities/booking/payment-text';
import { formatPrice } from '@/shared/lib/format';
import { usePageTitle } from '@/shared/lib/use-page-title';
import { Loaded } from '@/shared/ui/loaded';
import { Message } from '@/shared/ui/message';
import { MonthSwitch, useMonth } from '@/shared/ui/month-switch';

export function ManagerCashPage() {
  usePageTitle('Кабінет: каса');
  const { month, setMonth } = useMonth();
  const query = useQuery(cashOptions(month));
  return (
    <>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-5xl">Каса</h1>
        <MonthSwitch month={month} onChange={setMonth} />
      </div>
      <Loaded query={query}>{(cash) => <Report cash={cash} />}</Loaded>
    </>
  );
}

function Report({ cash }: { cash: Cash }) {
  const tiles = [
    { label: 'Оренда готівкою', value: cash.rent.cash },
    { label: 'Оренда карткою', value: cash.rent.card },
    { label: 'Утримано із застав', value: cash.withheld },
    { label: 'Застави на руках зараз', value: cash.depositsHeld },
  ];
  return (
    <>
      <ul className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {tiles.map((tile) => (
          <li key={tile.label} className="rounded-2xl bg-surface p-4">
            <span className="block text-xl font-bold sm:text-3xl">{formatPrice(tile.value)}</span>
            <span className="text-muted">{tile.label}</span>
          </li>
        ))}
      </ul>
      {cash.unsettled.length > 0 && (
        <section className="mt-8">
          <h2 className="mb-3 text-3xl">Треба розрахуватися</h2>
          <ul className="divide-y divide-line rounded-3xl bg-surface px-5">
            {cash.unsettled.map(({ bookingId, customer, rentDue }) => (
              <li key={bookingId} className="flex flex-wrap items-center justify-between gap-x-4 py-3">
                <Link to={`/manager/bookings/${bookingId}`} className="underline">
                  Бронь №{bookingId}, {customer}
                </Link>
                <span className="font-semibold text-accent">
                  {rentDue > 0 ? 'доплатити' : 'повернути'} {formatPrice(Math.abs(rentDue))}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
      <section className="mt-8">
        <h2 className="mb-3 text-3xl">Записи за місяць</h2>
        {cash.payments.length === 0 ? (
          <Message title="Записів немає" />
        ) : (
          <ul className="divide-y divide-line rounded-3xl bg-surface px-5">
            {cash.payments.map((payment) => (
              <li key={payment.id} className="py-3">
                <PaymentLine payment={payment} />
                <Link to={`/manager/bookings/${payment.bookingId}`} className="text-sm underline">
                  Бронь №{payment.bookingId}, {payment.customer}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
