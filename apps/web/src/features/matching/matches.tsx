import type { Match, MatchingRequest, MatchingResult } from '@alterwear/shared';
import { useQuery } from '@tanstack/react-query';
import { useLocation, useNavigate } from 'react-router';
import { useRules } from '@/entities/rules/rules';
import { useSession } from '@/entities/session/session';
import { useHold } from '@/features/booking/use-hold';
import { api } from '@/shared/api/http';
import { formatPeriod, plural } from '@/shared/lib/format';
import { Button } from '@/shared/ui/button';
import { Message } from '@/shared/ui/message';
import { MatchCard } from './match-card';

/** Комплекти, які система склала за фільтрами каталогу. */
export function Matches({ request }: { request: MatchingRequest }) {
  const { data, error, refetch } = useQuery({
    queryKey: ['matching', request],
    queryFn: ({ signal }) => api<MatchingResult>('/matching', { method: 'POST', body: request, signal }),
    staleTime: 0,
  });

  if (error)
    return (
      <Message title="Підбір не вдався" action={<Button onClick={() => refetch()}>Спробувати ще раз</Button>}>
        {error.message}
      </Message>
    );
  if (!data) return <div role="status" aria-label="Підбираємо образи" className="h-72 animate-pulse rounded-3xl bg-line" />;
  if (data.matches.length === 0)
    return (
      <Message title="Нічого не підійшло">
        Спробуйте інші дати{request.budget && request.strictBudget ? ', більший бюджет' : ''} або перевірте мірки.
      </Message>
    );
  return <MatchList request={request} matches={data.matches} />;
}

function MatchList({ request, matches }: { request: MatchingRequest; matches: Match[] }) {
  const { status } = useSession();
  const navigate = useNavigate();
  const location = useLocation();
  const hold = useHold();
  const { holdMinutes } = useRules();

  const book = ({ costume, items }: Match) => {
    if (status !== 'signed-in') {
      navigate(`/login?next=${encodeURIComponent(location.pathname + location.search)}`, { state: location.state });
      return;
    }
    hold.mutate({ costumeId: costume.id, from: request.from, to: request.to, items: items.map((item) => item.id) });
  };

  return (
    <>
      <p role="status" className="mb-5 text-lg">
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
