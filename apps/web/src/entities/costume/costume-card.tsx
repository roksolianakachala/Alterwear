import { colorHex, type CostumeCard as Costume } from '@alterwear/shared';
import { Link } from 'react-router';
import { formatPrice } from '@/shared/lib/format';
import { FavoriteButton } from './favorite-button';
import { usePictureOf } from './models';
import { NoPhoto } from './no-photo';
import { RatingLine } from './rating';

/** Дитячих розмірів багато, тому показуємо лише межі зросту. */
function sizesText({ audience, sizes, pairId }: Costume): string {
  if (audience === 'child') return `Для дитини, зріст ${sizes[0]!.split('-')[0]}–${sizes.at(-1)!.split('-')[1]} см`;
  const list = sizes.join(', ');
  return pairId === null ? `Розміри: ${list}` : `Розміри: ${list} та дитячі`;
}

export function CostumeCard({ costume }: { costume: Costume }) {
  const pictureOf = usePictureOf();
  return (
    <article className="tilt-area group relative">
      <div className="tilt relative">
        <div className="panel relative overflow-hidden">
          {costume.imageUrl ? (
            <img
              src={pictureOf(costume.imageUrl)}
              alt=""
              loading="lazy"
              className="stage aspect-5/6 w-full object-cover transition duration-500 group-hover:scale-105 motion-reduce:transition-none"
            />
          ) : (
            <NoPhoto className="aspect-5/6 w-full" />
          )}
          <span className="pointer-events-none absolute inset-0 bg-[radial-gradient(14rem_circle_at_var(--x)_var(--y),#ffd9a83d,transparent)] mix-blend-screen" />
        </div>
        <p className="tag absolute -bottom-3 left-3 text-sm group-hover:animate-[swing_0.9s_ease-in-out] motion-reduce:animate-none sm:text-base">
          <span className="font-bold">{formatPrice(costume.dailyPrice)}</span>
          <span className="max-sm:sr-only"> за добу</span>
        </p>
      </div>
      <h3 className="mt-5 font-display text-[1.7rem] leading-[1.05] sm:text-4xl">
        <Link to={`/costumes/${costume.id}`} className="after:absolute after:inset-0 after:rounded-3xl">
          {costume.title}
        </Link>
      </h3>
      {costume.colors.length > 0 && (
        <ul aria-label="Кольори" className="mt-2 flex flex-wrap gap-1.5">
          {costume.colors.map((color) => (
            <li
              key={color}
              title={color}
              className="size-3.5 rounded-full border border-ink/25"
              style={{ background: colorHex(color) }}
            >
              <span className="sr-only">{color}</span>
            </li>
          ))}
        </ul>
      )}
      <RatingLine rating={costume.rating} count={costume.reviewCount} />
      <p className="mt-0.5 text-sm text-muted">
        {costume.sizes.length > 0 ? sizesText(costume) : 'Зараз немає повного комплекту'}
      </p>
      <FavoriteButton costume={costume} className="absolute top-2 right-2 z-1 sm:top-3 sm:right-3" />
    </article>
  );
}
