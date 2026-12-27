import type { KitItem, ManagerBookingDetails, ReplacementOption } from '@alterwear/shared';
import { replacementRequestSchema } from '@alterwear/shared';
import { useMutation, useQuery } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { describeItem } from '@/entities/booking/item-text';
import { managerKey } from '@/entities/booking/manager-queries';
import { api } from '@/shared/api/http';
import { useFormCheck } from '@/shared/lib/use-form-check';
import { Button } from '@/shared/ui/button';
import { Field } from '@/shared/ui/field';
import { priceDiffText } from './replacement-decision';

type Props = { bookingId: number; item: KitItem; onDone: (booking: ManagerBookingDetails) => void; onCancel: () => void };

export function ReplacementForm({ bookingId, item, onDone, onCancel }: Props) {
  const [newItemId, setNewItemId] = useState<number>();
  const [reason, setReason] = useState('');
  const check = useFormCheck(replacementRequestSchema, { oldItemId: item.id, newItemId, reason });
  const error = check.errors.newItemId;
  const options = useQuery({
    queryKey: [...managerKey, 'replacements', bookingId, item.id],
    queryFn: ({ signal }) => api<ReplacementOption[]>(`/bookings/${bookingId}/items/${item.id}/replacements`, { signal }),
    staleTime: 0,
  });
  const propose = useMutation({
    mutationFn: (body: object) => api<ManagerBookingDetails>(`/bookings/${bookingId}/replacements`, { method: 'POST', body }),
    onSuccess: onDone,
    onError: () => void options.refetch(),
  });

  const submit = (event: FormEvent<HTMLFormElement>) => {
    const body = check.submit(event);
    if (body) propose.mutate(body);
  };

  return (
    <form onSubmit={submit} onBlur={check.onBlur} noValidate className="mt-3 rounded-2xl bg-ground p-4">
      <fieldset>
        <legend className="font-semibold">Вільні на ці дати</legend>
        {options.isPending && <p className="mt-2 text-muted">Шукаємо…</p>}
        {options.isError && <p className="mt-2 text-accent">{options.error.message}</p>}
        {options.data?.length === 0 && <p className="mt-2 text-muted">Вільних речей цього виду немає.</p>}
        {options.data?.map((option) => (
          <label key={option.id} className="flex min-h-11 cursor-pointer items-center gap-3 py-1">
            <input
              type="radio"
              name="newItem"
              className="size-5 shrink-0 accent-accent"
              checked={newItemId === option.id}
              onChange={() => setNewItemId(option.id)}
            />
            <span>
              {describeItem(option)}
              {!option.isSameSize && <span className="text-accent"> · інший розмір</span>}
              {option.priceDiff !== 0 && <span className="block text-sm text-muted">{priceDiffText(option.priceDiff)}</span>}
              {option.conflict && <span className="block text-sm text-muted">{option.conflict}</span>}
            </span>
          </label>
        ))}
      </fieldset>
      <div className="mt-3">
        <Field
          label="Причина для клієнта"
          placeholder="Наприклад, річ у ремонті"
          name="reason"
          error={check.errors.reason}
          maxLength={300}
          value={reason}
          onChange={(event) => setReason(event.target.value)}
        />
      </div>
      {(error ?? propose.error?.message) && (
        <p role="alert" className="mt-3 text-accent">
          {error ?? propose.error?.message}
        </p>
      )}
      <div className="mt-4 flex flex-wrap gap-3">
        <Button type="submit" disabled={propose.isPending || !options.data?.length}>
          Надіслати клієнту
        </Button>
        <Button variant="secondary" onClick={onCancel}>
          Закрити
        </Button>
      </div>
    </form>
  );
}
