import type { CostumeCard } from '@alterwear/shared';
import { useLocation, useNavigate } from 'react-router';
import { useSession } from '@/entities/session/session';
import { useFavorite } from './favorites';

export function FavoriteButton({ costume, className = '' }: { costume: CostumeCard; className?: string }) {
  const { status } = useSession();
  const { isFavorite, toggle } = useFavorite(costume);
  const { pathname, search } = useLocation();
  const navigate = useNavigate();
  return (
    <button
      type="button"
      data-theme="dark"
      aria-pressed={isFavorite}
      aria-label={`${isFavorite ? 'Прибрати з обраного' : 'Додати в обране'}: ${costume.title}`}
      onClick={() => (status === 'signed-in' ? toggle() : navigate(`/login?next=${encodeURIComponent(pathname + search)}`))}
      className={`grid size-11 place-items-center rounded-full bg-ground/60 text-ink transition hover:text-accent aria-pressed:text-accent ${className}`}
    >
      <svg
        viewBox="0 0 24 24"
        className="size-6"
        fill={isFavorite ? 'currentColor' : 'none'}
        stroke="currentColor"
        strokeWidth="1.8"
      >
        <path
          d="M12 20.5C5.5 16 3 12.6 3 9a4.8 4.8 0 0 1 9-2.4A4.8 4.8 0 0 1 21 9c0 3.600-2.500 7-9 11.500Z"
          strokeLinejoin="round"
        />
      </svg>
    </button>
  );
}
