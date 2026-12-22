import { Outlet } from 'react-router';
import { Tabs } from '@/shared/ui/tabs';

const links = [
  { to: '/manager/bookings', label: 'Бронювання' },
  { to: '/manager/items', label: 'Склад' },
  { to: '/manager/reviews', label: 'Відгуки' },
  { to: '/manager/analytics', label: 'Аналітика' },
];

export function ManagerLayout() {
  return (
    <div className="mt-4">
      <Tabs label="Кабінет менеджера" links={links} />
      <Outlet />
    </div>
  );
}
