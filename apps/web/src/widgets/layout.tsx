import { CONTACTS, hasRole, PICKUP_ADDRESS } from '@alterwear/shared';
import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router';
import { Bell } from '@/entities/notification/bell';
import { useProfile, useSession } from '@/entities/session/session';
import { supabase } from '@/shared/api/supabase';
import { useSpotlight } from '@/shared/lib/use-spotlight';
import { buttonClass } from '@/shared/ui/button';
import { LanguageSwitch } from './language-switch';
import { SideCurtains, StageCurtains } from './side-curtains';
import { ThemeSwitch } from './theme-switch';

// На телефоні й планшеті це рядки меню, на ноутбуці написи в шапці.
const linkClass =
  'flex items-center rounded-lg px-4 py-3 text-left text-lg font-semibold transition max-lg:hover:bg-ink/10 max-lg:aria-[current=page]:bg-ink/10 lamp max-lg:after:hidden lg:h-(--header) lg:px-1.5 lg:py-0 lg:text-[0.92rem] lg:whitespace-nowrap lg:hover:text-accent xl:px-3.5 xl:text-base';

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
  const isHome = pathname === '/';
  const [isScrolled, setIsScrolled] = useState(false);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  useSpotlight();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  useEffect(() => {
    const check = () => setIsScrolled(window.scrollY > 8);
    check();
    window.addEventListener('scroll', check, { passive: true });
    return () => window.removeEventListener('scroll', check);
  }, []);

  return (
    <>
      <SideCurtains />
      <div className="flex min-h-dvh flex-col overflow-x-clip @container">
        <a href="#main" className="sr-only focus:not-sr-only focus:p-3">
          Перейти до вмісту
        </a>
        <header
          data-scrolled={isScrolled || undefined}
          // Низькому екрану, як-от телефону боком, місце потрібніше за меню, тож там шапка їде разом зі сторінкою.
          className="cornice relative z-20 [@media(min-height:30rem)]:sticky [@media(min-height:30rem)]:top-0 print:hidden"
        >
          <div className="relative mx-auto flex h-(--header) max-w-7xl items-center justify-between gap-x-4 px-4 sm:px-6">
            <Link to="/" className="flex items-center gap-2.5 font-display text-4xl leading-none">
              <img src="/logo.svg" alt="" width="60" height="44" className="h-11 w-auto" />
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
              className="chip min-h-11 bg-transparent px-4 lg:hidden"
            >
              {isMenuOpen ? 'Закрити' : 'Меню'}
            </button>
            <nav
              id="menu"
              aria-label="Головне меню"
              onClick={() => setIsMenuOpen(false)}
              className={`absolute inset-x-2 top-full mt-1 flex-col rounded-3xl border border-line bg-surface p-2 shadow-2xl sm:right-4 sm:left-auto sm:w-72 lg:static lg:mt-0 lg:ml-auto lg:flex lg:w-auto lg:flex-row lg:items-center lg:border-0 lg:bg-transparent lg:p-0 lg:shadow-none ${isMenuOpen ? 'flex' : 'hidden'}`}
            >
              {/* Сімейні теми теж частина каталогу. */}
              <Link
                to="/catalog"
                aria-current={['/catalog', '/family'].includes(pathname) ? 'page' : undefined}
                className={linkClass}
              >
                Каталог
              </Link>
              <NavLink to="/constructor" className={linkClass}>
                Скласти образ
              </NavLink>
              <NavLink to="/tailoring" className={linkClass}>
                Пошити на замовлення
              </NavLink>
              <AccountLinks />
              <LanguageSwitch className={`${linkClass} xl:px-2.5`} />
              <ThemeSwitch className={`${linkClass} flex items-center gap-3 xl:px-2.5`} />
            </nav>
          </div>
        </header>
        <StageCurtains isHome={isHome} />
        <main id="main" className="mx-auto w-full max-w-7xl flex-1 px-4 pb-20 sm:px-6">
          <Outlet />
        </main>
        <footer data-theme="dark" className="curtain print:hidden">
          <div className="h-3 bg-linear-to-b from-[#e8bd6a] to-[#8d5a1c]" />
          <div className="mx-auto max-w-7xl px-4 pt-8 pb-4 sm:px-6">
            <div className="flex flex-wrap items-end justify-between gap-x-12 gap-y-8">
              <div>
                {/* Великий підпис лише на головній: на робочих сторінках він забирав би місце. */}
                <p
                  className={`font-display text-cream ${isHome ? 'text-[clamp(4.5rem,15cqw,11rem)] leading-[0.95]' : 'text-5xl leading-none sm:text-6xl'}`}
                >
                  Alterwear
                </p>
                <p className="mt-2 text-lg text-cream/90">Одяг для вашого другого «я»</p>
              </div>
              <div className="text-cream/90">
                <p>
                  {PICKUP_ADDRESS}
                  <br />
                  {CONTACTS.phone}
                </p>
                <Link to="/contacts" className={`${buttonClass('secondary')} mt-4`}>
                  Зв’язатися з нами
                </Link>
              </div>
            </div>
            <Link to="/privacy" className="mt-4 inline-flex min-h-11 items-center text-cream/90 underline hover:text-cream">
              Політика конфіденційності
            </Link>
          </div>
        </footer>
      </div>
    </>
  );
}
