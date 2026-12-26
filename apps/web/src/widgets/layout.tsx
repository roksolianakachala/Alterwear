import { CONTACTS, hasRole, PICKUP_ADDRESS } from '@alterwear/shared';
import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router';
import { Bell } from '@/entities/notification/bell';
import { useProfile, useSession } from '@/entities/session/session';
import { supabase } from '@/shared/api/supabase';
import { buttonClass } from '@/shared/ui/button';
import { LanguageSwitch } from './language-switch';
import { ThemeSwitch } from './theme-switch';

// На телефоні й планшеті це рядки меню, на ноутбуці кнопки в шапці.
const linkClass =
  'rounded-lg px-4 py-3 text-left text-lg font-semibold transition hover:bg-ink/10 aria-[current=page]:bg-ink/10 lg:rounded-full lg:px-2 lg:py-2.5 lg:text-base lg:whitespace-nowrap xl:px-4';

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
      {profile.data && hasRole(profile.data.role, 'manager') && (
        <NavLink to="/manager" className={linkClass}>
          {profile.data.role === 'admin' ? 'Прокат' : 'Менеджер'}
        </NavLink>
      )}
      <NavLink to="/bookings" className={linkClass} title={profile.data?.email}>
        Мій кабінет
      </NavLink>
      <button type="button" className={linkClass} onClick={() => supabase?.auth.signOut()}>
        Вийти
      </button>
    </>
  );
}

export function Layout() {
  const { pathname } = useLocation();
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);

  return (
    <div className="flex min-h-dvh flex-col overflow-x-clip @container">
      <a href="#main" className="sr-only focus:not-sr-only focus:p-3">
        Перейти до вмісту
      </a>
      <header
        // На головній шапка лежить просто на темній сцені.
        data-theme={pathname === '/' ? 'dark' : undefined}
        className="relative print:hidden z-10 mx-auto flex w-full max-w-7xl items-center justify-between gap-x-4 px-4 py-4 sm:px-6"
      >
        <Link to="/" className="flex items-center gap-2.5 font-display text-4xl leading-none">
          <img src="/favicon.svg" alt="" width="36" height="36" />
          Alterwear
        </Link>
        {/* order: на ноутбуці дзвіночок стоїть після меню, на телефоні перед кнопкою. */}
        <div className="ml-auto lg:order-last lg:-ml-3">
          <Bell />
        </div>
        <button
          type="button"
          aria-expanded={isMenuOpen}
          aria-controls="menu"
          onClick={() => setIsMenuOpen(!isMenuOpen)}
          className="min-h-11 rounded-lg border border-line bg-ground/70 px-4 font-semibold lg:hidden"
        >
          {isMenuOpen ? 'Закрити' : 'Меню'}
        </button>
        <nav
          id="menu"
          aria-label="Головне меню"
          onClick={() => setIsMenuOpen(false)}
          className={`absolute inset-x-4 top-full flex-col rounded-2xl border border-line bg-surface p-2 shadow-2xl sm:left-auto sm:w-72 lg:static lg:ml-auto lg:flex lg:w-auto lg:flex-row lg:items-center lg:border-0 lg:bg-transparent lg:p-0 lg:shadow-none ${isMenuOpen ? 'flex' : 'hidden'}`}
        >
          <NavLink to="/catalog" className={linkClass}>
            Каталог
          </NavLink>
          <NavLink to="/matching" className={linkClass}>
            Підбір
          </NavLink>
          <NavLink to="/constructor" className={linkClass}>
            Конструктор
          </NavLink>
          <NavLink to="/tailoring" className={linkClass}>
            Свій костюм
          </NavLink>
          <AccountLinks />
          <LanguageSwitch className={`${linkClass} xl:px-2.5`} />
          <ThemeSwitch className={`${linkClass} flex items-center gap-3 xl:px-2.5`} />
        </nav>
      </header>
      <main id="main" className="mx-auto w-full max-w-7xl flex-1 px-4 pb-20 sm:px-6">
        <Outlet />
      </main>
      <footer className="print:hidden border-t border-line">
        <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
          <p className="font-display text-4xl leading-none">Alterwear</p>
          <p className="mt-1 text-muted">Одяг для вашого другого «я»</p>
          <div className="mt-5 flex flex-wrap items-center gap-x-8 gap-y-3">
            <Link to="/contacts" className={buttonClass('secondary')}>
              Зв’язатися з нами
            </Link>
            <p className="text-muted">
              {PICKUP_ADDRESS}
              <br />
              {CONTACTS.phone}
            </p>
          </div>
          <Link to="/privacy" className="mt-2 inline-flex min-h-11 items-center text-muted underline hover:text-ink">
            Політика конфіденційності
          </Link>
        </div>
      </footer>
    </div>
  );
}
