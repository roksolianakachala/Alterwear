import type { Booking, Replacement } from '@alterwear/shared';
import { useMutation } from '@tanstack/react-query';
import { describeItem } from '@/entities/booking/item-text';
import { api } from '@/shared/api/http';
import { formatPrice } from '@/shared/lib/format';
import { Button } from '@/shared/ui/button';

/** Скільки доведеться доплатити або скільки клієнт заощадить. */
export const priceDiffText = (diff: number) =>
  diff === 0
    ? 'Ціна броні не зміниться.'
    : diff > 0
      ? `Бронь подорожчає на ${formatPrice(diff)}.`
      : `Бронь подешевшає на ${formatPrice(-diff)}.`;

type Props = { replacement: Replacement; onDecided: (booking: Booking) => void; onError: () => void };

/** Клієнт бачить стару й нову річ поруч і вирішує сам. */
export function ReplacementDecision({ replacement, onDecided, onError }: Props) {
  const { id, reason, oldItem, newItem, priceDiff } = replacement;
  const decide = useMutation({
    mutationFn: (status: 'accepted' | 'declined') => api<Booking>(`/replacements/${id}`, { method: 'PATCH', body: { status } }),
    onSuccess: onDecided,
    onError,
  });
  return (
    <section className="mt-6 rounded-3xl border-2 border-accent bg-surface p-5 sm:p-7">
      <h2 className="text-3xl">Пропонуємо заміну речі</h2>
      <p className="mt-2 text-muted">{reason}</p>
      <dl className="mt-5 grid gap-3 sm:grid-cols-2">
        {[
          { label: 'Зараз', item: oldItem },
          { label: 'Пропонуємо', item: newItem },
        ].map(({ label, item }) => (
          <div key={label} className="rounded-2xl bg-ground p-4">
            <dt className="text-sm text-muted">{label}</dt>
            <dd>
              <span className="block font-semibold">{item.name}</span>
              {describeItem(item)}
            </dd>
          </div>
        ))}
      </dl>
      <p className="mt-4 text-sm text-muted">{priceDiffText(priceDiff)}</p>
      {decide.isError && (
        <p role="alert" className="mt-3 text-accent">
          {decide.error.message}
        </p>
      )}
      <div className="mt-5 flex flex-wrap gap-3">
        <Button disabled={decide.isPending} onClick={() => decide.mutate('accepted')}>
          Погодитися на заміну
        </Button>
        <Button variant="secondary" disabled={decide.isPending} onClick={() => decide.mutate('declined')}>
          Відмовитися
        </Button>
      </div>
    </section>
  );
}
