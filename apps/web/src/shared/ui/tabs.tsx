import { NavLink } from 'react-router';

export function Tabs({ label, links }: { label: string; links: { to: string; label: string }[] }) {
  return (
    <nav aria-label={label} className="mb-8 flex gap-1 overflow-x-auto border-b border-line">
      {links.map((link) => (
        <NavLink
          key={link.to}
          to={link.to}
          className="border-b-3 border-transparent px-3 py-3 font-semibold whitespace-nowrap text-muted transition hover:text-ink aria-[current=page]:border-accent aria-[current=page]:text-ink sm:px-4"
        >
          {link.label}
        </NavLink>
      ))}
    </nav>
  );
}
