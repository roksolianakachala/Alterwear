import type { LookChoice, LookRequest, LookResult, SavedLook } from '@alterwear/shared';
import { keepPreviousData, queryOptions } from '@tanstack/react-query';
import { api } from '@/shared/api/http';

export const looksOptions = (userId: string | null) =>
  queryOptions({
    queryKey: ['me', userId, 'looks'],
    queryFn: ({ signal }) => api<SavedLook[]>('/me/looks', { signal }),
    enabled: userId !== null,
  });

/** Зібраний образ: стан кожного кольору, ціна й конкретні речі. */
export const lookOptions = (request: LookRequest | null) =>
  queryOptions({
    queryKey: ['look', JSON.stringify(request)],
    queryFn: ({ signal }) => api<LookResult>('/looks/compose', { method: 'POST', body: request, signal }),
    enabled: request !== null,
    staleTime: 0,
    // Поки рахується нова ціна, видно попередню. Для іншого костюма старі деталі не підходять.
    placeholderData: (previous: LookResult | undefined, query) =>
      query && JSON.parse(query.queryKey[1]!)?.costumeId === request?.costumeId ? keepPreviousData(previous) : undefined,
  });

/** Вибір деталей в адресі: 3:золотий,5:чорний */
export const encodeChoices = (choices: LookChoice[]) =>
  choices.map(({ componentId, color }) => `${componentId}:${color}`).join(',');

export const decodeChoices = (text: string): LookChoice[] =>
  text.split(',').flatMap((part) => {
    const [id = '', color = ''] = part.split(':');
    return Number(id) > 0 && color ? [{ componentId: Number(id), color }] : [];
  });

export const lookLink = (look: SavedLook) =>
  `/constructor?${new URLSearchParams({ costume: String(look.costume.id), size: look.size, parts: encodeChoices(look.choices) })}`;
