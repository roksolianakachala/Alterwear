import { resolutionSchema, type ExceptionKind, type RentalException } from '@alterwear/shared';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import { Checks } from '@/entities/booking/checks';
import { managerKey } from '@/entities/booking/manager-queries';
import { api } from '@/shared/api/http';
import { formatDate, formatDateTime } from '@/shared/lib/format';
import { useFormCheck } from '@/shared/lib/use-form-check';
import { Button } from '@/shared/ui/button';
import { Field } from '@/shared/ui/field';

const kinds: Record<ExceptionKind, string> = {
  confirmation: 'Підтвердження броні',
  replacement: 'Заміна речі',
  extension: 'Продовження оренди',
  overdue: 'Прострочене повернення',
  no_show: 'Костюм не забрали',
  sewing: 'Костюм ще шиється',
  failure: 'Збій під час опрацювання',
};

/** Випадки, які система передала людині. Більшість закриваються самі, щойно причина зникає. */
export function ExceptionList({ items }: { items: RentalException[] }) {
  return (
    <ul className="space-y-4">
      {items.map((item) => (
        <ExceptionCard key={item.id} item={item} />
      ))}
    </ul>
  );
}

function ExceptionCard({ item }: { item: RentalException }) {
  const [isClosing, setIsClosing] = useState(false);
  return (
    <li className={`panel border p-5 ${item.resolvedAt ? 'border-line' : 'border-accent/60'}`}>
      <p className="flex flex-wrap justify-between gap-x-4 text-sm text-muted">
        <span className="font-semibold text-accent">{kinds[item.kind]}</span>
        <time dateTime={item.createdAt}>{formatDateTime(item.createdAt)}</time>
      </p>
      <p className="mt-1 text-lg font-semibold">{item.text}</p>
      <p className="text-muted">
        Бронь №{item.bookingId}, {item.customer}. {item.costume}, видача {formatDate(item.startDate)}
      </p>
      <Checks checks={item.details} />
      {item.resolvedAt ? (
        <p className="mt-2">
          <span className="font-semibold">{item.resolvedBy ?? 'Система'}</span>, {formatDateTime(item.resolvedAt)}
          {item.resolution && `: ${item.resolution}`}
        </p>
      ) : isClosing ? (
        <ResolveForm id={item.id} onClose={() => setIsClosing(false)} />
      ) : (
        <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-1">
          <Link to={`/manager/bookings/${item.bookingId}`} className="flex min-h-11 items-center font-semibold underline">
            Відкрити бронь
          </Link>
          <button type="button" className="min-h-11 font-semibold text-accent hover:underline" onClick={() => setIsClosing(true)}>
            Вирішено інакше
          </button>
        </div>
      )}
    </li>
  );
}

function ResolveForm({ id, onClose }: { id: number; onClose: () => void }) {
  const queryClient = useQueryClient();
  const [resolution, setResolution] = useState('');
  const check = useFormCheck(resolutionSchema, { resolution });
  const resolve = useMutation({
    mutationFn: (body: object) => api<void>(`/manager/exceptions/${id}/resolve`, { method: 'POST', body }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: managerKey }),
  });
  const submit = (event: FormEvent<HTMLFormElement>) => {
    const body = check.submit(event);
    if (body) resolve.mutate(body);
  };
  return (
    <form onSubmit={submit} onBlur={check.onBlur} noValidate className="mt-4 max-w-xl space-y-3">
      <Field
        label="Що ви зробили"
        hint="Пояснення збережеться в журналі"
        maxLength={300}
        value={resolution}
        name="resolution"
        error={check.errors.resolution ?? resolve.error?.message}
        onChange={(event) => setResolution(event.target.value)}
      />
      <div className="flex flex-wrap gap-3">
        <Button type="submit" disabled={resolve.isPending}>
          Закрити випадок
        </Button>
        <Button variant="secondary" onClick={onClose}>
          Назад
        </Button>
      </div>
    </form>
  );
}
