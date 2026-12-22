import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router';
import { bookingsOptions } from '@/entities/booking/queries';
import { pictureOf } from '@/entities/costume/models';
import { StatusBadge } from '@/entities/booking/status-badge';
import { useSession } from '@/entities/session/session';
import { formatPeriod, formatPrice } from '@/shared/lib/format';
import { usePageTitle } from '@/shared/lib/use-page-title';
import { Button, buttonClass } from '@/shared/ui/button';
import { Message } from '@/shared/ui/message';

export function BookingsPage() {
  usePageTitle('Мої бронювання');
  const { userId } = useSession();
  const { data: bookings, error, refetch } = useQuery(bookingsOptions(userId));

  return (
    <div className="mx-auto mt-6 max-w-3xl">
      <h1 className="mb-8 text-5xl sm:text-6xl">Мої бронювання</h1>
      {error ? (
        <Message title="Список не завантажився" action={<Button onClick={() => refetch()}>Спробувати ще раз</Button>}>
          {error.message}
        </Message>
      ) : !bookings ? (
        <p role="status" className="text-muted">
          Завантажуємо…
        </p>
      ) : bookings.length === 0 ? (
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
        <ul className="divide-y divide-line border-y border-line">
          {bookings.map((booking) => (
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
          ))}
        </ul>
      )}
    </div>
  );
}
