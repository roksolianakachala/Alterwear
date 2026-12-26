import type { CostumeCard as Costume } from '@alterwear/shared';
import { Link } from 'react-router';
import { formatPrice } from '@/shared/lib/format';
import { FavoriteButton } from './favorite-button';
import { pictureOf } from './models';
import { NoPhoto } from './no-photo';
import { RatingLine } from './rating';

export function CostumeCard({ costume }: { costume: Costume }) {
  return (
    <article className="group relative">
      <div className="overflow-hidden rounded-3xl bg-line">
        {costume.imageUrl ? (
          <img
            src={pictureOf(costume.imageUrl)}
            alt=""
            loading="lazy"
            className="stage aspect-5/6 w-full object-cover transition duration-500 group-hover:scale-[1.03] motion-reduce:transition-none"
          />
        ) : (
          <NoPhoto className="aspect-5/6 w-full" />
        )}
      </div>
      <h3 className="mt-3 font-display text-[1.7rem] leading-[1.05] sm:text-4xl">
        <Link to={`/costumes/${costume.id}`} className="after:absolute after:inset-0 after:rounded-3xl">
          {costume.title}
        </Link>
      </h3>
      <p className="mt-1">
        <span className="font-semibold">{formatPrice(costume.dailyPrice)}</span>
        <span className="text-muted"> за добу</span>
      </p>
      <RatingLine rating={costume.rating} count={costume.reviewCount} />
      <p className="mt-0.5 text-sm text-muted">
        {costume.sizes.length > 0 ? `Розміри: ${costume.sizes.join(', ')}` : 'Зараз немає повного комплекту'}
      </p>
      <FavoriteButton costume={costume} className="absolute top-2 right-2 z-1 sm:top-3 sm:right-3" />
    </article>
  );
}
