import type { TailoringOrder } from '@alterwear/shared';
import { Link } from 'react-router';
import { formatPeriod, formatPrice } from '@/shared/lib/format';
import { orderStatuses } from './tailoring';

export function OrderBadge({ status }: Pick<TailoringOrder, 'status'>) {
  const { label, className } = orderStatuses[status];
  return <span className={`inline-block rounded-full px-3 py-1 text-sm font-semibold ${className}`}>{label}</span>;
}

type Props = { orders: TailoringOrder[]; path: string; withCustomer?: boolean };

export const OrderList = ({ orders, path, withCustomer }: Props) => (
  <ul className="divide-y divide-line border-y border-line">
    {orders.map((order) => (
      <li key={order.id} className="relative flex flex-wrap items-start justify-between gap-x-6 gap-y-2 py-4">
        <div className="min-w-0">
          <Link to={`${path}/${order.id}`} className="text-lg font-bold after:absolute after:inset-0">
            {order.title}
          </Link>
          <p className="mt-0.5 mb-2 text-muted">
            {formatPeriod(order.startDate, order.endDate)}
            {withCustomer && `, ${order.customer.fullName ?? order.customer.email}`}
          </p>
          <OrderBadge status={order.status} />
        </div>
        <p className="font-semibold">{formatPrice(order.sewingFee + order.rent)}</p>
      </li>
    ))}
  </ul>
);
