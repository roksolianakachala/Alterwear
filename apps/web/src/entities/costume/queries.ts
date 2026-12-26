import type { CatalogPage, CostumeDetails, Theme } from '@alterwear/shared';
import { keepPreviousData, queryOptions } from '@tanstack/react-query';
import { api } from '@/shared/api/http';
import { language } from '@/shared/i18n/language';
import { toOriginal, translate } from '@/shared/i18n/translate';

/** Сервер шукає за українською назвою, тому для англійського запиту спершу знаходимо її. */
async function originalQuery(query: string, signal: AbortSignal): Promise<string> {
  const { items } = await api<CatalogPage>('/costumes?pageSize=48', { signal });
  const found = items.find(({ title }) => translate(title).toLowerCase().includes(query.trim().toLowerCase()));
  return found?.title ?? toOriginal(query);
}

export const catalogOptions = (search: string) =>
  queryOptions({
    queryKey: ['costumes', search],
    queryFn: async ({ signal }) => {
      const params = new URLSearchParams(search);
      const q = params.get('q');
      if (q && language !== 'uk') params.set('q', await originalQuery(q, signal));
      return api<CatalogPage>(`/costumes?${params}`, { signal });
    },
    // Поки вантажиться нова сторінка, видно попередню, і сітка не блимає.
    placeholderData: keepPreviousData,
  });

export const costumeOptions = (id: string) =>
  queryOptions({
    queryKey: ['costume', id],
    queryFn: ({ signal }) => api<CostumeDetails>(`/costumes/${encodeURIComponent(id)}`, { signal }),
  });

export const colorsOptions = queryOptions({
  queryKey: ['colors'],
  queryFn: ({ signal }) => api<string[]>('/colors', { signal }),
  staleTime: Infinity,
});

export const themesOptions = queryOptions({
  queryKey: ['themes'],
  queryFn: ({ signal }) => api<Theme[]>('/themes', { signal }),
  staleTime: Infinity,
});
