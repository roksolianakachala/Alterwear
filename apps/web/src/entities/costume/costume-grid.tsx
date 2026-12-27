import type { CostumeCard as Costume } from '@alterwear/shared';
import { CostumeCard } from './costume-card';

const gridClass = 'grid grid-cols-2 gap-x-4 gap-y-8 sm:gap-x-6 lg:grid-cols-3';

export function CostumeGrid({ costumes, className = gridClass }: { costumes: Costume[]; className?: string }) {
  return (
    <ul className={className}>
      {costumes.map((costume) => (
        <li key={costume.id}>
          <CostumeCard costume={costume} />
        </li>
      ))}
    </ul>
  );
}

export function CostumeGridSkeleton({ count = 6, className = gridClass }: { count?: number; className?: string }) {
  return (
    <div className={className} aria-label="Завантажуємо костюми" role="status">
      {Array.from({ length: count }, (_, index) => (
        <div key={index} className="animate-pulse motion-reduce:animate-none">
          <div className="aspect-5/6 rounded-3xl bg-line" />
          <div className="mt-3 h-5 w-3/4 rounded bg-line" />
          <div className="mt-2 h-4 w-1/2 rounded bg-line" />
        </div>
      ))}
    </div>
  );
}
