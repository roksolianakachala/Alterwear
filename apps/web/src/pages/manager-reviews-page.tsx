import { REVIEW_STATUSES, type ModeratedReview, type ReviewStatus } from '@alterwear/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router';
import { managerKey } from '@/entities/booking/manager-queries';
import { Stars } from '@/entities/costume/rating';
import { api } from '@/shared/api/http';
import { formatDate } from '@/shared/lib/format';
import { usePageTitle } from '@/shared/lib/use-page-title';
import { useUrlState } from '@/shared/lib/use-url-state';
import { Button } from '@/shared/ui/button';
import { Message } from '@/shared/ui/message';

const labels: Record<ReviewStatus, string> = { pending: 'Чекають перевірки', published: 'На сайті', rejected: 'Відхилені' };

export function ManagerReviewsPage() {
  usePageTitle('Кабінет: відгуки');
  const { params, update } = useUrlState();
  const status = REVIEW_STATUSES.find((item) => item === params.get('status')) ?? 'pending';
  const queryClient = useQueryClient();
  const { data, error, refetch } = useQuery({
    queryKey: [...managerKey, 'reviews', status],
    queryFn: ({ signal }) => api<ModeratedReview[]>(`/manager/reviews?status=${status}`, { signal }),
    staleTime: 0,
  });
  const moderate = useMutation({
    mutationFn: ({ id, next }: { id: number; next: ReviewStatus }) =>
      api<void>(`/manager/reviews/${id}`, { method: 'PATCH', body: { status: next } }),
    onSettled: () => {
      for (const queryKey of [[...managerKey, 'reviews'], ['reviews'], ['costumes'], ['costume']]) {
        void queryClient.invalidateQueries({ queryKey });
      }
    },
  });

  return (
    <>
      <h1 className="text-5xl">Відгуки</h1>
      <div className="mt-5 flex flex-wrap gap-2">
        {REVIEW_STATUSES.map((item) => (
          <button
            key={item}
            type="button"
            aria-pressed={item === status}
            onClick={() => update({ status: item === 'pending' ? '' : item })}
            className="min-h-11 rounded-full border border-line bg-surface px-4 font-semibold aria-pressed:bg-ink aria-pressed:text-ground"
          >
            {labels[item]}
          </button>
        ))}
      </div>
      <div className="mt-6">
        {error ? (
          <Message title="Відгуки не завантажились" action={<Button onClick={() => refetch()}>Спробувати ще раз</Button>}>
            {error.message}
          </Message>
        ) : !data ? (
          <p role="status" className="text-muted">
            Завантажуємо…
          </p>
        ) : data.length === 0 ? (
          <Message title="Тут порожньо" />
        ) : (
          <ul className="divide-y divide-line rounded-3xl bg-surface px-5">
            {data.map((review) => (
              <li key={review.id} className="grid gap-3 py-5 md:grid-cols-[1fr_auto] md:items-center">
                <div>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                    <strong>{review.author}</strong>
                    <Stars value={review.rating} />
                    <span className="text-sm text-muted">{formatDate(review.date)}</span>
                  </div>
                  <p className="mt-1 text-sm text-muted">
                    <Link to={`/costumes/${review.costume.id}`} className="underline">
                      {review.costume.title}
                    </Link>
                    {', '}
                    <Link to={`/manager/bookings/${review.bookingId}`} className="underline">
                      бронь №{review.bookingId}
                    </Link>
                  </p>
                  {review.text && <p className="mt-2 whitespace-pre-line">{review.text}</p>}
                </div>
                <div className="flex flex-wrap gap-3">
                  {status !== 'published' && (
                    <Button disabled={moderate.isPending} onClick={() => moderate.mutate({ id: review.id, next: 'published' })}>
                      Опублікувати
                    </Button>
                  )}
                  {status !== 'rejected' && (
                    <Button
                      variant="secondary"
                      disabled={moderate.isPending}
                      onClick={() => moderate.mutate({ id: review.id, next: 'rejected' })}
                    >
                      {status === 'published' ? 'Прибрати із сайту' : 'Відхилити'}
                    </Button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
        {moderate.isError && (
          <p role="alert" className="mt-3 text-accent">
            {moderate.error.message}
          </p>
        )}
      </div>
    </>
  );
}
