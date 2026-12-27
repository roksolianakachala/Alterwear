import type { CostumeCard } from '@alterwear/shared';
import { useMutation, useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Link } from 'react-router';
import { managerKey } from '@/entities/booking/manager-queries';
import { usePictureOf } from '@/entities/costume/models';
import { api } from '@/shared/api/http';
import { formatPrice } from '@/shared/lib/format';
import { Button } from '@/shared/ui/button';

/** Костюми на заміну всьому комплекту: клієнт отримає сповіщення з готовими датами й розміром. */
export function Alternatives({ bookingId }: { bookingId: number }) {
  const pictureOf = usePictureOf();
  const [isOpen, setIsOpen] = useState(false);
  const path = `/bookings/${bookingId}/alternatives`;
  const { data, error } = useQuery({
    queryKey: [...managerKey, 'alternatives', bookingId],
    queryFn: ({ signal }) => api<CostumeCard[]>(path, { signal }),
    enabled: isOpen,
    staleTime: 0,
  });
  const [offered, setOffered] = useState<ReadonlySet<number>>(new Set());
  const offer = useMutation({
    mutationFn: (costumeId: number) => api<void>(path, { method: 'POST', body: { costumeId } }),
    onSuccess: (_, costumeId) => setOffered((ids) => new Set([...ids, costumeId])),
  });

  return (
    <section className="mt-8">
      <h2 className="text-xl font-sans font-bold">Інший костюм</h2>
      {!isOpen ? (
        <>
          <p className="mt-1 mb-3 text-muted">
            Якщо комплект не вийде зібрати, запропонуйте клієнтові те, що вільне на його дати.
          </p>
          <Button variant="secondary" onClick={() => setIsOpen(true)}>
            Показати вільні костюми
          </Button>
        </>
      ) : error ? (
        <p role="alert" className="mt-2 text-accent">
          {error.message}
        </p>
      ) : !data ? (
        <p role="status" className="mt-2 text-muted">
          Шукаємо…
        </p>
      ) : data.length === 0 ? (
        <p className="mt-2 text-muted">На ці дати немає іншого повного комплекту в розмірі клієнта.</p>
      ) : (
        <ul className="mt-3 divide-y divide-line border-y border-line">
          {data.map((costume) => (
            <li key={costume.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-3">
              {costume.imageUrl && (
                <img src={pictureOf(costume.imageUrl)} alt="" className="stage aspect-5/6 w-14 rounded-xl object-cover" />
              )}
              <div className="min-w-40 flex-1">
                <Link to={`/costumes/${costume.id}`} className="font-semibold underline">
                  {costume.title}
                </Link>
                <p className="text-sm text-muted">
                  {formatPrice(costume.dailyPrice)} за добу · {costume.themes.map(({ name }) => name).join(', ')}
                </p>
              </div>
              {offered.has(costume.id) ? (
                <p role="status" className="flex min-h-11 items-center text-muted">
                  Надіслано клієнтові
                </p>
              ) : (
                <button
                  type="button"
                  disabled={offer.isPending}
                  onClick={() => offer.mutate(costume.id)}
                  className="min-h-11 font-semibold text-accent hover:underline"
                >
                  Запропонувати
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
      {offer.isError && (
        <p role="alert" className="mt-2 text-accent">
          {offer.error.message}
        </p>
      )}
    </section>
  );
}
