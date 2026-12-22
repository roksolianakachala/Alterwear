import type { Availability, Booking, PartChoice, PeriodCheck, PeriodCheckRequest, Size } from '@alterwear/shared';
import { keepPreviousData, queryOptions } from '@tanstack/react-query';
import { api } from '@/shared/api/http';

export const bookingsOptions = (userId: string | null) =>
  queryOptions({
    queryKey: ['me', userId, 'bookings'],
    queryFn: ({ signal }) => api<Booking[]>('/bookings', { signal }),
    staleTime: 0,
  });

export const bookingOptions = (userId: string | null, id: string) =>
  queryOptions({
    queryKey: ['me', userId, 'bookings', id],
    queryFn: ({ signal }) => api<Booking>(`/bookings/${encodeURIComponent(id)}`, { signal }),
    staleTime: 0,
  });

/** Речі бронюють і повертають щохвилини, тому відкритий календар оновлюється сам. */
const live = { staleTime: 0, refetchInterval: 30_000, placeholderData: keepPreviousData } as const;

type CalendarQuery = { size: Size; choices: PartChoice[]; from: string; to: string; start?: string };
export const availabilityOptions = (costumeId: number, { size, choices, from, to, start }: CalendarQuery) => {
  const parts = choices.map(({ componentId, color }) => (color ? `${componentId}:${color}` : componentId)).join(',');
  const search = new URLSearchParams({ size, from, to, choices: parts, ...(start && { start }) }).toString();
  return queryOptions({
    queryKey: ['availability', costumeId, search],
    queryFn: ({ signal }) => api<Availability>(`/costumes/${costumeId}/availability?${search}`, { signal }),
    ...live,
  });
};

/** Стан вибраного періоду з порадами. */
export const periodCheckOptions = (request: PeriodCheckRequest) =>
  queryOptions({
    queryKey: ['availability', 'check', JSON.stringify(request)],
    queryFn: ({ signal }) => api<PeriodCheck>('/availability/check', { method: 'POST', body: request, signal }),
    ...live,
  });
