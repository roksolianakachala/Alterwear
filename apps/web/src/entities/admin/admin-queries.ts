import type { AdminCostume, AdminCostumeRow, LogPage, References, SystemStatus, UsersPage } from '@alterwear/shared';
import { keepPreviousData, queryOptions, useMutation, useQueryClient } from '@tanstack/react-query';
import { managerKey } from '@/entities/booking/manager-queries';
import { api } from '@/shared/api/http';

const adminKey = [...managerKey, 'admin'] as const;

export const adminCostumesOptions = queryOptions({
  queryKey: [...adminKey, 'costumes'],
  queryFn: ({ signal }) => api<AdminCostumeRow[]>('/admin/costumes', { signal }),
  staleTime: 0,
});
export const adminCostumeOptions = (id: string) =>
  queryOptions({
    queryKey: [...adminKey, 'costume', id],
    queryFn: ({ signal }) => api<AdminCostume>(`/admin/costumes/${encodeURIComponent(id)}`, { signal }),
    staleTime: 0,
    // Форма бере початкові значення один раз, старі дані з пам'яті їй не підходять.
    gcTime: 0,
  });
export const referencesOptions = queryOptions({
  queryKey: [...adminKey, 'references'],
  queryFn: ({ signal }) => api<References>('/admin/references', { signal }),
  staleTime: 0,
});
export const usersOptions = (search: string) =>
  queryOptions({
    queryKey: [...adminKey, 'users', search],
    queryFn: ({ signal }) => api<UsersPage>(`/admin/users?${search}`, { signal }),
    staleTime: 0,
    placeholderData: keepPreviousData,
  });
export const logOptions = (by: string, page: string) =>
  queryOptions({
    queryKey: [...adminKey, 'log', by, page],
    queryFn: ({ signal }) => api<LogPage>(`/admin/log?by=${by}&page=${page}`, { signal }),
    staleTime: 0,
    placeholderData: keepPreviousData,
  });

export const systemOptions = queryOptions({
  queryKey: [...adminKey, 'system'],
  queryFn: ({ signal }) => api<SystemStatus>('/admin/system', { signal }),
  staleTime: 0,
});

type Change = { path: string; method: 'POST' | 'PUT' | 'PATCH' | 'DELETE'; body?: unknown };

/** Зміна адміністратора може вплинути на каталог, ціни й кабінет, тому оновлюємо все. */
export function useAdminChange<T = void>(onSuccess?: (result: T) => void) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ path, method, body }: Change) => api<T>(`/admin${path}`, { method, body }),
    onSuccess: async (result) => {
      onSuccess?.(result);
      await queryClient.invalidateQueries();
    },
  });
}
