import type {
  Analytics,
  Calendar,
  Cash,
  KitItem,
  InventoryPage,
  ManagerBookingDetails,
  ManagerBookingsPage,
} from '@alterwear/shared';
import { keepPreviousData, queryOptions } from '@tanstack/react-query';
import { api } from '@/shared/api/http';

/** Ключ починається з 'me', тому після виходу ці дані зникають із пам'яті. */
export const managerKey = ['me', 'manager'] as const;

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
