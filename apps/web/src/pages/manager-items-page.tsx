import { ITEM_STATES, type InventoryItem, type ItemState } from '@alterwear/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Link } from 'react-router';
import { describeItem } from '@/entities/booking/item-text';
import { inventoryOptions, managerKey } from '@/entities/booking/manager-queries';
import { useProfile } from '@/entities/session/session';
import { ItemForm } from '@/features/admin/item-form';
import { api } from '@/shared/api/http';
import { formatPrice } from '@/shared/lib/format';
import { usePageTitle } from '@/shared/lib/use-page-title';
import { useUrlState } from '@/shared/lib/use-url-state';
import { Button, buttonClass } from '@/shared/ui/button';
import { inputClass } from '@/shared/ui/field';
import { Message } from '@/shared/ui/message';
import { Pager } from '@/shared/ui/pager';
import { SearchBox } from '@/shared/ui/search-box';

const states: Record<ItemState, { label: string; className: string }> = {
  free: { label: 'На місці', className: 'text-good' },
  rented: { label: 'У клієнта', className: '' },
  overdue: { label: 'Не повернули вчасно', className: 'text-accent' },
  cleaning: { label: 'Чиститься', className: 'text-muted' },
  repair: { label: 'У ремонті', className: 'text-accent' },
  sewing: { label: 'Шиється', className: 'text-muted' },
  retired: { label: 'Списано', className: 'text-muted' },
};

export function ManagerItemsPage() {
  usePageTitle('Кабінет: склад');
  const { params, update } = useUrlState();
  const q = params.get('q') ?? '';
  const isAdmin = useProfile().data?.role === 'admin';
  const [isAdding, setIsAdding] = useState(false);
  const { data, error, refetch } = useQuery(inventoryOptions(params.toString()));

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-5xl">Склад</h1>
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
          <SearchBox key={q} label="Пошук речі" placeholder="Назва чи код" value={q} onSearch={(value) => update({ q: value })} />
          <Link to="/manager/labels" className={buttonClass('secondary')}>
            Етикетки
          </Link>
          {isAdmin && <Button onClick={() => setIsAdding(true)}>Додати річ</Button>}
        </div>
      </div>
      <div className="mt-6">
        {isAdding && <ItemForm onClose={() => setIsAdding(false)} />}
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
            <ul className="divide-y divide-line panel px-5">
              {data.items.map((item) => (
                <ItemRow key={item.id} item={item} isAdmin={isAdmin} />
              ))}
            </ul>
            <Pager {...data} onChange={(page) => update({ page: String(page) })} />
          </>
        )}
      </div>
    </>
  );
}

function ItemRow({ item, isAdmin }: { item: InventoryItem; isAdmin: boolean }) {
  const [isEditing, setIsEditing] = useState(false);
  const queryClient = useQueryClient();
  const change = useMutation({
    mutationFn: (condition: string) => api(`/manager/items/${item.id}`, { method: 'PATCH', body: { condition } }),
    onSettled: () => queryClient.invalidateQueries({ queryKey: managerKey }),
  });
  const actions =
    item.condition === 'available'
      ? [
          { condition: 'cleaning', label: 'На чистку' },
          { condition: 'repair', label: 'У ремонт' },
        ]
      : item.condition === 'repair'
        ? [
            { condition: 'available', label: 'Відремонтовано' },
            { condition: 'retired', label: 'Списати' },
          ]
        : [{ condition: 'available', label: item.condition === 'cleaning' ? 'Почищено' : 'Повернути в прокат' }];

  return (
    <li className="grid gap-x-6 gap-y-1 py-4 md:grid-cols-[minmax(0,1fr)_14rem_auto] md:items-center">
      <div>
        <p className="font-semibold">{item.name}</p>
        <p className="text-sm text-muted">{describeItem(item)}</p>
        <p className="text-sm text-muted">
          {formatPrice(item.dailyPrice)} за добу, застава {formatPrice(item.deposit)}
        </p>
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
          <p role="alert" className="text-sm text-accent">
            {change.error.message}
          </p>
        )}
      </div>
      <div className="flex flex-wrap gap-x-5 md:w-64 md:justify-end">
        {actions.map(({ condition, label }) => (
          <button
            key={condition}
            type="button"
            disabled={change.isPending}
            onClick={() => change.mutate(condition)}
            className="min-h-11 font-semibold text-accent hover:underline"
          >
            {label}
          </button>
        ))}
        {isAdmin && (
          <button
            type="button"
            aria-expanded={isEditing}
            onClick={() => setIsEditing(!isEditing)}
            className="min-h-11 font-semibold text-accent hover:underline"
          >
            Змінити
          </button>
        )}
      </div>
      {isEditing && (
        <div className="mt-2 md:col-span-3">
          <ItemForm item={item} onClose={() => setIsEditing(false)} />
        </div>
      )}
    </li>
  );
}
