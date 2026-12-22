import type { Measurements } from '@alterwear/shared';
import { queryOptions } from '@tanstack/react-query';
import { api } from '@/shared/api/http';

export type MeasurementsResponse = { measurements: Measurements | null };

export const measurementsOptions = (userId: string | null) =>
  queryOptions({
    queryKey: ['me', userId, 'measurements'],
    queryFn: ({ signal }) => api<MeasurementsResponse>('/me/measurements', { signal }),
    enabled: userId !== null,
  });
