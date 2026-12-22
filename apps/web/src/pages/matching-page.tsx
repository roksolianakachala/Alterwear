import { type Match, type MatchingOptions, type MatchingRequest, type MatchingResult } from '@alterwear/shared';
import { useQuery } from '@tanstack/react-query';
import { useEffect, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { themesOptions } from '@/entities/costume/queries';
import { measurementsOptions } from '@/entities/session/measurements';
import { useRules } from '@/entities/rules/rules';
import { useSession } from '@/entities/session/session';
import { useHold } from '@/features/booking/use-hold';
import { MatchCard } from '@/features/matching/match-card';
import { MatchingForm } from '@/features/matching/matching-form';
import { api } from '@/shared/api/http';
import { formatPeriod, plural } from '@/shared/lib/format';
import { usePageTitle } from '@/shared/lib/use-page-title';
import { Button } from '@/shared/ui/button';
import { Message } from '@/shared/ui/message';

export function MatchingPage() {
  usePageTitle('Підбір образу');
  const { status, userId } = useSession();
  const saved = useQuery(measurementsOptions(userId));
  const themes = useQuery(themesOptions);
  const options = useQuery({
    queryKey: ['matching-options'],
    queryFn: ({ signal }) => api<MatchingOptions>('/matching/options', { signal }),
    staleTime: Infinity,
  });

  // Запит живе в історії браузера, а не в адресі: мірки не мають потрапляти в посилання.
  const navigate = useNavigate();
  const location = useLocation();
  const request = (location.state as { request?: MatchingRequest } | null)?.request ?? null;
  const result = useQuery({
    queryKey: ['matching', request],
    queryFn: ({ signal }) => api<MatchingResult>('/matching', { method: 'POST', body: request, signal }),
    enabled: request !== null,
    staleTime: 0,
  });

  const results = useRef<HTMLDivElement>(null);
  useEffect(() => {
    // На телефоні результати нижче форми, тому показуємо їх одразу.
    if (result.data && window.innerWidth < 1024) results.current?.scrollIntoView({ block: 'start' });
  }, [result.data]);

  // Списки тем і кольорів потрібні до появи форми, інакше вона не відновить попередній вибір.
  const isReady = status !== 'loading' && !saved.isLoading && !themes.isPending && !options.isPending;

  return (
    <div className="mt-6">
      <h1 className="text-5xl sm:text-6xl">Підбір образу</h1>
      <p className="mt-3 mb-8 max-w-2xl text-lg text-muted">
        Скажіть, коли свято і що вам до вподоби. Складемо комплекти з речей, які вільні саме на ці дати.
      </p>
      <div className="grid items-start gap-10 lg:grid-cols-[22rem_1fr]">
        {isReady ? (
          <MatchingForm
            initial={request}
            savedMeasurements={saved.data?.measurements ?? null}
            themes={themes.data ?? []}
            colors={options.data?.colors ?? []}
            isPending={result.isFetching}
            onSubmit={(values) => {
              if (JSON.stringify(values) === JSON.stringify(request)) void result.refetch();
              else navigate('.', { state: { request: values }, replace: true, preventScrollReset: true });
            }}
          />
        ) : (
          <div role="status" aria-label="Завантажуємо форму" className="h-[36rem] animate-pulse rounded-3xl bg-line" />
        )}
        <div ref={results} aria-live="polite" className="min-w-0 scroll-mt-4">
          {!request ? (
            <Message title="Тут з’являться ваші образи">Для підбору достатньо дат і розміру, решта за бажанням.</Message>
          ) : result.isError ? (
            <Message title="Підбір не вдався" action={<Button onClick={() => result.refetch()}>Спробувати ще раз</Button>}>
              {result.error.message}
            </Message>
          ) : !result.data ? (
            <div role="status" aria-label="Підбираємо образи" className="h-72 animate-pulse rounded-3xl bg-line" />
          ) : result.data.matches.length === 0 ? (
            <Message title="Нічого не підійшло">
              Спробуйте інші дати{request.budget && request.strictBudget ? ', більший бюджет' : ''} або перевірте мірки.
            </Message>
          ) : (
            <Matches request={request} matches={result.data.matches} />
          )}
        </div>
      </div>
    </div>
  );
}

function Matches({ request, matches }: { request: MatchingRequest; matches: Match[] }) {
  const { status } = useSession();
  const navigate = useNavigate();
  const location = useLocation();
  const hold = useHold();
  const { holdMinutes } = useRules();

  const book = ({ costume, items }: Match) => {
    if (status !== 'signed-in') {
      navigate('/login?next=/matching', { state: location.state });
      return;
    }
    hold.mutate({ costumeId: costume.id, from: request.from, to: request.to, items: items.map((item) => item.id) });
  };

  return (
    <>
      <p className="mb-5 text-lg">
        {plural(matches.length, 'образ', 'образи', 'образів')} на {formatPeriod(request.from, request.to)}, найкращі зверху
      </p>
      <ol className="space-y-5">
        {matches.map((match) => {
          const isThis = hold.variables?.costumeId === match.costume.id;
          return (
            <li key={match.costume.id}>
              <MatchCard
                match={match}
                isDisabled={hold.isPending}
                action={
                  status !== 'signed-in'
                    ? 'Увійти й забронювати'
                    : hold.isPending && isThis
                      ? 'Резервуємо…'
                      : `Зарезервувати на ${plural(holdMinutes, 'хвилину', 'хвилини', 'хвилин')}`
                }
                error={isThis && hold.isError ? hold.error.message : undefined}
                onBook={() => book(match)}
              />
            </li>
          );
        })}
      </ol>
    </>
  );
}
