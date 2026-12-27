import {
  kyivDate,
  newClientRequestSchema,
  type Booking,
  type ClientRequest,
  type ExtensionOptions,
  type ReplacementOption,
} from '@alterwear/shared';
import { useMutation, useQuery } from '@tanstack/react-query';
import { useState, type FormEvent, type ReactNode } from 'react';
import { useRules } from '@/entities/rules/rules';
import { describeItem } from '@/entities/booking/item-text';
import { useSession } from '@/entities/session/session';
import { api } from '@/shared/api/http';
import { formatDate, formatPrice, plural } from '@/shared/lib/format';
import { useFormCheck } from '@/shared/lib/use-form-check';
import { Button } from '@/shared/ui/button';
import { Field, SelectField } from '@/shared/ui/field';
import { priceDiffText } from './replacement-decision';

type Props = { booking: Booking; onUpdated: (booking: Booking) => void };

const statusTexts = {
  pending: 'розглядає працівник прокату',
  accepted: 'погоджено',
  declined: 'відхилено',
  cancelled: 'відкликано',
};
const describe = ({ kind, endDate, extraPrice, itemId }: ClientRequest, booking: Booking) =>
  kind === 'extension'
    ? `Продовжити до ${formatDate(endDate!)}, доплата ${formatPrice(extraPrice!)}`
    : `Замінити річ: ${booking.items.find((item) => item.id === itemId)?.name.toLowerCase() ?? 'з комплекту'}`;

/** Продовження оренди й заміна речі: звичайні випадки система погоджує одразу. */
export function ClientRequests({ booking, onUpdated }: Props) {
  const [form, setForm] = useState<ClientRequest['kind'] | null>(null);
  const cancel = useMutation({
    mutationFn: (id: number) => api<Booking>(`/requests/${id}`, { method: 'PATCH', body: { status: 'cancelled' } }),
    onSuccess: onUpdated,
  });
  const { status, requests } = booking;
  const isWaiting = (kind: ClientRequest['kind']) => requests.some((item) => item.kind === kind && item.status === 'pending');
  const canExtend = (status === 'confirmed' || status === 'issued') && booking.endDate >= kyivDate() && !isWaiting('extension');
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
            <li key={request.id} className="panel p-4">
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
              Замінити річ
            </Button>
          )}
        </div>
      )}
    </section>
  );
}

type FormProps = { booking: Booking; onDone: (booking: Booking) => void; onClose: () => void };

function useSend(bookingId: number, onDone: FormProps['onDone'], body: object) {
  const check = useFormCheck(newClientRequestSchema, body);
  const send = useMutation({
    mutationFn: (body: object) => api<Booking>(`/bookings/${bookingId}/requests`, { method: 'POST', body }),
    onSuccess: onDone,
  });
  const submit = (event: FormEvent<HTMLFormElement>) => {
    const request = check.submit(event);
    if (request) send.mutate(request);
  };
  return { submit, onBlur: check.onBlur, errors: check.errors, isPending: send.isPending, error: send.error?.message };
}

function FormFooter({
  action,
  error,
  isPending,
  onClose,
}: {
  action: string;
  error?: string;
  isPending: boolean;
  onClose: () => void;
}) {
  return (
    <>
      {error && (
        <p role="alert" className="text-accent">
          {error}
        </p>
      )}
      <div className="flex flex-wrap gap-3">
        <Button type="submit" disabled={isPending}>
          {isPending ? 'Перевіряємо…' : action}
        </Button>
        <Button variant="secondary" onClick={onClose}>
          Закрити
        </Button>
      </div>
    </>
  );
}

const formClass = 'space-y-4 panel p-5 sm:p-7';

function ExtensionForm({ booking, onDone, onClose }: FormProps) {
  const { userId } = useSession();
  const { autoExtendDays } = useRules();
  const [endDate, setEndDate] = useState('');
  const { submit, onBlur, errors, isPending, error } = useSend(booking.id, onDone, { kind: 'extension', endDate });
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
    <form className={formClass} onSubmit={submit} onBlur={onBlur} noValidate>
      <SelectField label="Повернути до" name="endDate" error={errors.endDate} value={endDate} onChange={setEndDate}>
        <option value="">Виберіть день</option>
        {options.data.map((option) => (
          <option key={option.endDate} value={option.endDate}>
            {formatDate(option.endDate)}, доплата {formatPrice(option.extraPrice)}
          </option>
        ))}
      </SelectField>
      {options.data.length > autoExtendDays && (
        <p className="text-sm text-muted">
          До {plural(autoExtendDays, 'доби', 'діб', 'діб')} погоджуємо одразу, довше розглядає працівник прокату.
        </p>
      )}
      <FormFooter action="Продовжити" error={error} isPending={isPending} onClose={onClose} />
    </form>
  );
}

/** Клієнт вибирає річ із вільних, і система міняє її одразу. Коли потрібної немає, прохання йде працівнику. */
function ReplacementRequestForm({ booking, onDone, onClose }: FormProps) {
  const { userId } = useSession();
  const [itemId, setItemId] = useState<number>();
  const [newItemId, setNewItemId] = useState<number>();
  const [comment, setComment] = useState('');
  const options = useQuery({
    queryKey: ['me', userId, 'bookings', String(booking.id), 'replacements', itemId],
    queryFn: ({ signal }) => api<ReplacementOption[]>(`/bookings/${booking.id}/items/${itemId}/replacements`, { signal }),
    enabled: itemId !== undefined,
    staleTime: 0,
  });
  const chosen = options.data?.find(({ id }) => id === newItemId);
  const { submit, onBlur, errors, isPending, error } = useSend(booking.id, onDone, {
    kind: 'replacement',
    itemId,
    newItemId: chosen?.id,
    comment,
  });
  return (
    <form className={formClass} onSubmit={submit} onBlur={onBlur} noValidate>
      <fieldset>
        <legend className="mb-1 text-sm font-semibold">Що замінити</legend>
        {booking.items.map((item) => (
          <Choice
            key={item.id}
            name="item"
            checked={itemId === item.id}
            onChange={() => {
              setItemId(item.id);
              setNewItemId(undefined);
            }}
          >
            {item.name}
          </Choice>
        ))}
      </fieldset>
      {itemId !== undefined && (
        <fieldset>
          <legend className="mb-1 text-sm font-semibold">На що</legend>
          {options.isPending && <p className="text-muted">Шукаємо вільні речі, які пасують…</p>}
          {options.isError && <p className="text-accent">{options.error.message}</p>}
          {options.data?.map((option) => (
            <Choice key={option.id} name="newItem" checked={newItemId === option.id} onChange={() => setNewItemId(option.id)}>
              {describeItem(option)}
              {!option.isSameSize && <span className="text-accent"> · інший розмір</span>}
              <span className="block text-sm text-muted">{priceDiffText(option.priceDiff)}</span>
            </Choice>
          ))}
          {options.data && (
            <Choice name="newItem" checked={newItemId === undefined} onChange={() => setNewItemId(undefined)}>
              {options.data.length > 0 ? 'Потрібної тут немає' : 'Вільної заміни зараз немає, запитати прокат'}
            </Choice>
          )}
        </fieldset>
      )}
      {itemId !== undefined && options.data && !chosen && (
        <Field
          label="Що не так або чого хочеться"
          placeholder="Наприклад, інший колір чи більший розмір"
          name="comment"
          error={errors.comment}
          maxLength={300}
          value={comment}
          onChange={(event) => setComment(event.target.value)}
        />
      )}
      {errors.itemId && (
        <p role="alert" className="text-sm text-accent">
          {errors.itemId}
        </p>
      )}
      <FormFooter action={chosen ? 'Замінити' : 'Надіслати прохання'} error={error} isPending={isPending} onClose={onClose} />
    </form>
  );
}

type ChoiceProps = { name: string; checked: boolean; onChange: () => void; children: ReactNode };
const Choice = ({ name, checked, onChange, children }: ChoiceProps) => (
  <label className="flex min-h-11 cursor-pointer items-center gap-3 py-1">
    <input type="radio" name={name} className="size-5 shrink-0 accent-accent" checked={checked} onChange={onChange} />
    <span>{children}</span>
  </label>
);
