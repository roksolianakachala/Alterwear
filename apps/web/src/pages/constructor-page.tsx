import { HOLD_MINUTES, kyivDate, lookRequestSchema, SIZES, type LookChoice, type LookResult } from '@alterwear/shared';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { lazy, Suspense } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router';
import { modelOf, pictureOf } from '@/entities/costume/models';
import { catalogOptions } from '@/entities/costume/queries';
import { decodeChoices, encodeChoices } from '@/entities/look/looks';
import { useSession } from '@/entities/session/session';
import { PriceSummary } from '@/features/booking/price-summary';
import { useHold } from '@/features/booking/use-hold';
import { PartPicker } from '@/features/look-builder/part-picker';
import { SaveLook } from '@/features/look-builder/save-look';
import { api } from '@/shared/api/http';
import { usePageTitle } from '@/shared/lib/use-page-title';
import { Button } from '@/shared/ui/button';
import { inputClass } from '@/shared/ui/field';
import { Message } from '@/shared/ui/message';

const CostumeModel = lazy(() => import('@/widgets/showroom/costume-model'));
const labelClass = 'mb-1.5 block text-sm font-semibold';

/** Весь вибір живе в адресі: образ можна надіслати посиланням, і він не губиться під час входу. */
export function ConstructorPage() {
  usePageTitle('Конструктор образів');
  const [params, setParams] = useSearchParams();
  const { status } = useSession();
  const location = useLocation();
  const navigate = useNavigate();
  const hold = useHold();
  const catalog = useQuery(catalogOptions('pageSize=48'));

  const costumes = catalog.data?.items.filter((item) => item.sizes.length > 0) ?? [];
  const costume = costumes.find((item) => item.id === Number(params.get('costume'))) ?? costumes[0];
  const size = SIZES.find((item) => item === params.get('size') && costume?.sizes.includes(item)) ?? costume?.sizes[0];
  const from = params.get('from') ?? '';
  const to = params.get('to') ?? '';
  const choices = decodeChoices(params.get('parts') ?? '');

  const parsed = lookRequestSchema.safeParse({
    costumeId: costume?.id,
    size,
    from: from || undefined,
    to: to || undefined,
    choices,
  });
  const request = parsed.success ? parsed.data : null;
  const composed = useQuery({
    queryKey: ['look', JSON.stringify(request)],
    queryFn: ({ signal }) => api<LookResult>('/looks/compose', { method: 'POST', body: request, signal }),
    enabled: request !== null,
    staleTime: 0,
    // Поки рахується нова ціна, видно попередню. Для іншого костюма старі деталі не підходять.
    placeholderData: (previous, query) =>
      query && JSON.parse(String(query.queryKey[1]))?.costumeId === costume?.id ? keepPreviousData(previous) : undefined,
  });

  const update = (changes: Record<string, string>) => {
    hold.reset();
    setParams(
      (current) => {
        const next = new URLSearchParams(current);
        for (const [key, value] of Object.entries(changes)) {
          if (value) next.set(key, value);
          else next.delete(key);
        }
        return next;
      },
      { replace: true, preventScrollReset: true },
    );
  };
  const setChoices = (next: LookChoice[]) => update({ parts: encodeChoices(next) });

  if (catalog.isError) {
    return (
      <Message title="Конструктор не завантажився" action={<Button onClick={() => catalog.refetch()}>Спробувати ще раз</Button>}>
        {catalog.error.message}
      </Message>
    );
  }
  if (!catalog.data) {
    return (
      <div role="status" aria-label="Завантажуємо конструктор" className="mt-6 h-[36rem] animate-pulse rounded-3xl bg-line" />
    );
  }
  if (!costume || !size) return <Message title="Зараз немає жодного повного комплекту" />;

  const { data } = composed;
  const problems = data?.problems ?? [];
  // Колір, якого гість не вибирав, підбирає сервер.
  const colorOf = (componentId: number) =>
    (
      choices.find((choice) => choice.componentId === componentId) ??
      data?.look?.choices.find(
        (choice) =>
          choice.componentId === componentId && data.parts.some((part) => part.componentId === componentId && part.isRequired),
      )
    )?.color;
  const colors = new Map(data?.parts.map((part) => [part.name, colorOf(part.componentId) ?? '']));
  const dateError = (from || to) && !parsed.success ? parsed.error.issues[0]?.message : null;

  const book = () => {
    if (status !== 'signed-in') navigate(`/login?next=${encodeURIComponent(location.pathname + location.search)}`);
    else if (data?.look) hold.mutate({ costumeId: costume.id, from, to, items: data.look.items.map((item) => item.id) });
  };

  const model = modelOf(costume.imageUrl);
  const picture = costume.imageUrl && (
    <div className={`relative aspect-5/6 max-h-[70svh] w-full overflow-hidden rounded-3xl ${model ? 'bg-ground' : 'stage'}`}>
      <img
        src={pictureOf(costume.imageUrl)}
        alt={costume.title}
        className="absolute left-1/2 h-full max-w-none -translate-x-1/2"
      />
    </div>
  );

  return (
    <div className="mt-6">
      <h1 className="text-5xl sm:text-6xl">Конструктор образів</h1>
      <p className="mt-3 mb-8 max-w-2xl text-lg text-muted">
        Візьміть костюм за основу й зберіть його по-своєму. Ми одразу скажемо, що пасує, що вільне і скільки це коштує.
      </p>
      <div className="grid items-start gap-8 lg:grid-cols-2 lg:gap-14">
        <div className="lg:sticky lg:top-6">
          {model ? (
            <Suspense fallback={picture}>
              <CostumeModel key={model} source={model} colors={colors}>
                {picture}
              </CostumeModel>
            </Suspense>
          ) : (
            picture
          )}
          {!model && <p className="mt-3 text-sm text-muted">На малюнку базовий вигляд. Вибрані кольори перелічено поруч.</p>}
        </div>

        <div>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="sm:col-span-2">
              <span className={labelClass}>Основа</span>
              <select
                className={inputClass}
                value={costume.id}
                onChange={(event) => update({ costume: event.target.value, parts: '' })}
              >
                {costumes.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.title}
                  </option>
                ))}
              </select>
            </label>
            <fieldset className="sm:col-span-2">
              <legend className={labelClass}>Розмір</legend>
              <div className="flex flex-wrap gap-2">
                {costume.sizes.map((item) => (
                  <button
                    key={item}
                    type="button"
                    aria-pressed={item === size}
                    onClick={() => update({ size: item })}
                    className="size-11 rounded-full border border-line font-semibold transition hover:border-ink aria-pressed:border-ink aria-pressed:bg-ink aria-pressed:text-ground"
                  >
                    {item}
                  </button>
                ))}
              </div>
            </fieldset>
            <label>
              <span className={labelClass}>Видача</span>
              <input
                type="date"
                className={inputClass}
                min={kyivDate()}
                value={from}
                onChange={(event) => {
                  const start = event.target.value;
                  update({ from: start, to: start && to >= start ? to : start });
                }}
              />
            </label>
            <label>
              <span className={labelClass}>Повернення</span>
              <input
                type="date"
                className={inputClass}
                min={from || kyivDate()}
                value={to}
                onChange={(event) =>
                  update({ to: event.target.value, from: event.target.value ? from || event.target.value : '' })
                }
              />
            </label>
          </div>
          {dateError && (
            <p role="alert" className="mt-2 text-accent">
              {dateError}
            </p>
          )}

          <div className="mt-7">
            {data?.parts.map((part) => (
              <PartPicker
                key={part.componentId}
                part={part}
                value={colorOf(part.componentId)}
                onChange={(color) =>
                  setChoices([
                    ...choices.filter((choice) => choice.componentId !== part.componentId),
                    ...(color ? [{ componentId: part.componentId, color }] : []),
                  ])
                }
              />
            ))}
          </div>

          <section aria-live="polite" className="rounded-3xl bg-surface p-5 sm:p-7">
            {composed.isError && <p className="text-accent">{composed.error.message}</p>}
            {problems.length > 0 && (
              <div className="mb-5 rounded-2xl bg-accent/15 p-4">
                <p className="font-semibold">Цей образ зібрати не вийде</p>
                <ul className="mt-1">
                  {problems.map((problem) => (
                    <li key={problem}>{problem}</li>
                  ))}
                </ul>
                {data?.look ? (
                  <>
                    <p className="mt-3">
                      Найближчий варіант: {data.look.items.map((item) => `${item.name.toLowerCase()} (${item.color})`).join(', ')}
                    </p>
                    <Button className="mt-3" onClick={() => setChoices(data.look!.choices)}>
                      Взяти цей варіант
                    </Button>
                  </>
                ) : (
                  <p className="mt-3">Іншого варіанта на ці дати теж немає. Спробуйте інші дати або розмір.</p>
                )}
              </div>
            )}
            {data?.look && problems.length === 0 && (
              <>
                <PriceSummary price={data.look.price} />
                {from && to ? (
                  <Button
                    className="mt-5 w-full"
                    disabled={hold.isPending || composed.isPlaceholderData || !request}
                    onClick={book}
                  >
                    {hold.isPending
                      ? 'Резервуємо…'
                      : status === 'signed-in'
                        ? `Зарезервувати на ${HOLD_MINUTES} хвилин`
                        : 'Увійти й забронювати'}
                  </Button>
                ) : (
                  <p className="mt-4 text-muted">
                    Це ціна за одну добу. Вкажіть дати, щоб перевірити, чи все вільне, і забронювати.
                  </p>
                )}
                {hold.isError && (
                  <p role="alert" className="mt-3 text-accent">
                    {hold.error.message}
                  </p>
                )}
                <SaveLook
                  key={location.search}
                  title={costume.title}
                  look={{ costumeId: costume.id, size, choices: data.look.choices }}
                />
              </>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
