import type { Notifications } from '@alterwear/shared';
import { queryOptions } from '@tanstack/react-query';
import { api } from '@/shared/api/http';

export const notificationsOptions = (userId: string | null) =>
  queryOptions({
    queryKey: ['me', userId, 'notifications'],
    queryFn: ({ signal }) => api<Notifications>('/me/notifications', { signal }),
    enabled: userId !== null,
    // Дзвіночок оновлюється сам, поки вкладка відкрита.
    refetchInterval: 30_000,
  });
