import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router';
import { catalogOptions } from '@/entities/costume/queries';

const linkClass = 'flex min-h-11 min-w-0 items-center gap-2 font-semibold text-muted transition hover:text-ink';

/** Перехід до сусіднього костюма, не повертаючись у каталог. По колу. */
export function CostumeNav({ costumeId }: { costumeId: number }) {
  const costumes = useQuery(catalogOptions('pageSize=48')).data?.items ?? [];
  const index = costumes.findIndex(({ id }) => id === costumeId);
  const previous = costumes.at(index - 1);
  const next = costumes[(index + 1) % costumes.length];
  if (index < 0 || !previous || !next || costumes.length < 2) return <div className="mt-2 min-h-11" />;
  return (
    <nav aria-label="Інші костюми" className="mt-2 flex justify-between gap-6">
      <Link to={`/costumes/${previous.id}`} rel="prev" className={linkClass}>
        <span aria-hidden="true">←</span>
        <span className="truncate">{previous.title}</span>
      </Link>
      <Link to={`/costumes/${next.id}`} rel="next" className={`${linkClass} text-right`}>
        <span className="truncate">{next.title}</span>
        <span aria-hidden="true">→</span>
      </Link>
    </nav>
  );
}
