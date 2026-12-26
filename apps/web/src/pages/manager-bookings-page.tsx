import { BOOKING_TABS, kyivDate, type BookingTab, type ManagerBooking } from '@alterwear/shared';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router';
import { managerBookingsOptions } from '@/entities/booking/manager-queries';
import { StatusBadge } from '@/entities/booking/status-badge';
import { formatPeriod, formatPrice, plural } from '@/shared/lib/format';
import { usePageTitle } from '@/shared/lib/use-page-title';
import { useUrlState } from '@/shared/lib/use-url-state';
import { Button } from '@/shared/ui/button';
import { Message } from '@/shared/ui/message';
import { Pager } from '@/shared/ui/pager';
import { SearchBox } from '@/shared/ui/search-box';

const tabLabels: Record<BookingTab, string> = {
  pending: 'Потребують рішення',
  confirmed: 'До видачі',
  issued: 'На руках',
  closed: 'Завершені',
};
const emptyTexts: Record<BookingTab, string> = {
  pending: 'Усі броні підтверджено автоматично',
  confirmed: 'Видавати нічого не треба',
  issued: 'Усі костюми на місці',
  closed: 'Завершених броней ще немає',
};
const tabs = Object.keys(BOOKING_TABS) as BookingTab[];

export function ManagerBookingsPage() {
  usePageTitle('Кабінет: бронювання');
  const { params, update } = useUrlState();
  const tab = tabs.find((item) => item === params.get('tab')) ?? 'confirmed';
  const q = params.get('q') ?? '';
  const { data, error, refetch } = useQuery(managerBookingsOptions(params.toString()));

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-5xl">Бронювання</h1>
        <SearchBox
          key={q}
          label="Пошук броні"
          placeholder="Номер чи клієнт"
          value={q}
          onSearch={(value) => update({ q: value })}
        />
      </div>
      <div className="mt-6 flex flex-wrap gap-2">
        {tabs.map((item) => (
          <button
            key={item}
            type="button"
            aria-pressed={item === tab}
            onClick={() => update({ tab: item })}
            className="min-h-11 chip px-5"
          >
            {tabLabels[item]}
            {data && item !== 'closed' && data.counts[item]! > 0 && <span className="ml-2 opacity-70">{data.counts[item]}</span>}
          </button>
        ))}
      </div>
      <div className="mt-6">
        {error ? (
          <Message title="Список не завантажився" action={<Button onClick={() => refetch()}>Спробувати ще раз</Button>}>
            {error.message}
          </Message>
        ) : !data ? (
          <p role="status" className="text-muted">
            Завантажуємо…
          </p>
        ) : data.items.length === 0 ? (
          <Message title={q ? 'Нічого не знайдено' : emptyTexts[tab]} />
        ) : (
          <>
            <ul className="divide-y divide-line panel px-5">
              {data.items.map((booking) => (
                <BookingRow key={booking.id} booking={booking} />
              ))}
            </ul>
            <Pager {...data} onChange={(page) => update({ page: String(page) })} />
          </>
        )}
      </div>
    </>
  );
}

function BookingRow({ booking }: { booking: ManagerBooking }) {
  const { id, costume, customer, status, startDate, endDate, totalPrice, daysOverdue, problems, replacements, requests } =
    booking;
  const today = kyivDate();
  const isWaiting = replacements.some((replacement) => replacement.status === 'pending');
  const notes = [
    daysOverdue > 0 && `Запізнення: ${plural(daysOverdue, 'день', 'дні', 'днів')}`,
    problems.length > 0 && 'Потрібна заміна речі',
    requests.some((request) => request.status === 'pending') && 'Прохання від клієнта',
  ].filter(Boolean);
  return (
    <li className="relative grid gap-x-6 gap-y-2 py-4 sm:grid-cols-[1fr_12rem_auto] sm:items-center">
      <div className="min-w-0">
        <Link to={`/manager/bookings/${id}`} className="font-bold after:absolute after:inset-0">
          №{id} · {costume.title}
        </Link>
        <p className="truncate text-muted">{customer.fullName ?? customer.email}</p>
        {booking.family && (
          <p className="text-muted">
            Родина «{booking.family.title}», {plural(booking.family.bookings.length, 'костюм', 'костюми', 'костюмів')}
          </p>
        )}
        {notes.map((note) => (
          <p key={String(note)} className="font-semibold text-accent">
            {note}
          </p>
        ))}
        {isWaiting && <p className="text-muted">Клієнт розглядає заміну</p>}
      </div>
      <div>
        <p>{formatPeriod(startDate, endDate)}</p>
        {status === 'confirmed' && startDate <= today && (
          <p className="font-semibold">{today <= endDate ? 'Можна видавати' : 'Не забрали вчасно'}</p>
        )}
        <p className="text-muted">{formatPrice(totalPrice)}</p>
      </div>
      <div>
        <StatusBadge status={status} />
      </div>
    </li>
  );
}
