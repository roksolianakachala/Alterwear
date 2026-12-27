import { useQuery } from '@tanstack/react-query';
import { NavLink } from 'react-router';
import { useSession } from '@/entities/session/session';
import { plural } from '@/shared/lib/format';
import { notificationsOptions } from './notifications';

export function Bell() {
  const { userId } = useSession();
  const { data } = useQuery(notificationsOptions(userId));
  if (userId === null) return null;
  const unread = data?.unread ?? 0;
  return (
    <NavLink
      to="/notifications"
      aria-label={unread > 0 ? `Сповіщення: ${plural(unread, 'нове', 'нові', 'нових')}` : 'Сповіщення'}
      className="relative grid size-11 place-items-center rounded-full transition hover:bg-ink/10 aria-[current=page]:bg-ink/10"
    >
      <svg
        viewBox="0 0 24 24"
        className="size-6"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M6 9.500a6 6 0 0 1 12 0c0 5 2 6.500 2 6.500H4s2-1.500 2-6.500ZM10 19.500a2.200 2.200 0 0 0 4 0" />
      </svg>
      {unread > 0 && (
        <span className="absolute top-0.5 right-0 min-w-5 rounded-full bg-accent px-1 text-center text-xs leading-5 font-bold text-ground">
          {unread > 99 ? '99+' : unread}
        </span>
      )}
    </NavLink>
  );
}
