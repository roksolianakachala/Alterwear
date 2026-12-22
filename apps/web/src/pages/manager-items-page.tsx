import { ITEM_STATES, type InventoryItem, type ItemState } from '@alterwear/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router';
import { describeItem } from '@/entities/booking/item-text';
import { inventoryOptions, managerKey } from '@/entities/booking/manager-queries';
import { api } from '@/shared/api/http';
import { usePageTitle } from '@/shared/lib/use-page-title';
import { useUrlState } from '@/shared/lib/use-url-state';
import { Button } from '@/shared/ui/button';
import { inputClass } from '@/shared/ui/field';
import { Message } from '@/shared/ui/message';
import { Pager } from '@/shared/ui/pager';
import { SearchBox } from '@/shared/ui/search-box';

const states: Record<ItemState, { label: string; className: string }> = {
  free: { label: 'На місці', className: 'text-emerald-700' },
  rented: { label: 'У клієнта', className: '' },
  overdue: { label: 'Не повернули вчасно', className: 'text-curtain' },
  cleaning: { label: 'Чиститься', className: 'text-muted' },
  repair: { label: 'У ремонті', className: 'text-curtain' },
  retired: { label: 'Списано', className: 'text-muted' },
};

export function ManagerItemsPage() {
  usePageTitle('Кабінет: склад');
  const { params, update } = useUrlState();
  const q = params.get('q') ?? '';
  const { data, error, refetch } = useQuery(inventoryOptions(params.toString()));

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-3xl">Склад</h1>
        <div className="flex w-full flex-wrap gap-3 sm:w-auto">
          <select
            aria-label="Стан речі"
            className={`${inputClass} sm:w-56`}
            value={params.get('state') ?? ''}
            onChange={(event) => update({ state: event.target.value })}
          >
            <option value="">Усі речі</option>
            {ITEM_STATES.map((state) => (
              <option key={state} value={state}>
                {states[state].label}
              </option>
            ))}
          </select>
          <SearchBox key={q} label="Пошук речі" placeholder="Назва, код або колір" value={q} onSearch={(value) => update({ q: value })} />
        </div>
      </div>
      <div className="mt-6">
        {error ? (
          <Message title="Склад не завантажився" action={<Button onClick={() => refetch()}>Спробувати ще раз</Button>}>
            {error.message}
          </Message>
        ) : !data ? (
          <p role="status" className="text-muted">
            Завантажуємо…
          </p>
        ) : data.items.length === 0 ? (
          <Message title="Таких речей немає" />
        ) : (
          <>
            <ul className="divide-y divide-line rounded-3xl bg-surface px-5">
              {data.items.map((item) => (
                <ItemRow key={item.id} item={item} />
              ))}
            </ul>
            <Pager {...data} onChange={(page) => update({ page: String(page) })} />
          </>
        )}
      </div>
    </>
  );
}

function ItemRow({ item }: { item: InventoryItem }) {
  const queryClient = useQueryClient();
  const change = useMutation({
    mutationFn: (condition: string) => api(`/manager/items/${item.id}`, { method: 'PATCH', body: { condition } }),
    onSettled: () => queryClient.invalidateQueries({ queryKey: managerKey }),
  });
  const actions =
    item.condition === 'available'
      ? [{ condition: 'repair', label: 'У ремонт' }]
      : item.condition === 'repair'
        ? [
            { condition: 'available', label: 'Відремонтовано' },
            { condition: 'retired', label: 'Списати' },
          ]
        : [{ condition: 'available', label: 'Повернути в прокат' }];

  return (
    <li className="grid gap-x-6 gap-y-1 py-4 sm:grid-cols-[1fr_16rem_auto] sm:items-center">
      <div>
        <p className="font-semibold">{item.name}</p>
        <p className="text-sm text-muted">{describeItem(item)}</p>
      </div>
      <div>
        <p className={`font-semibold ${states[item.state].className}`}>{states[item.state].label}</p>
        {item.note && <p className="text-sm text-muted">{item.note}</p>}
        {item.bookingIds.length > 0 && (
          <p className="text-sm text-muted">
            Чекають броні:{' '}
            {item.bookingIds.map((id, index) => (
              <span key={id}>
                {index > 0 && ', '}
                <Link to={`/manager/bookings/${id}`} className="underline">
                  №{id}
                </Link>
              </span>
            ))}
          </p>
        )}
        {change.isError && (
          <p role="alert" className="text-sm text-curtain">
            {change.error.message}
          </p>
        )}
      </div>
      <div className="flex gap-5 sm:w-56 sm:justify-end">
        {actions.map(({ condition, label }) => (
          <button
            key={condition}
            type="button"
            disabled={change.isPending}
            onClick={() => change.mutate(condition)}
            className="min-h-11 font-semibold text-curtain hover:underline"
          >
            {label}
          </button>
        ))}
      </div>
    </li>
  );
}
