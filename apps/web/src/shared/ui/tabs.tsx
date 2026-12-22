import { useEffect, useRef } from 'react';
import { NavLink, useLocation } from 'react-router';

export function Tabs({ label, links }: { label: string; links: { to: string; label: string; end?: boolean }[] }) {
  const nav = useRef<HTMLElement>(null);
  const { pathname } = useLocation();
  // На телефоні вкладки гортаються вбік, тож показуємо відкриту. На ширшому екрані вони переходять на другий рядок.
  useEffect(() => {
    const active = nav.current?.querySelector<HTMLElement>('[aria-current=page]');
    if (active) nav.current!.scrollLeft = active.offsetLeft - (nav.current!.clientWidth - active.offsetWidth) / 2;
  }, [pathname]);

  return (
    <nav ref={nav} aria-label={label} className="tabs-fade relative mb-8 flex gap-1 overflow-x-auto border-b border-line [scrollbar-width:none] sm:flex-wrap sm:overflow-visible print:hidden">
      {links.map((link) => (
        <NavLink
          key={link.to}
          to={link.to}
          end={link.end}
          className="border-b-3 border-transparent px-3 py-3 font-semibold whitespace-nowrap text-muted transition hover:text-ink aria-[current=page]:border-accent aria-[current=page]:text-ink sm:px-4"
        >
          {link.label}
        </NavLink>
      ))}
    </nav>
  );
}
