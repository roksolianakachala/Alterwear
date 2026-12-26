import type { TailoringOrder } from '@alterwear/shared';
import { useQuery } from '@tanstack/react-query';
import { OrderList } from '@/entities/tailoring/order-list';
import { managerOrdersOptions } from '@/entities/tailoring/tailoring';
import { usePageTitle } from '@/shared/lib/use-page-title';
import { Loaded } from '@/shared/ui/loaded';

const groups: { title: string; statuses: TailoringOrder['status'][] }[] = [
  { title: 'Чекають на вас', statuses: ['review'] },
  { title: 'Чекають на клієнта', statuses: ['offered', 'accepted'] },
  { title: 'У роботі', statuses: ['sewing', 'fitting'] },
  { title: 'Завершені', statuses: ['ready', 'declined', 'cancelled'] },
];

export function ManagerOrdersPage() {
  usePageTitle('Кабінет: пошиття');
  const orders = useQuery(managerOrdersOptions);
  return (
    <div className="max-w-4xl">
      <h1 className="mb-6 text-5xl">Пошиття</h1>
      <Loaded query={orders}>
        {(data) =>
          data.length === 0 ? (
            <p className="rounded-3xl bg-surface p-5">Заявок на пошиття ще немає.</p>
          ) : (
            groups.map(({ title, statuses }) => {
              const found = data.filter(({ status }) => statuses.includes(status));
              return (
                found.length > 0 && (
                  <section key={title} className="mb-10">
                    <h2 className="mb-3 text-3xl">{title}</h2>
                    <OrderList orders={found} path="/manager/orders" withCustomer />
                  </section>
                )
              );
            })
          )
        }
      </Loaded>
    </div>
  );
}
