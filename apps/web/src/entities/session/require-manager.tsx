import { Outlet } from 'react-router';
import { Message } from '@/shared/ui/message';
import { useProfile } from './session';

/** Лише зручність для користувача. Дані захищає сервер. */
export function RequireManager() {
  const profile = useProfile();
  if (profile.isPending) return <p className="py-20 text-center text-muted">Перевіряємо доступ…</p>;
  if (profile.data?.role !== 'manager') {
    return <Message title="Сторінка лише для менеджера">{profile.error?.message ?? 'Увійдіть з акаунтом менеджера.'}</Message>;
  }
  return <Outlet />;
}
