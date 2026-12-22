import { lazy, Suspense } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link, useParams, useSearchParams } from 'react-router';
import { FavoriteButton } from '@/entities/costume/favorite-button';
import { modelOf, pictureOf } from '@/entities/costume/models';
import { costumeOptions } from '@/entities/costume/queries';
import { RatingLine } from '@/entities/costume/rating';
import { BookingForm } from '@/features/booking/booking-form';
import { CostumeReviews } from '@/features/reviews/costume-reviews';
import { SmartFit } from '@/features/smart-fit/smart-fit';
import { ApiError } from '@/shared/api/http';
import { formatPrice } from '@/shared/lib/format';
import { usePageTitle } from '@/shared/lib/use-page-title';
import { Button, buttonClass } from '@/shared/ui/button';
import { Message } from '@/shared/ui/message';

const CostumeModel = lazy(() => import('@/widgets/showroom/costume-model'));

/** Вибрані розмір і дати переходять у конструктор. */
function lookParams(costumeId: number, params: URLSearchParams) {
  const next = new URLSearchParams({ costume: String(costumeId) });
  for (const key of ['size', 'from', 'to']) {
    const value = params.get(key);
    if (value) next.set(key, value);
  }
  return next;
}

export function CostumePage() {
  const { id = '' } = useParams();
  const [params, setParams] = useSearchParams();
  const { data: costume, error, refetch } = useQuery(costumeOptions(id));
  usePageTitle(costume?.title);

  if (error) {
    const isMissing = error instanceof ApiError && (error.status === 404 || error.status === 400);
    return isMissing ? (
      <Message
        title="Такого костюма немає"
        action={
          <Link to="/catalog" className={buttonClass()}>
            До каталогу
          </Link>
        }
      >
        Можливо, його прибрали з прокату.
      </Message>
    ) : (
      <Message title="Сторінка не завантажилась" action={<Button onClick={() => refetch()}>Спробувати ще раз</Button>}>
        {error.message}
      </Message>
    );
  }
  if (!costume)
    return <div role="status" aria-label="Завантажуємо костюм" className="mt-4 h-[36rem] animate-pulse rounded-3xl bg-line" />;

  const [image] = costume.images;
  const model = modelOf(image?.url);
  const picture = image && (
    <div className={`relative aspect-5/6 max-h-[78svh] w-full overflow-hidden rounded-3xl ${model ? 'bg-ground' : 'stage'}`}>
      <img src={pictureOf(image.url)} alt={image.alt} className="absolute left-1/2 h-full max-w-none -translate-x-1/2" />
    </div>
  );
  return (
    <article className="mt-4 grid items-start gap-8 lg:grid-cols-2 lg:gap-14">
      <div className="lg:sticky lg:top-6">
        {model ? (
          <Suspense fallback={picture}>
            <CostumeModel key={model} name={model}>
              {picture}
            </CostumeModel>
          </Suspense>
        ) : (
          picture
        )}
      </div>
      <div>
        <ul className="flex flex-wrap gap-x-4 gap-y-1">
          {costume.themes.map((theme) => (
            <li key={theme.slug}>
              <Link to={`/catalog?theme=${theme.slug}`} className="font-semibold text-accent hover:underline">
                {theme.name}
              </Link>
            </li>
          ))}
        </ul>
        <div className="mt-3 flex items-start justify-between gap-4">
          <h1 className="text-5xl sm:text-6xl">{costume.title}</h1>
          <FavoriteButton costume={costume} className="shrink-0 border border-line" />
        </div>
        <RatingLine rating={costume.rating} count={costume.reviewCount} />
        <p className="mt-4 max-w-prose text-lg text-muted">{costume.description}</p>

        <dl className="mt-7 flex flex-wrap gap-x-12 gap-y-4 border-y border-line py-5">
          <div>
            <dt className="text-sm text-muted">Оренда за добу</dt>
            <dd className="text-2xl font-bold">{formatPrice(costume.dailyPrice)}</dd>
          </div>
          <div>
            <dt className="text-sm text-muted">Застава, повертається</dt>
            <dd className="text-2xl font-bold">{formatPrice(costume.deposit)}</dd>
          </div>
          <div>
            <dt className="text-sm text-muted">Розміри комплекту</dt>
            <dd className="text-2xl font-bold">{costume.sizes.join(', ') || 'немає'}</dd>
          </div>
        </dl>

        <BookingForm key={costume.id} costume={costume} />

        <SmartFit
          costumeId={costume.id}
          onPick={(size) => {
            const next = new URLSearchParams(params);
            next.set('size', size);
            setParams(next, { replace: true, preventScrollReset: true });
          }}
        />

        <h2 className="mt-10 text-3xl">Що входить</h2>
        <ul className="mt-3 divide-y divide-line">
          {costume.components.map((component) => (
            <li key={component.name} className="flex flex-wrap items-baseline justify-between gap-x-4 py-3">
              <span className="font-semibold">
                {component.name}
                {!component.required && <span className="font-normal text-muted"> за бажанням</span>}
              </span>
              <span className="text-muted">{component.colors.join(', ')}</span>
            </li>
          ))}
        </ul>
        <Link to={`/constructor?${lookParams(costume.id, params)}`} className={buttonClass('secondary')}>
          Змінити кольори й деталі
        </Link>

        <h2 className="mt-10 text-3xl">Умови прокату</h2>
        <p className="mt-3 max-w-prose text-muted">{costume.rentalTerms}</p>

        <CostumeReviews costumeId={costume.id} />
      </div>
    </article>
  );
}
