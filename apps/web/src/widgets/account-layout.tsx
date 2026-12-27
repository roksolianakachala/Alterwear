import { useQuery } from '@tanstack/react-query';
import { Outlet } from 'react-router';
import { useSession } from '@/entities/session/session';
import { isInProgress, ordersOptions } from '@/entities/tailoring/tailoring';
import { Tabs } from '@/shared/ui/tabs';

const links = [
  { to: '/bookings', label: 'Бронювання' },
  { to: '/orders', label: 'Пошиття' },
  { to: '/favorites', label: 'Обране' },
  { to: '/looks', label: 'Мої образи' },
  { to: '/measurements', label: 'Мірки' },
  { to: '/notifications', label: 'Сповіщення' },
  { to: '/account', label: 'Мої дані' },
];

export function AccountLayout() {
  const { userId } = useSession();
  const orders = useQuery({ ...ordersOptions(userId), enabled: userId !== null });
  const count = orders.data?.filter(isInProgress).length;
  return (
    <div className="mt-4">
      <Tabs label="Мій кабінет" links={links.map((link) => (link.to === '/orders' ? { ...link, count } : link))} />
      <Outlet />
    </div>
  );
}
