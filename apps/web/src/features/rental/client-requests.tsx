import { newClientRequestSchema, type Booking, type ClientRequest, type ExtensionOptions } from '@alterwear/shared';
import { useMutation, useQuery } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { useSession } from '@/entities/session/session';
import { api } from '@/shared/api/http';
import { formatDate, formatPrice } from '@/shared/lib/format';
import { Button } from '@/shared/ui/button';
import { Field, inputClass } from '@/shared/ui/field';

type Props = { booking: Booking; onUpdated: (booking: Booking) => void };

const statusTexts = {
  pending: 'чекає на відповідь менеджера',
  accepted: 'погоджено',
  declined: 'відхилено',
  cancelled: 'відкликано',
};
const describe = ({ kind, endDate, extraPrice, itemId }: ClientRequest, booking: Booking) =>
  kind === 'extension'
    ? `Продовжити до ${formatDate(endDate!)}, доплата ${formatPrice(extraPrice!)}`
    : `Замінити річ: ${booking.items.find((item) => item.id === itemId)?.name.toLowerCase() ?? 'з комплекту'}`;

/** Продовження оренди й заміна речі: клієнт просить, менеджер вирішує. */
export function ClientRequests({ booking, onUpdated }: Props) {
  const [form, setForm] = useState<ClientRequest['kind'] | null>(null);
  const cancel = useMutation({
    mutationFn: (id: number) => api<Booking>(`/requests/${id}`, { method: 'PATCH', body: { status: 'cancelled' } }),
    onSuccess: onUpdated,
  });
  const { status, requests } = booking;
  const isWaiting = (kind: ClientRequest['kind']) => requests.some((item) => item.kind === kind && item.status === 'pending');
  const canExtend = (status === 'confirmed' || status === 'issued') && !isWaiting('extension');
  const canReplace = (status === 'pending' || status === 'confirmed') && !isWaiting('replacement');
  if (requests.length === 0 && !canExtend && !canReplace) return null;
  const done = (updated: Booking) => {
    setForm(null);
    onUpdated(updated);
  };

  return (
    <section className="mt-8">
      {requests.length > 0 && (
        <ul className="mb-4 space-y-3">
          {requests.map((request) => (
            <li key={request.id} className="rounded-2xl bg-surface p-4">
              <p className="font-semibold">{describe(request, booking)}</p>
              <p className="text-muted">
                {statusTexts[request.status]}
                {request.answer && `: ${request.answer}`}
              </p>
              {request.status === 'pending' && (
                <button
                  type="button"
                  className="min-h-11 font-semibold text-accent hover:underline"
                  disabled={cancel.isPending}
                  onClick={() => cancel.mutate(request.id)}
                >
                  Відкликати прохання
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
      {cancel.isError && (
        <p role="alert" className="mb-3 text-accent">
          {cancel.error.message}
        </p>
      )}
      {form === 'extension' && canExtend ? (
        <ExtensionForm booking={booking} onDone={done} onClose={() => setForm(null)} />
      ) : form === 'replacement' && canReplace ? (
        <ReplacementRequestForm booking={booking} onDone={done} onClose={() => setForm(null)} />
      ) : (
        <div className="flex flex-wrap gap-3">
          {canExtend && (
            <Button variant="secondary" onClick={() => setForm('extension')}>
              Продовжити оренду
            </Button>
          )}
          {canReplace && (
            <Button variant="secondary" onClick={() => setForm('replacement')}>
              Попросити заміну речі
            </Button>
          )}
        </div>
      )}
    </section>
  );
}

type FormProps = { booking: Booking; onDone: (booking: Booking) => void; onClose: () => void };

function useSend(bookingId: number, onDone: FormProps['onDone']) {
  const [invalid, setInvalid] = useState<string>();
  const send = useMutation({
    mutationFn: (body: object) => api<Booking>(`/bookings/${bookingId}/requests`, { method: 'POST', body }),
    onSuccess: onDone,
  });
  const submit = (body: object) => (event: FormEvent) => {
    event.preventDefault();
    const parsed = newClientRequestSchema.safeParse(body);
    setInvalid(parsed.error?.issues[0]?.message);
    if (parsed.success) send.mutate(parsed.data);
  };
  return { submit, isPending: send.isPending, error: invalid ?? send.error?.message };
}

function FormFooter({ error, isPending, onClose }: { error?: string; isPending: boolean; onClose: () => void }) {
  return (
    <>
      {error && (
        <p role="alert" className="text-accent">
          {error}
        </p>
      )}
      <div className="flex flex-wrap gap-3">
        <Button type="submit" disabled={isPending}>
          Надіслати менеджеру
        </Button>
        <Button variant="secondary" onClick={onClose}>
          Закрити
        </Button>
      </div>
    </>
  );
}

const formClass = 'space-y-4 rounded-3xl bg-surface p-5 sm:p-7';

function ExtensionForm({ booking, onDone, onClose }: FormProps) {
  const { userId } = useSession();
  const [endDate, setEndDate] = useState('');
  const { submit, isPending, error } = useSend(booking.id, onDone);
  const options = useQuery({
    queryKey: ['me', userId, 'bookings', String(booking.id), 'extension'],
    queryFn: ({ signal }) => api<ExtensionOptions>(`/bookings/${booking.id}/extension`, { signal }),
    staleTime: 0,
  });
  if (options.isPending) return <p className="text-muted">Дивимося, до якого дня костюм вільний…</p>;
  if (options.isError || options.data.length === 0) {
    return (
      <div className={formClass}>
        <p>
          {options.error?.message ?? 'Продовжити не вийде: далі ці речі заброньовані або досягнуто найдовшого строку оренди.'}
        </p>
        <Button variant="secondary" onClick={onClose}>
          Закрити
        </Button>
      </div>
    );
  }
  return (
    <form className={formClass} onSubmit={submit({ kind: 'extension', endDate })}>
      <label className="block">
        <span className="mb-1.5 block text-sm font-semibold">Повернути до</span>
        <select className={inputClass} value={endDate} onChange={(event) => setEndDate(event.target.value)}>
          <option value="">Виберіть день</option>
          {options.data.map((option) => (
            <option key={option.endDate} value={option.endDate}>
              {formatDate(option.endDate)}, доплата {formatPrice(option.extraPrice)}
            </option>
          ))}
        </select>
      </label>
      <FormFooter error={error} isPending={isPending} onClose={onClose} />
    </form>
  );
}

function ReplacementRequestForm({ booking, onDone, onClose }: FormProps) {
  const [itemId, setItemId] = useState<number>();
  const [comment, setComment] = useState('');
  const { submit, isPending, error } = useSend(booking.id, onDone);
  return (
    <form className={formClass} onSubmit={submit({ kind: 'replacement', itemId, comment })}>
      <fieldset>
        <legend className="mb-1 text-sm font-semibold">Що замінити</legend>
        {booking.items.map((item) => (
          <label key={item.id} className="flex min-h-11 cursor-pointer items-center gap-3">
            <input
              type="radio"
              name="item"
              className="size-5 shrink-0 accent-accent"
              checked={itemId === item.id}
              onChange={() => setItemId(item.id)}
            />
            {item.name}
          </label>
        ))}
      </fieldset>
      <Field
        label="Що не так або чого хочеться"
        placeholder="Наприклад, інший колір чи більший розмір"
        maxLength={300}
        value={comment}
        onChange={(event) => setComment(event.target.value)}
      />
      <FormFooter error={error} isPending={isPending} onClose={onClose} />
    </form>
  );
}
