import type { ClientRequest, KitItem } from '@alterwear/shared';
import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import { api } from '@/shared/api/http';
import { formatDate, formatPrice } from '@/shared/lib/format';
import { Button } from '@/shared/ui/button';
import { Field } from '@/shared/ui/field';

type Props = { request: ClientRequest; items: KitItem[]; onReplace: (itemId: number) => void; onDecided: () => void };

/** Прохання клієнта в кабінеті менеджера. */
export function RequestDecision({ request, items, onReplace, onDecided }: Props) {
  const [answer, setAnswer] = useState('');
  const decide = useMutation({
    mutationFn: (status: 'accepted' | 'declined') =>
      api(`/requests/${request.id}`, { method: 'PATCH', body: { status, answer } }),
    onSettled: onDecided,
  });
  const isExtension = request.kind === 'extension';
  return (
    <section className="mt-5 rounded-3xl border-2 border-accent bg-surface p-5 sm:p-7">
      <h2 className="text-3xl">{isExtension ? 'Клієнт просить продовжити оренду' : 'Клієнт просить замінити річ'}</h2>
      <p className="mt-2 text-lg">
        {isExtension
          ? `До ${formatDate(request.endDate!)}, доплата ${formatPrice(request.extraPrice!)}`
          : items.find((item) => item.id === request.itemId)?.name}
      </p>
      {request.comment && <p className="text-muted">{request.comment}</p>}
      <div className="mt-4 max-w-md">
        <Field
          label="Відповідь клієнту, за бажанням"
          maxLength={300}
          value={answer}
          onChange={(event) => setAnswer(event.target.value)}
        />
      </div>
      {decide.isError && (
        <p role="alert" className="mt-3 text-accent">
          {decide.error.message}
        </p>
      )}
      <div className="mt-4 flex flex-wrap gap-3">
        {isExtension ? (
          <Button disabled={decide.isPending} onClick={() => decide.mutate('accepted')}>
            Продовжити
          </Button>
        ) : (
          <Button onClick={() => onReplace(request.itemId!)}>Підібрати заміну</Button>
        )}
        <Button variant="secondary" disabled={decide.isPending} onClick={() => decide.mutate('declined')}>
          Відмовити
        </Button>
      </div>
    </section>
  );
}
