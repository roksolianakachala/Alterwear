import { Navigate, Outlet, useLocation } from 'react-router';
import { useSession } from './session';

/** Лише зручність для користувача. Дані захищає сервер. */
export function RequireSession() {
  const { status } = useSession();
  const { pathname, search } = useLocation();
  if (status === 'loading') return <p className="py-20 text-center text-muted">Перевіряємо вхід…</p>;
  if (status === 'guest') return <Navigate to={`/login?next=${encodeURIComponent(pathname + search)}`} replace />;
  return <Outlet />;
}
