import type { PaymentMethod, TailoringOrder } from '@alterwear/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Link, useParams } from 'react-router';
import { managerKey } from '@/entities/booking/manager-queries';
import { MethodSelect } from '@/entities/booking/payment-text';
import { useSession } from '@/entities/session/session';
import { OrderDetails, OrderStages } from '@/entities/tailoring/order-details';
import { OrderBadge } from '@/entities/tailoring/order-list';
import { orderOptions } from '@/entities/tailoring/tailoring';
import { OrderReview } from '@/features/tailoring/order-review';
import { PhotosField } from '@/features/tailoring/photos-field';
import { api } from '@/shared/api/http';
import { formatDate, formatPrice } from '@/shared/lib/format';
import { usePageTitle } from '@/shared/lib/use-page-title';
import { Button } from '@/shared/ui/button';
import { Loaded } from '@/shared/ui/loaded';
import { OrderModel } from '@/widgets/showroom/order-model';

export function ManagerOrderPage() {
  const { id = '' } = useParams();
  usePageTitle(`Кабінет: пошиття №${id}`);
  const { userId } = useSession();
  const queryClient = useQueryClient();
  const options = orderOptions(userId, id);
  const query = useQuery(options);
  const action = useMutation({
    mutationFn: ({ path, body }: { path: string; body: object }) =>
      api<TailoringOrder>(`/manager/tailoring/${id}/${path}`, { method: 'POST', body }),
    onSuccess: (updated) => {
      queryClient.setQueryData(options.queryKey, updated);
      void queryClient.invalidateQueries({ queryKey: managerKey });
    },
    onError: () => void query.refetch(),
  });
  const run = (path: string, body: object) => action.mutate({ path, body });

  return (
    <div className="max-w-4xl">
      <Link to="/manager/orders" className="text-muted hover:underline">
        ← Усі замовлення
      </Link>
      <div className="mt-3">
        <Loaded query={query}>
          {(order) => (
            <>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                <h1 className="text-5xl">{order.title}</h1>
                <OrderBadge status={order.status} />
              </div>
              <p className="mt-2 text-muted">
                №{order.id}, {order.customer.fullName && `${order.customer.fullName}, `}
                <a href={`mailto:${order.customer.email}`} className="underline">
                  {order.customer.email}
                </a>
                {order.customer.phone && (
                  <>
                    ,{' '}
                    <a href={`tel:${order.customer.phone}`} className="underline">
                      {order.customer.phone}
                    </a>
                  </>
                )}
              </p>
              <OrderStages status={order.status} />
              {['review', 'offered'].includes(order.status) ? (
                <OrderReview
                  key={`${order.status}-${order.sewingFee}-${order.startDate}`}
                  order={order}
                  isPending={action.isPending}
                  onSubmit={run}
                />
              ) : (
                <Work key={order.status} order={order} isPending={action.isPending} onRun={run} />
              )}
              {action.isError && (
                <p role="alert" className="mt-4 rounded-2xl bg-accent/10 p-4 text-accent">
                  {action.error.message}
                </p>
              )}
              <OrderDetails order={order}>
                <OrderModel audience={order.audience} parts={order.parts} />
              </OrderDetails>
            </>
          )}
        </Loaded>
      </div>
    </div>
  );
}

type WorkProps = { order: TailoringOrder; isPending: boolean; onRun: (path: string, body: object) => void };

function Work({ order, isPending, onRun }: WorkProps) {
  const [method, setMethod] = useState<PaymentMethod>('cash');
  const [photos, setPhotos] = useState<string[]>([]);
  const { status } = order;
  return (
    <div className="mt-6 panel p-5 sm:p-7">
      {status === 'accepted' && (
        <>
          <p className="mb-4 text-lg">
            Передоплата {formatPrice(order.sewingFee)}, чекаємо до {formatDate(order.prepayUntil!)} включно.
          </p>
          <div className="flex flex-wrap gap-3">
            <MethodSelect value={method} onChange={setMethod} />
            <Button disabled={isPending} onClick={() => onRun('start', { method })}>
              Оплату прийнято, шиємо
            </Button>
          </div>
        </>
      )}
      {(status === 'sewing' || status === 'fitting') && (
        <>
          <p className="mb-4 text-lg">Костюм має бути готовий до {formatDate(order.startDate)}.</p>
          {status === 'sewing' && (
            <Button
              className="mb-6"
              variant="secondary"
              disabled={isPending}
              onClick={() => onRun('stage', { status: 'fitting' })}
            >
              Запросити на примірку
            </Button>
          )}
          <p className="mb-2 font-semibold">Фото готового костюма для каталогу</p>
          <PhotosField photos={photos} max={10} onChange={setPhotos} />
          <Button className="mt-5 flex" disabled={isPending} onClick={() => onRun('stage', { status: 'ready', photos })}>
            Костюм готовий
          </Button>
        </>
      )}
      {status === 'ready' && (
        <p className="text-lg">
          {order.isPublished ? 'Костюм уже в каталозі.' : 'Після повернення й чистки костюм сам з’явиться в каталозі.'}
        </p>
      )}
      {(status === 'declined' || status === 'cancelled') && <p className="text-lg">Замовлення закрито.</p>}
      {order.note && <p className="mt-2 text-muted">{order.note}</p>}
      {order.bookingId && (
        <Link
          to={`/manager/bookings/${order.bookingId}`}
          className="mt-3 inline-flex min-h-11 items-center font-semibold underline"
        >
          Бронь №{order.bookingId}
        </Link>
      )}
    </div>
  );
}
