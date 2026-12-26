import type { TailoringOrder } from '@alterwear/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useParams } from 'react-router';
import { PickupPoint } from '@/entities/pickup/pickup-point';
import { useSession } from '@/entities/session/session';
import { OrderDetails, OrderStages } from '@/entities/tailoring/order-details';
import { OrderBadge } from '@/entities/tailoring/order-list';
import { orderOptions } from '@/entities/tailoring/tailoring';
import { api } from '@/shared/api/http';
import { formatDate, formatPrice } from '@/shared/lib/format';
import { translate } from '@/shared/i18n/translate';
import { usePageTitle } from '@/shared/lib/use-page-title';
import { Button } from '@/shared/ui/button';
import { Loaded } from '@/shared/ui/loaded';
import { OrderModel } from '@/widgets/showroom/order-model';

/** Що відбувається із замовленням і що робити далі. */
function statusText({ status, startDate, sewingFee, prepayUntil, isPublished }: TailoringOrder): string {
  switch (status) {
    case 'review':
      return 'Майстер перевіряє ціну й строк. Щойно він відповість, ви отримаєте сповіщення.';
    case 'offered':
      return `Майстер пропонує: пошиття ${formatPrice(sewingFee)}, видача ${formatDate(startDate)}.`;
    case 'accepted':
      return `Щоб ми почали шити, сплатіть у прокаті ${formatPrice(sewingFee)} до ${formatDate(prepayUntil!)} включно.`;
    case 'sewing':
      return `Костюм уже шиють. Видача ${formatDate(startDate)}.`;
    case 'fitting':
      return 'Завітайте до прокату на примірку, щоб костюм сів ідеально.';
    case 'ready':
      return isPublished
        ? 'Костюм уже в каталозі, його можуть орендувати й інші.'
        : `Костюм готовий. Видача ${formatDate(startDate)}.`;
    case 'declined':
      return 'Прокат не зможе пошити цей костюм.';
    case 'cancelled':
      return 'Замовлення скасовано.';
  }
}

export function OrderPage() {
  const { id = '' } = useParams();
  usePageTitle(`Пошиття №${id}`);
  const { userId } = useSession();
  const queryClient = useQueryClient();
  const options = orderOptions(userId, id);
  const query = useQuery(options);
  const answer = useMutation({
    mutationFn: (value: 'accept' | 'cancel') =>
      api<TailoringOrder>(`/tailoring/orders/${id}/answer`, { method: 'POST', body: { answer: value } }),
    onSuccess: (updated) => queryClient.setQueryData(options.queryKey, updated),
    onError: () => void query.refetch(),
  });
  const cancel = () => {
    if (window.confirm(translate('Скасувати заявку?'))) answer.mutate('cancel');
  };

  return (
    <div className="mx-auto mt-6 max-w-3xl">
      <Link to="/orders" className="text-muted hover:underline">
        ← Усі замовлення
      </Link>
      <div className="mt-3">
        <Loaded query={query}>
          {(order) => (
            <>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                <h1 className="text-5xl sm:text-6xl">{order.title}</h1>
                <OrderBadge status={order.status} />
              </div>
              <OrderStages status={order.status} />
              <div className="mt-6 panel p-5 sm:p-7">
                <p className="text-lg">{statusText(order)}</p>
                {order.note && <p className="mt-2 text-muted">Майстер: {order.note}</p>}
                {(order.status === 'offered' || order.status === 'review') && (
                  <div className="mt-5 flex flex-wrap gap-3">
                    {order.status === 'offered' && (
                      <Button disabled={answer.isPending} onClick={() => answer.mutate('accept')}>
                        Погоджуюся
                      </Button>
                    )}
                    <Button variant="secondary" disabled={answer.isPending} onClick={cancel}>
                      Скасувати заявку
                    </Button>
                  </div>
                )}
                <p className="mt-3 flex flex-wrap gap-x-6 empty:hidden">
                  {order.bookingId && (
                    <Link to={`/bookings/${order.bookingId}`} className="flex min-h-11 items-center font-semibold underline">
                      Бронь №{order.bookingId}
                    </Link>
                  )}
                  {order.isPublished && (
                    <Link to={`/costumes/${order.costumeId}`} className="flex min-h-11 items-center font-semibold underline">
                      Костюм у каталозі
                    </Link>
                  )}
                </p>
                {answer.isError && (
                  <p role="alert" className="mt-3 text-accent">
                    {answer.error.message}
                  </p>
                )}
              </div>
              <OrderDetails order={order}>
                <OrderModel audience={order.audience} parts={order.parts} />
              </OrderDetails>
              {['accepted', 'fitting'].includes(order.status) && <PickupPoint className="mt-10" />}
            </>
          )}
        </Loaded>
      </div>
    </div>
  );
}
