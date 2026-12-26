import {
  itemSize,
  type Audience,
  type Availability,
  type LookChoice,
  type LookRequest,
  type LookResult,
  type MixCalendarRequest,
  type MixCheck,
  type MixCheckRequest,
  type MixPart,
  type SavedLook,
  type Wardrobe,
} from '@alterwear/shared';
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

/** Речі власного образу в адресі: 24:синій:M,31:золотий:ONE */
type EncodedPart = { componentId: number; color: string; size: string };
export const encodeMix = (parts: EncodedPart[]) =>
  parts.map(({ componentId, color, size }) => `${componentId}:${color}:${size}`).join(',');

export const decodeMix = (text: string): MixPart[] =>
  text.split(',').flatMap((part) => {
    const [id = '', color = '', size] = part.split(':');
    const parsed = itemSize.safeParse(size);
    return Number(id) > 0 && color && parsed.success ? [{ componentId: Number(id), color, size: parsed.data }] : [];
  });

export const mixLink = (audience: Audience, parts: EncodedPart[], extra: Record<string, string> = {}) =>
  `/constructor?${new URLSearchParams({ for: audience, parts: encodeMix(parts), ...extra })}`;

/** Образ одного костюма відкриваємо на його сторінці, а складений із різних у конструкторі. */
export const lookLink = ({ audience, costume, size, choices, name }: SavedLook) =>
  costume
    ? `/costumes/${costume.id}?${new URLSearchParams({ size: size ?? '', parts: encodeChoices(choices) })}`
    : mixLink(
        audience,
        choices.flatMap((choice) => (choice.size ? [{ ...choice, size: choice.size }] : [])),
        { name },
      );

export const wardrobeOptions = (audience: Audience) =>
  queryOptions({
    queryKey: ['wardrobe', audience],
    queryFn: ({ signal }) => api<Wardrobe>(`/wardrobe?audience=${audience}`, { signal }),
    staleTime: 60_000,
  });

const live = { staleTime: 0, refetchInterval: 30_000, placeholderData: keepPreviousData } as const;

/** Дні, коли всі речі образу вільні разом. */
export const mixCalendarOptions = (request: MixCalendarRequest) =>
  queryOptions({
    queryKey: ['availability', 'mix', JSON.stringify(request)],
    queryFn: ({ signal }) => api<Availability>('/mixes/availability', { method: 'POST', body: request, signal }),
    ...live,
  });

/** Ціна кожної речі, сумісність і стан на вибрані дати. */
export const mixCheckOptions = (request: MixCheckRequest) =>
  queryOptions({
    queryKey: ['availability', 'mix-check', JSON.stringify(request)],
    queryFn: ({ signal }) => api<MixCheck>('/mixes/check', { method: 'POST', body: request, signal }),
    ...live,
  });
