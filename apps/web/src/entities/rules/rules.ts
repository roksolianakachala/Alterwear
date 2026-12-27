import { DEFAULT_RULES, type RentalRules } from '@alterwear/shared';
import { queryOptions, useQuery } from '@tanstack/react-query';
import { api } from '@/shared/api/http';

export const rulesOptions = queryOptions({
  queryKey: ['rules'],
  queryFn: ({ signal }) => api<RentalRules>('/rules', { signal }),
});

/** Діючі правила прокату. Поки вони завантажуються, показуємо звичайні: остаточно все перевіряє сервер. */
export const useRules = (): RentalRules => useQuery(rulesOptions).data ?? DEFAULT_RULES;
