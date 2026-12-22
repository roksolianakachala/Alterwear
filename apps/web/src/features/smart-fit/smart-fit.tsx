import type { CostumeFit } from '@alterwear/shared';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router';
import { SizeTable } from '@/entities/costume/size-table';
import { useSession } from '@/entities/session/session';
import { api } from '@/shared/api/http';

/** Порівнює мірки клієнта з розмірами цього костюма й радить найкращий. */
export function SmartFit({ costumeId, onPick }: { costumeId: number; onPick: (size: string) => void }) {
  const { userId } = useSession();
  const { data: fit } = useQuery({
    queryKey: ['me', userId, 'fit', costumeId],
    queryFn: ({ signal }) => api<CostumeFit>(`/costumes/${costumeId}/fit`, { signal }),
    enabled: userId !== null,
    staleTime: 0,
  });

  return (
    <section className="mt-10">
      <h2 className="text-3xl">Ваш розмір</h2>
      {!fit?.hasMeasurements ? (
        <p className="mt-3 text-muted">
          <Link to="/measurements" className="font-semibold text-ink underline">
            Вкажіть свої мірки
          </Link>
          , і ми порадимо розмір та попередимо, де може тиснути.
        </p>
      ) : (
        <>
          <p className="mt-3 text-lg">
            {fit.recommended ? (
              <>
                Радимо <strong className="text-accent">{fit.recommended}</strong>
              </>
            ) : (
              'Жоден із розмірів не підійде за вашими мірками. Спробуйте інший костюм.'
            )}
          </p>
          <ul className="mt-3 space-y-3">
            {fit.sizes.map(({ size, percent, isWearable, notes }) => (
              <li key={size} className="grid grid-cols-[2.75rem_1fr] gap-x-3">
                <button
                  type="button"
                  aria-label={`Вибрати розмір ${size}`}
                  onClick={() => onPick(size)}
                  className={`size-11 rounded-full border font-semibold transition hover:border-ink ${size === fit.recommended ? 'border-accent text-accent' : 'border-line'}`}
                >
                  {size}
                </button>
                <div className="min-w-0">
                  <div className="flex items-center gap-3">
                    <div className="h-2 flex-1 overflow-hidden rounded-full bg-line">
                      <div
                        className={`h-full rounded-full ${isWearable ? 'bg-accent' : 'bg-muted/50'}`}
                        style={{ width: `${percent}%` }}
                      />
                    </div>
                    <span className="w-28 text-right text-sm text-muted">{isWearable ? `${percent}%` : 'не підійде'}</span>
                  </div>
                  <p className="mt-1 text-sm text-muted">{notes.length > 0 ? notes.join('. ') : 'Усі мірки в межах розміру'}</p>
                </div>
              </li>
            ))}
          </ul>
          <Link to="/measurements" className="mt-3 inline-block text-sm text-muted underline">
            Змінити мірки
          </Link>
        </>
      )}
      <details className="mt-4">
        <summary className="min-h-11 cursor-pointer py-2 font-semibold">Таблиця розмірів</summary>
        <SizeTable marked={fit?.recommended} />
      </details>
    </section>
  );
}
