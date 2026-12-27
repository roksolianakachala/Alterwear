import type { ManagerBookingDetails, PaymentMethod } from '@alterwear/shared';
import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import { MethodSelect, PaymentLine } from '@/entities/booking/payment-text';
import { api } from '@/shared/api/http';
import { formatPrice } from '@/shared/lib/format';
import { Button } from '@/shared/ui/button';

type Props = { booking: ManagerBookingDetails; onDone: (booking: ManagerBookingDetails) => void };

export function BookingPayments({ booking: { id, status, payments, rentDue }, onDone }: Props) {
  const [method, setMethod] = useState<PaymentMethod>('cash');
  const settle = useMutation({
    mutationFn: () => api<ManagerBookingDetails>(`/bookings/${id}/payments`, { method: 'POST', body: { method } }),
    onSuccess: onDone,
  });
  if (payments.length === 0 && (rentDue === 0 || status === 'pending' || status === 'hold')) return null;
  return (
    <section className="mt-8">
      <h2 className="text-xl font-sans font-bold">Розрахунки</h2>
      {payments.length > 0 && (
        <ul className="mt-3 divide-y divide-line border-y border-line">
          {payments.map((payment) => (
            <li key={payment.id} className="py-3">
              <PaymentLine payment={payment} />
            </li>
          ))}
        </ul>
      )}
      {rentDue !== 0 && (
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <p className="basis-full">
            {rentDue > 0 ? 'Оренду ще не сплачено' : 'Клієнту треба повернути'}: <b>{formatPrice(Math.abs(rentDue))}</b>
            {status === 'confirmed' && rentDue > 0 && '. Можна прийняти зараз або під час видачі.'}
          </p>
          <MethodSelect value={method} onChange={setMethod} />
          <Button variant="secondary" disabled={settle.isPending} onClick={() => settle.mutate()}>
            {rentDue > 0 ? 'Прийняти оплату' : 'Повернути гроші'}
          </Button>
        </div>
      )}
      {settle.isError && (
        <p role="alert" className="mt-3 text-accent">
          {settle.error.message}
        </p>
      )}
    </section>
  );
}
