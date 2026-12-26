import { PICKUP_ADDRESS, type BookingStatus } from '@alterwear/shared';

export type BookingFacts = {
  id: number;
  customerId: string;
  customer: string;
  costume: string;
  startDate: string;
  endDate: string;
  refund: number | null;
};
export type Message = { to: 'client' | 'managers'; title: string; body: string; link?: string };
export type OutboxEvent = {
  type: string;
  payload: {
    bookingId: number;
    status?: string;
    previous?: string;
    changedBy?: string | null;
    kind?: string;
    answer?: string;
    costume?: string;
    link?: string;
    reason?: string;
    cancelFee?: number;
    text?: string;
    item?: string;
  };
};

const longDate = new Intl.DateTimeFormat('uk-UA', { day: 'numeric', month: 'long', timeZone: 'UTC' });
export const dayText = (date: string) => longDate.format(new Date(date));
export const moneyText = (kopecks: number) => `${Math.round(kopecks / 100).toLocaleString('uk-UA')} грн`;

/** Що й кому сказати про подію. null означає, що сповіщення не потрібне. */
export function messageFor({ type, payload }: OutboxEvent, booking: BookingFacts): Message | null {
  const { costume, customer } = booking;
  const client = (title: string, body: string): Message => ({ to: 'client', title, body });
  const managers = (title: string, body: string): Message => ({ to: 'managers', title, body });
  const about = `${customer}, «${costume}»`;

  switch (type) {
    case 'booking.status_changed': {
      const byClient = payload.changedBy === booking.customerId;
      // Резерв, який клієнт скасував до підтвердження, менеджер навіть не бачив.
      if (byClient && payload.status === 'cancelled' && payload.previous === 'hold') return null;
      const withReason = (text: string) => (payload.reason ? `${text} ${payload.reason}.` : text);
      const fee = payload.cancelFee ? ` Плата за скасування: ${moneyText(payload.cancelFee)}.` : '';
      const texts: Partial<Record<BookingStatus, Message | null>> = {
        pending: client(
          'Бронь перевіряємо',
          `${withReason(`«${costume}» закріплено за вами.`)} Напишемо, щойно все буде готово.`,
        ),
        confirmed: client(
          'Бронь підтверджено',
          `«${costume}» чекатиме на вас ${dayText(booking.startDate)}. Адреса: ${PICKUP_ADDRESS}.`,
        ),
        rejected: client(
          'Бронь відхилено',
          `${withReason(`Прокат не зможе видати «${costume}».`)} Спробуйте інші дати або інший костюм.`,
        ),
        cancelled: byClient ? null : client('Бронь скасовано', `${withReason(`Бронь костюма «${costume}» скасовано.`)}${fee}`),
        issued: client('Костюм у вас', `Гарного свята! «${costume}» поверніть до ${dayText(booking.endDate)}.`),
        returned: client(
          'Костюм повернено',
          `Застава до повернення: ${moneyText(booking.refund ?? 0)}. Розкажіть, як вам «${costume}».`,
        ),
        expired: client('Час резерву минув', `«${costume}» знову вільний для всіх. Його можна забронювати ще раз.`),
      };
      return texts[payload.status as BookingStatus] ?? null;
    }
    case 'replacement.proposed':
      return client(
        'Пропонуємо заміну речі',
        `Одну з речей костюма «${costume}» пропонують замінити. Погодьтеся або відмовтеся.`,
      );
    case 'alternative.offered':
      return {
        ...client(
          'Радимо інший костюм',
          `Замість «${costume}» на ваші дати вільний «${payload.costume}». Якщо він вам до душі, забронюйте його, а попередню бронь скасуйте.`,
        ),
        link: payload.link,
      };
    case 'replacement.done':
      return client('Замінили річ на таку саму', `${payload.item} для «${costume}»: видамо іншу, такого ж кольору й розміру.`);
    case 'exception.raised':
      return managers('Потрібне ваше рішення', `${about}. ${payload.text}`);
    case 'request.decided': {
      const answer = payload.answer ? ` ${payload.answer}` : '';
      if (payload.status === 'accepted')
        return client('Оренду продовжено', `«${costume}» поверніть до ${dayText(booking.endDate)}.${answer}`);
      return client(
        payload.kind === 'extension' ? 'Продовжити оренду не вийде' : 'Замінити річ не вийде',
        answer.trim() || `Прокат відхилив прохання щодо костюма «${costume}».`,
      );
    }
    default:
      return null;
  }
}

export type ReminderKind = 'issue' | 'return' | 'overdue';

export function reminderFor(kind: ReminderKind, { costume, startDate, endDate }: BookingFacts): Message {
  const texts = {
    issue: { title: 'Скоро свято', body: `${dayText(startDate)} заберіть «${costume}» у прокаті. Адреса: ${PICKUP_ADDRESS}.` },
    return: {
      title: 'Час повертати костюм',
      body: `«${costume}» чекаємо до ${dayText(endDate)} включно. Адреса: ${PICKUP_ADDRESS}.`,
    },
    overdue: {
      title: 'Ви запізнюєтеся з поверненням',
      body: `«${costume}» мали повернути ${dayText(endDate)}. Зв’яжіться з прокатом.`,
    },
  };
  return { to: 'client', ...texts[kind] };
}
