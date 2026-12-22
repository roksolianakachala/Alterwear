import type { CatalogPage, CostumeDetails, Theme } from '@alterwear/shared';
import { keepPreviousData, queryOptions } from '@tanstack/react-query';
import { api } from '@/shared/api/http';

export const catalogOptions = (search: string) =>
  queryOptions({
    queryKey: ['costumes', search],
    queryFn: ({ signal }) => api<CatalogPage>(`/costumes?${search}`, { signal }),
    // Поки вантажиться нова сторінка, видно попередню, і сітка не блимає.
    placeholderData: keepPreviousData,
  });

export const costumeOptions = (id: string) =>
  queryOptions({
    queryKey: ['costume', id],
    queryFn: ({ signal }) => api<CostumeDetails>(`/costumes/${encodeURIComponent(id)}`, { signal }),
  });

export const themesOptions = queryOptions({
  queryKey: ['themes'],
  queryFn: ({ signal }) => api<Theme[]>('/themes', { signal }),
  staleTime: Infinity,
});
