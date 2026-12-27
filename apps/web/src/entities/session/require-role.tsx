import { hasRole, type Role } from '@alterwear/shared';
import { Outlet } from 'react-router';
import { Message } from '@/shared/ui/message';
import { useProfile } from './session';

const titles: Record<Role, string> = {
  client: 'Увійдіть, щоб побачити сторінку',
  manager: 'Сторінка лише для менеджера',
  admin: 'Сторінка лише для адміністратора',
};

/** Лише зручність для користувача. Дані захищає сервер. */
export function RequireRole({ role }: { role: Role }) {
  const profile = useProfile();
  if (profile.isPending) return <p className="py-20 text-center text-muted">Перевіряємо доступ…</p>;
  if (!profile.data || !hasRole(profile.data.role, role)) {
    return <Message title={titles[role]}>{profile.error?.message ?? 'Увійдіть з іншим акаунтом.'}</Message>;
  }
  return <Outlet />;
}
