import {
  FABRICS,
  GARMENTS,
  hasFabric,
  styleOf,
  stylesOf,
  type TailoringOrder,
  type TailoringPart,
  type TailoringStatus,
  type TailoringTerms,
} from '@alterwear/shared';
import { queryOptions } from '@tanstack/react-query';
import { api } from '@/shared/api/http';

export const tailoringTermsOptions = queryOptions({
  queryKey: ['tailoring-terms'],
  queryFn: ({ signal }) => api<TailoringTerms>('/tailoring/terms', { signal }),
});

export const ordersOptions = (userId: string | null) =>
  queryOptions({
    queryKey: ['me', userId, 'orders'],
    queryFn: ({ signal }) => api<TailoringOrder[]>('/tailoring/orders', { signal }),
    staleTime: 0,
  });

/** Одне замовлення однаково бачать і клієнт, і працівник. */
export const orderOptions = (userId: string | null, id: string) =>
  queryOptions({
    queryKey: ['me', userId, 'orders', id],
    queryFn: ({ signal }) => api<TailoringOrder>(`/tailoring/orders/${encodeURIComponent(id)}`, { signal }),
    staleTime: 0,
  });

/** Замовлення, які ще в роботі. Готовий костюм далі веде бронь. */
export const isInProgress = ({ status }: { status: string }) =>
  ['review', 'offered', 'accepted', 'sewing', 'fitting'].includes(status);

export const managerOrdersOptions = queryOptions({
  queryKey: ['me', 'manager', 'orders'],
  queryFn: ({ signal }) => api<TailoringOrder[]>('/manager/tailoring', { signal }),
  staleTime: 0,
});

export const orderStatuses: Record<TailoringStatus, { label: string; className: string }> = {
  review: { label: 'Розглядаємо', className: 'bg-line text-ink' },
  offered: { label: 'Чекає на відповідь', className: 'bg-accent text-ground' },
  accepted: { label: 'Прийнято', className: 'bg-good text-ground' },
  sewing: { label: 'Шиємо', className: 'bg-ink text-ground' },
  fitting: { label: 'Примірка', className: 'bg-ink text-ground' },
  ready: { label: 'Готово', className: 'bg-good text-ground' },
  declined: { label: 'Відмовлено', className: 'border border-accent text-accent' },
  cancelled: { label: 'Скасовано', className: 'border border-line text-muted' },
};

/** «синій» або «синій (#2b4fa0)», якщо відтінок вибрали на палітрі. */
export const colorLabel = ({ color, shade }: Pick<TailoringPart, 'color' | 'shade'>) => (shade ? `${color} (${shade})` : color);

/** «Сукня: пишна до підлоги, оксамит, синій» */
export const describePart = (part: TailoringPart) => {
  const style = stylesOf(part.garment).find(([name]) => name === styleOf(part));
  return `${GARMENTS[part.garment].label}: ${style ? `${style[1]}, ` : ''}${hasFabric(part.garment) ? `${FABRICS[part.fabric].label}, ` : ''}${colorLabel(part)}`;
};
