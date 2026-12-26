import type { ItemProblem, KitItem } from '@alterwear/shared';

/** «бордовий, M, D-003». Для речей без розміру його не показуємо. */
export const describeItem = ({ color, size, code }: KitItem) =>
  [color, size === 'ONE' ? null : size, code].filter(Boolean).join(', ');

export const problemLabels: Record<ItemProblem, string> = {
  cleaning: 'на чистці',
  repair: 'у ремонті',
  retired: 'списано',
  sewing: 'ще шиється',
  overdue: 'не повернули вчасно',
};
