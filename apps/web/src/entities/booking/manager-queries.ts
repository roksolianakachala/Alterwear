import type {
  Analytics,
  Calendar,
  Cash,
  ExceptionsPage,
  KitItem,
  InventoryPage,
  ManagerBookingDetails,
  ManagerBookingsPage,
  Overview,
} from '@alterwear/shared';
import { keepPreviousData, queryOptions } from '@tanstack/react-query';
import { api } from '@/shared/api/http';

/** Ключ починається з 'me', тому після виходу ці дані зникають із пам'яті. */
export const managerKey = ['me', 'manager'] as const;

/** Огляд відкритий увесь день, тому оновлюється сам. */
export const overviewOptions = queryOptions({
  queryKey: [...managerKey, 'overview'],
  queryFn: ({ signal }) => api<Overview>('/manager/overview', { signal }),
  staleTime: 0,
  refetchInterval: 60_000,
});

export const exceptionsOptions = (state: 'open' | 'resolved', page: string) =>
  queryOptions({
    queryKey: [...managerKey, 'exceptions', state, page],
    queryFn: ({ signal }) => api<ExceptionsPage>(`/manager/exceptions?state=${state}&page=${page}`, { signal }),
    staleTime: 0,
    refetchInterval: 60_000,
    placeholderData: keepPreviousData,
  });

export const managerBookingsOptions = (search: string) =>
  queryOptions({
    queryKey: [...managerKey, 'bookings', search],
    queryFn: ({ signal }) => api<ManagerBookingsPage>(`/manager/bookings?${search}`, { signal }),
    staleTime: 0,
    placeholderData: keepPreviousData,
  });

export const managerBookingOptions = (id: string) =>
  queryOptions({
    queryKey: [...managerKey, 'booking', id],
    queryFn: ({ signal }) => api<ManagerBookingDetails>(`/manager/bookings/${encodeURIComponent(id)}`, { signal }),
    staleTime: 0,
  });

export const inventoryOptions = (search: string) =>
  queryOptions({
    queryKey: [...managerKey, 'items', search],
    queryFn: ({ signal }) => api<InventoryPage>(`/manager/items?${search}`, { signal }),
    staleTime: 0,
    placeholderData: keepPreviousData,
  });

export const analyticsOptions = (months: string) =>
  queryOptions({
    queryKey: [...managerKey, 'analytics', months],
    queryFn: ({ signal }) => api<Analytics>(`/manager/analytics?months=${months}`, { signal }),
    staleTime: 0,
    placeholderData: keepPreviousData,
  });

export const labelsOptions = queryOptions({
  queryKey: [...managerKey, 'labels'],
  queryFn: ({ signal }) => api<KitItem[]>('/manager/labels', { signal }),
  staleTime: 0,
});

export const calendarOptions = (month: string) =>
  queryOptions({
    queryKey: [...managerKey, 'calendar', month],
    queryFn: ({ signal }) => api<Calendar>(`/manager/calendar?month=${month}`, { signal }),
    staleTime: 0,
  });

export const cashOptions = (month: string) =>
  queryOptions({
    queryKey: [...managerKey, 'cash', month],
    queryFn: ({ signal }) => api<Cash>(`/manager/cash?month=${month}`, { signal }),
    staleTime: 0,
  });
