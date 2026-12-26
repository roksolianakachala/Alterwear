import { Outlet } from 'react-router';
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
  return (
    <div className="mt-4">
      <Tabs label="Мій кабінет" links={links} />
      <Outlet />
    </div>
  );
}
