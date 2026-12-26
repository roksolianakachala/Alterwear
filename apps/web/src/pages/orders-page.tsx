import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router';
import { useSession } from '@/entities/session/session';
import { OrderList } from '@/entities/tailoring/order-list';
import { ordersOptions } from '@/entities/tailoring/tailoring';
import { usePageTitle } from '@/shared/lib/use-page-title';
import { buttonClass } from '@/shared/ui/button';
import { Loaded } from '@/shared/ui/loaded';
import { Message } from '@/shared/ui/message';

export function OrdersPage() {
  usePageTitle('Пошиття');
  const { userId } = useSession();
  const orders = useQuery(ordersOptions(userId));
  const newOrder = (
    <Link to="/tailoring" className={buttonClass()}>
      Замовити костюм
    </Link>
  );
  return (
    <div className="max-w-3xl">
      <h1 className="mb-8 text-5xl sm:text-6xl">Пошиття</h1>
      <Loaded query={orders}>
        {(data) =>
          data.length === 0 ? (
            <Message title="Замовлень ще немає" action={newOrder}>
              Опишіть образ, якого немає в каталозі, і ми його пошиємо.
            </Message>
          ) : (
            <>
              <OrderList orders={data} path="/orders" />
              <div className="mt-8">{newOrder}</div>
            </>
          )
        }
      </Loaded>
    </div>
  );
}
