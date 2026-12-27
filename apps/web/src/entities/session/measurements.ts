import type { Audience, Measurements } from '@alterwear/shared';
import { queryOptions, useQueries } from '@tanstack/react-query';
import { api } from '@/shared/api/http';
import { useSession } from './session';

export type MeasurementsResponse = { measurements: Measurements | null };
export type SavedMeasurements = Record<Audience, Measurements | null>;

export const measurementsPath = (audience: Audience) => `/me/measurements?audience=${audience}`;

export const measurementsOptions = (userId: string | null, audience: Audience) =>
  queryOptions({
    queryKey: ['me', userId, 'measurements', audience],
    queryFn: ({ signal }) => api<MeasurementsResponse>(measurementsPath(audience), { signal }),
    enabled: userId !== null,
  });

/** Збережені мірки клієнта та його дитини, щоб форми не питали їх удруге. */
export function useSavedMeasurements(): { saved: SavedMeasurements; isLoading: boolean } {
  const { userId } = useSession();
  const [adult, child] = useQueries({
    queries: [measurementsOptions(userId, 'adult'), measurementsOptions(userId, 'child')],
  });
  return {
    saved: { adult: adult.data?.measurements ?? null, child: child.data?.measurements ?? null },
    isLoading: adult.isLoading || child.isLoading,
  };
}
