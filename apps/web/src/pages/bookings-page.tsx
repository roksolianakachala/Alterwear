import type { Booking } from '@alterwear/shared';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router';
import { bookingsOptions } from '@/entities/booking/queries';
import { usePictureOf } from '@/entities/costume/models';
import { StatusBadge } from '@/entities/booking/status-badge';
import { useSession } from '@/entities/session/session';
import { OrderList } from '@/entities/tailoring/order-list';
import { isInProgress, ordersOptions } from '@/entities/tailoring/tailoring';
import { formatPeriod, formatPrice, plural } from '@/shared/lib/format';
import { usePageTitle } from '@/shared/lib/use-page-title';
import { Button, buttonClass } from '@/shared/ui/button';
import { Message } from '@/shared/ui/message';

/** Сімейне замовлення в списку один рядок, скільки б людей у ньому не було. */
const groupsOf = (bookings: Booking[]) => [
  ...Map.groupBy(bookings, ({ id, family }) => (family ? `family-${family.id}` : id)).values(),
];

const isActive = ({ status }: Booking) => ['hold', 'pending', 'confirmed', 'issued'].includes(status);

/** Поки костюм шиють, його показує замовлення, інакше він був би в кабінеті двічі. */
const isBeingSewn = (booking: Booking) => isActive(booking) && booking.tailoring !== null && isInProgress(booking.tailoring);

export function BookingsPage() {
  usePageTitle('Мої бронювання');
  const { userId } = useSession();
  const { data: bookings, error, refetch } = useQuery(bookingsOptions(userId));
  const orders = useQuery(ordersOptions(userId)).data?.filter(isInProgress) ?? [];

  return (
    <div className="max-w-3xl">
      <h1 className="mb-8 text-5xl sm:text-6xl">Мої бронювання</h1>
      {orders.length > 0 && (
        <section className="mb-10">
          <h2 className="mb-3 text-3xl">Шиємо для вас</h2>
          <OrderList orders={orders} path="/orders" />
        </section>
      )}
      {error ? (
        <Message title="Список не завантажився" action={<Button onClick={() => refetch()}>Спробувати ще раз</Button>}>
          {error.message}
        </Message>
      ) : !bookings ? (
        <p role="status" className="text-muted">
          Завантажуємо…
        </p>
      ) : bookings.length === 0 && orders.length > 0 ? null : bookings.length === 0 ? (
        <Message
          title="Бронювань ще немає"
          action={
            <Link to="/catalog" className={buttonClass()}>
              До каталогу
            </Link>
          }
        >
          Виберіть костюм і дати, а тут з’явиться ваша бронь.
        </Message>
      ) : (
        <>
          <BookingList
            title="Зараз"
            bookings={bookings.filter((booking) => isActive(booking) && !isBeingSewn(booking))}
            empty={orders.length > 0 ? undefined : 'Активних броней немає'}
          />
          <BookingList title="Історія" bookings={bookings.filter((booking) => !isActive(booking))} />
        </>
      )}
    </div>
  );
}

function BookingList({ title, bookings, empty }: { title: string; bookings: Booking[]; empty?: string }) {
  const pictureOf = usePictureOf();
  if (bookings.length === 0 && !empty) return null;
  return (
    <section className="mb-10">
      <h2 className="mb-3 text-3xl">{title}</h2>
      {bookings.length === 0 ? (
        <p className="text-muted">{empty}</p>
      ) : (
        <ul className="divide-y divide-line border-y border-line">
          {groupsOf(bookings).map((group) => {
            const [booking] = group as [Booking, ...Booking[]];
            if (booking.family)
              return (
                <FamilyRow
                  key={`family-${booking.family.id}`}
                  family={booking.family}
                  bookings={group.toSorted((a, b) => a.id - b.id)}
                />
              );
            return (
              <li key={booking.id} className="relative flex items-center gap-4 py-4 sm:gap-6">
                {booking.costume.imageUrl && (
                  <img
                    src={pictureOf(booking.costume.imageUrl)}
                    alt=""
                    className="stage aspect-5/6 object-cover w-16 rounded-xl sm:w-20"
                  />
                )}
                <div className="min-w-0 flex-1">
                  <Link to={`/bookings/${booking.id}`} className="text-lg font-bold after:absolute after:inset-0">
                    {booking.costume.title}
                  </Link>
                  <p className="mt-0.5 mb-2 text-muted">
                    {formatPeriod(booking.startDate, booking.endDate)}
                    {booking.size && `, розмір ${booking.size}`}
                  </p>
                  <StatusBadge status={booking.status} />
                  {booking.replacements.some((replacement) => replacement.status === 'pending') && (
                    <p className="mt-2 font-semibold text-accent">Менеджер пропонує заміну</p>
                  )}
                </div>
                <p className="self-start pt-0.5 font-semibold">{formatPrice(booking.totalPrice)}</p>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

function FamilyRow({ family, bookings }: { family: NonNullable<Booking['family']>; bookings: Booking[] }) {
  const pictureOf = usePictureOf();
  const { startDate, endDate } = bookings[0]!;
  return (
    <li className="relative py-4">
      <div className="flex flex-wrap items-start justify-between gap-x-4">
        <div>
          <Link to={`/bookings/family/${family.id}`} className="text-lg font-bold after:absolute after:inset-0">
            {family.title}
          </Link>
          <p className="mt-0.5 text-muted">
            {formatPeriod(startDate, endDate)}, {plural(bookings.length, 'костюм', 'костюми', 'костюмів')}
          </p>
        </div>
        <p className="pt-0.5 font-semibold">{formatPrice(bookings.reduce((sum, { totalPrice }) => sum + totalPrice, 0))}</p>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        {bookings.map(
          ({ id, costume }) =>
            costume.imageUrl && (
              <img
                key={id}
                src={pictureOf(costume.imageUrl)}
                alt=""
                className="stage aspect-5/6 w-14 rounded-xl object-cover sm:w-16"
              />
            ),
        )}
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        {[...new Set(bookings.map(({ status }) => status))].map((status) => (
          <StatusBadge key={status} status={status} />
        ))}
      </div>
      {bookings.some(({ replacements }) => replacements.some(({ status }) => status === 'pending')) && (
        <p className="mt-2 font-semibold text-accent">Менеджер пропонує заміну</p>
      )}
    </li>
  );
}
