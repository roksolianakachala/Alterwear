import type { Availability, Booking, Size } from '@alterwear/shared';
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

export const availabilityOptions = (costumeId: number, size: Size, from: string, to: string) =>
  queryOptions({
    queryKey: ['availability', costumeId, size, from, to],
    queryFn: ({ signal }) =>
      api<Availability>(`/costumes/${costumeId}/availability?${new URLSearchParams({ size, from, to })}`, { signal }),
    staleTime: 0,
    placeholderData: keepPreviousData,
  });
