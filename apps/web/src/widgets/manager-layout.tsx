import { Outlet } from 'react-router';
import { useProfile } from '@/entities/session/session';
import { Tabs } from '@/shared/ui/tabs';

const managerLinks = [
  { to: '/manager', label: 'Огляд', end: true },
  { to: '/manager/exceptions', label: 'Винятки' },
  { to: '/manager/bookings', label: 'Бронювання' },
  { to: '/manager/orders', label: 'Пошиття' },
  { to: '/manager/calendar', label: 'Календар' },
  { to: '/manager/items', label: 'Склад' },
  { to: '/manager/cash', label: 'Каса' },
  { to: '/manager/reviews', label: 'Відгуки' },
  { to: '/manager/analytics', label: 'Аналітика' },
];
const adminLinks = [
  { to: '/manager/costumes', label: 'Костюми' },
  { to: '/manager/references', label: 'Довідники' },
  { to: '/manager/discounts', label: 'Знижки' },
  { to: '/manager/rules', label: 'Правила' },
  { to: '/manager/users', label: 'Користувачі' },
  { to: '/manager/log', label: 'Журнал' },
];

export function ManagerLayout() {
  const isAdmin = useProfile().data?.role === 'admin';
  return (
    <div data-calm className="mt-4">
      <Tabs label="Кабінет прокату" links={isAdmin ? [...managerLinks, ...adminLinks] : managerLinks} />
      <Outlet />
    </div>
  );
}
