import type { Audience } from '@alterwear/shared';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router';
import { FavoriteButton } from '@/entities/costume/favorite-button';
import { costumeOptions } from '@/entities/costume/queries';
import { RatingLine } from '@/entities/costume/rating';
import { decodeChoices, encodeChoices, mixLink } from '@/entities/look/looks';
import { BookingForm } from '@/features/booking/booking-form';
import { useCostumeLook } from '@/features/booking/use-costume-look';
import { SaveLook } from '@/features/look-builder/save-look';
import { CostumeReviews } from '@/features/reviews/costume-reviews';
import { SmartFit } from '@/features/smart-fit/smart-fit';
import { ApiError } from '@/shared/api/http';
import { formatPrice } from '@/shared/lib/format';
import { usePageTitle } from '@/shared/lib/use-page-title';
import { Button, buttonClass } from '@/shared/ui/button';
import { Message } from '@/shared/ui/message';
import { CostumeNav } from '@/widgets/costume-nav';
import { CostumeGallery } from '@/widgets/showroom/costume-gallery';

export function CostumePage() {
  const { id = '' } = useParams();
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const { data, error, refetch } = useQuery({
    ...costumeOptions(id),
    // Поки вантажиться версія для іншого віку, лишаємо попередню, щоб сторінка не блимала.
    placeholderData: (previous) => (previous?.pairId === Number(id) ? previous : undefined),
  });
  const costume = data;
  usePageTitle(costume?.title);
  const queryClient = useQueryClient();
  // Каталог показує один запис на костюм, а дитяча версія має власні речі, ціну й календар.
  const isChosen =
    costume !== undefined &&
    (costume.pairId === null || costume.audience === 'child' || params.has('size') || params.get('for') === 'adult');
  const audience = isChosen ? costume.audience : undefined;
  const look = useCostumeLook(costume, audience);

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

  const adultId = costume.audience === 'child' ? costume.pairId : costume.id;
  const chooseAudience = async (next: Audience) => {
    const search = new URLSearchParams(params);
    search.delete('size');
    search.set('for', next);
    const id = next === costume.audience ? costume.id : costume.pairId;
    if (id !== costume.id) {
      // Деталі обох версій ідуть в однаковому порядку, тому вибрані кольори переходять разом із гостем.
      const other = await queryClient.fetchQuery(costumeOptions(String(id))).catch(() => undefined);
      const choices = decodeChoices(params.get('parts') ?? '').flatMap(({ componentId, color }) => {
        const part = other?.components[costume.components.findIndex((component) => component.id === componentId)];
        return part?.colors.includes(color) ? [{ componentId: part.id, color }] : [];
      });
      if (choices.length > 0) search.set('parts', encodeChoices(choices));
      else search.delete('parts');
    }
    void navigate(`/costumes/${id}?${search}`, { replace: true, preventScrollReset: true });
  };

  const { size, from, to } = look;
  const choices = look.request ? look.composed.data?.look?.choices : undefined;
  const colors = new Map(
    costume.components.flatMap(({ id, name, required }) => {
      const color = look.colorOf(id) ?? (required ? '' : undefined);
      return color === undefined ? [] : [[name, color] as const];
    }),
  );
  const paint = (names: string[], color: string | undefined) => {
    const component = costume.components.find(({ name }) => names.includes(name));
    if (component) look.setColor(component.id, color);
  };

  return (
    <>
      <CostumeNav costumeId={adultId ?? costume.id} />
      <article className="mt-2 grid items-start gap-8 lg:grid-cols-2 lg:gap-14">
        <div className="min-w-0 lg:sticky lg:top-[calc(var(--header)+1rem)]">
          <CostumeGallery
            key={costume.id}
            audience={costume.audience}
            images={costume.images}
            modelUrl={costume.modelUrl}
            colors={colors}
            onColor={paint}
          />
        </div>
        <div className="min-w-0">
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
          </dl>

          <BookingForm key={costume.id} costume={costume} audience={audience} onAudience={chooseAudience} look={look} />

          {size && choices && (
            <section className="mt-8 border-t border-line pt-6">
              <h2 className="text-3xl">Додати речі з інших костюмів</h2>
              <p className="mt-2 max-w-prose text-muted">
                Візьміть цей комплект за основу й додайте чужий плащ, корону чи посох. Там кожна річ має свою ціну й заставу.
              </p>
              <Link
                to={mixLink(
                  costume.audience,
                  choices.map((choice) => ({ ...choice, size })),
                  { ...(from && { from }), ...(to && { to }) },
                )}
                className={`mt-4 ${buttonClass('secondary')}`}
              >
                Скласти образ із цим костюмом
              </Link>
              <SaveLook key={JSON.stringify(choices)} title={costume.title} look={{ costumeId: costume.id, size, choices }} />
            </section>
          )}

          {audience && (
            <SmartFit
              costumeId={costume.id}
              audience={audience}
              onPick={(size) => {
                const next = new URLSearchParams(params);
                next.set('size', size);
                setParams(next, { replace: true, preventScrollReset: true });
              }}
            />
          )}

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

          <h2 className="mt-10 text-3xl">Умови прокату</h2>
          <p className="mt-3 max-w-prose text-muted">{costume.rentalTerms}</p>

          <CostumeReviews costumeId={costume.id} />
        </div>
      </article>
    </>
  );
}
