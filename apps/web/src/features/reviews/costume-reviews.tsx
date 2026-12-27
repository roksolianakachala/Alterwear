import type { Review } from '@alterwear/shared';
import { useQuery } from '@tanstack/react-query';
import { Stars } from '@/entities/costume/rating';
import { api } from '@/shared/api/http';
import { formatDate } from '@/shared/lib/format';

export function CostumeReviews({ costumeId }: { costumeId: number }) {
  const { data: reviews } = useQuery({
    queryKey: ['reviews', costumeId],
    queryFn: ({ signal }) => api<Review[]>(`/costumes/${costumeId}/reviews`, { signal }),
  });
  if (!reviews) return null;
  return (
    <section className="mt-10">
      <h2 className="text-3xl">Відгуки</h2>
      {reviews.length === 0 ? (
        <p className="mt-3 text-muted">Ще ніхто не написав. Після оренди ви зможете бути першими.</p>
      ) : (
        <ul className="mt-3 divide-y divide-line">
          {reviews.map((review) => (
            <li key={review.id} className="py-4">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <strong>{review.author}</strong>
                <Stars value={review.rating} />
                <span className="text-sm text-muted">{formatDate(review.date)}</span>
              </div>
              {review.text && <p className="mt-2 whitespace-pre-line">{review.text}</p>}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
