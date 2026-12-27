import type { CostumeCard } from '@alterwear/shared';
import { queryOptions, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useSession } from '@/entities/session/session';
import { api } from '@/shared/api/http';

export const favoritesOptions = (userId: string | null) =>
  queryOptions({
    queryKey: ['me', userId, 'favorites'],
    queryFn: ({ signal }) => api<CostumeCard[]>('/me/favorites', { signal }),
    enabled: userId !== null,
  });

/** Серце змінюється одразу, а якщо сервер відмовив, повертається назад. */
export function useFavorite(costume: CostumeCard) {
  const { userId } = useSession();
  const queryClient = useQueryClient();
  const options = favoritesOptions(userId);
  const { data } = useQuery(options);
  const isFavorite = data?.some((item) => item.id === costume.id) ?? false;

  const toggle = useMutation({
    mutationFn: () => api<void>(`/me/favorites/${costume.id}`, { method: isFavorite ? 'DELETE' : 'PUT' }),
    onMutate: async () => {
      await queryClient.cancelQueries({ queryKey: options.queryKey });
      queryClient.setQueryData(options.queryKey, (list = []) =>
        isFavorite ? list.filter((item) => item.id !== costume.id) : [costume, ...list],
      );
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: options.queryKey }),
  });
  return { isFavorite, toggle: () => !toggle.isPending && toggle.mutate() };
}
