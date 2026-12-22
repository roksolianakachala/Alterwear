import { useEffect } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router';
import { useProfile, useSession } from '@/entities/session/session';
import { supabase } from '@/shared/api/supabase';

const linkClass = 'rounded-full px-3 py-2.5 font-semibold transition hover:bg-ink/10 aria-[current=page]:bg-ink/10 sm:px-4';

function AccountLinks() {
  const { status } = useSession();
  const profile = useProfile();
  if (status === 'loading') return null;
  if (status === 'guest') {
    return (
      <NavLink to="/login" className={linkClass}>
        Увійти
      </NavLink>
    );
  }
  return (
    <>
      {profile.data?.role === 'manager' && (
        <NavLink to="/manager" className={linkClass}>
          Кабінет
        </NavLink>
      )}
      <NavLink to="/bookings" className={linkClass}>
        Бронювання
      </NavLink>
      <NavLink to="/measurements" className={linkClass} title={profile.data?.email}>
        Мірки
      </NavLink>
      <button type="button" className={linkClass} onClick={() => supabase?.auth.signOut()}>
        Вийти
      </button>
    </>
  );
}

export function Layout() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);

  return (
    <div className="flex min-h-dvh flex-col overflow-x-clip @container">
      <a href="#main" className="sr-only focus:not-sr-only focus:p-3">
        Перейти до вмісту
      </a>
      <header className="relative z-10 mx-auto flex w-full max-w-7xl flex-wrap items-center justify-between gap-x-4 px-4 py-4 sm:px-6">
        <Link to="/" className="flex items-center gap-2.5 py-1 font-display text-lg font-bold">
          <img src="/favicon.svg" alt="" width="36" height="36" />
          Alterwear
        </Link>
        <nav aria-label="Головне меню" className="-mr-3 flex flex-wrap items-center text-sm sm:text-base">
          <NavLink to="/catalog" className={linkClass}>
            Каталог
          </NavLink>
          <NavLink to="/matching" className={linkClass}>
            Підбір
          </NavLink>
          <AccountLinks />
        </nav>
      </header>
      <main id="main" className="mx-auto w-full max-w-7xl flex-1 px-4 pb-20 sm:px-6">
        <Outlet />
      </main>
      <footer className="border-t border-line">
        <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
          <p className="font-display font-semibold">Alterwear</p>
          <p className="mt-1 text-muted">Одяг для вашого другого «я»</p>
        </div>
      </footer>
    </div>
  );
}
