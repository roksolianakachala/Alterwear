import type { LookChoice, SavedLook } from '@alterwear/shared';
import { queryOptions } from '@tanstack/react-query';
import { api } from '@/shared/api/http';

export const looksOptions = (userId: string | null) =>
  queryOptions({
    queryKey: ['me', userId, 'looks'],
    queryFn: ({ signal }) => api<SavedLook[]>('/me/looks', { signal }),
    enabled: userId !== null,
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
