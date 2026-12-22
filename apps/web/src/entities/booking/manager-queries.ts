import type { Analytics, InventoryPage, ManagerBookingDetails, ManagerBookingsPage } from '@alterwear/shared';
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
