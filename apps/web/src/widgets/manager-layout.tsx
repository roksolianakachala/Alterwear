import { NavLink, Outlet } from 'react-router';

const links = [
  { to: '/manager/bookings', label: 'Бронювання' },
  { to: '/manager/items', label: 'Склад' },
  { to: '/manager/analytics', label: 'Аналітика' },
];

export function ManagerLayout() {
  return (
    <div className="mt-4">
      <nav aria-label="Кабінет менеджера" className="mb-8 flex gap-1 overflow-x-auto border-b border-line">
        {links.map(({ to, label }) => (
          <NavLink
            key={to}
            to={to}
            className="border-b-3 border-transparent px-3 py-3 sm:px-4 font-semibold text-muted transition hover:text-ink aria-[current=page]:border-accent aria-[current=page]:text-ink"
          >
            {label}
          </NavLink>
        ))}
      </nav>
      <Outlet />
    </div>
  );
}
