import {
  addDays,
  kyivDate,
  PICKUP_ADDRESS,
  rentalDays,
  rentalPeriodIssues,
  type FamilyCheck,
  type FamilyMember,
} from '@alterwear/shared';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router';
import { SizeTable } from '@/entities/costume/size-table';
import { costumesFor, FAMILY_CATALOG, familyCalendarOptions, familyCheckOptions } from '@/entities/family/families';
import { SetList } from '@/entities/family/set-list';
import { useRules } from '@/entities/rules/rules';
import { useSession } from '@/entities/session/session';
import { PeriodPanel } from '@/features/booking/availability-panel';
import { useFamilyHold } from '@/features/booking/use-hold';
import { RelativeCard } from '@/features/family/relative-card';
import { audienceOfRole, useFamily, type Family } from '@/features/family/use-family';
import { formatPeriod, formatPrice, plural } from '@/shared/lib/format';
import { usePageTitle } from '@/shared/lib/use-page-title';
import { Button } from '@/shared/ui/button';
import { Message } from '@/shared/ui/message';

const statusColors = { free: 'text-good', alternative: 'text-warn', busy: 'text-bad' };

export function FamilyPage() {
  usePageTitle('Костюми для всієї родини');
  const family = useFamily();
  const { sets, set } = family;
  // Теми вибирають у каталозі, а тут складають родину. Старе посилання без теми веде туди ж.
  if (sets.data && !set) return <Navigate replace to={FAMILY_CATALOG} />;
  return (
    <div className="mt-2">
      <Link to={FAMILY_CATALOG} className="inline-flex min-h-11 items-center gap-2 font-semibold text-muted hover:text-ink">
        <span aria-hidden="true">←</span> До каталогу
      </Link>
      <h1 className="text-5xl sm:text-6xl">Костюми для всієї родини</h1>
      <p className="mt-3 mb-8 max-w-2xl text-lg text-muted">
        Виберіть тему, а далі костюм і розмір для мами, тата й кожної дитини. Покажемо дні, коли вільно все разом, і забронюємо
        одним замовленням.
      </p>
      {sets.isError ? (
        <Message title="Теми не завантажилися" action={<Button onClick={() => sets.refetch()}>Спробувати ще раз</Button>}>
          {sets.error.message}
        </Message>
      ) : !sets.data ? (
        <div role="status" aria-label="Завантажуємо теми" className="h-72 animate-pulse rounded-3xl bg-line" />
      ) : (
        <SetList sets={sets.data} selected={set?.slug} linkOf={family.linkOf} />
      )}
      {set && <Order key={set.id} family={family} />}
    </div>
  );
}

/** Склад родини, спільний календар, ціна для всіх і бронь. */
function Order({ family }: { family: Family }) {
  const { set, relatives, members, from, to } = family;
  const rules = useRules();
  const hasPeriod = Boolean(from && to) && rentalPeriodIssues(from, to, kyivDate(), rules).length === 0;
  const query = useQuery({
    ...familyCheckOptions({ members: members ?? [], ...(hasPeriod && { from, to }) }),
    enabled: members !== null,
  });
  // Поки рахується нове, старі ціни показуємо лише для того самого складу.
  const keyOf = (list: { costumeId: number }[]) => list.map(({ costumeId }) => costumeId).join();
  const check = members && query.data && keyOf(query.data.members) === keyOf(members) ? query.data : undefined;
  const hold = useFamilyHold();
  const change = (action: () => void) => {
    hold.reset();
    action();
  };
  const missing = relatives.filter(({ size }) => !size);

  return (
    <div className="mt-10 grid items-start gap-8 lg:grid-cols-[1.15fr_1fr] lg:gap-12">
      <section className="min-w-0">
        <h2 className="text-4xl">{set!.title}: хто йде</h2>
        <ul className="mt-5 space-y-5">
          {relatives.map((relative, index) => (
            <RelativeCard
              key={`${relative.role}-${index}`}
              relative={relative}
              costumes={costumesFor(set!, audienceOfRole(relative.role))}
              check={check?.members[index]}
              onChange={(changes) => change(() => family.change(index, changes))}
              onRemove={family.canRemove ? () => change(() => family.remove(index)) : undefined}
            />
          ))}
        </ul>
        {family.canAdd ? (
          <div className="mt-5 flex flex-wrap gap-3">
            <Button variant="secondary" onClick={() => change(() => family.add('child'))}>
              Додати дитину
            </Button>
            <Button variant="secondary" onClick={() => change(() => family.add('adult'))}>
              Додати дорослого
            </Button>
          </div>
        ) : (
          <p className="mt-5 text-muted">Це найбільша родина для одного замовлення. Для решти створіть ще одне.</p>
        )}
        <details className="mt-5">
          <summary className="min-h-11 cursor-pointer content-center font-semibold">Розмірна сітка</summary>
          <div className="mt-2 space-y-6">
            <SizeTable audience="adult" />
            <SizeTable audience="child" />
          </div>
        </details>
      </section>

      <section className="min-w-0 panel p-5 sm:p-7 lg:sticky lg:bottom-4 lg:self-end">
        <h2 className="text-3xl">Дати й ціна</h2>
        {!members ? (
          <p className="mt-3 text-muted">
            Виберіть розмір кожному, і тут з’явиться календар. Ще без розміру: {missing.map(({ label }) => label).join(', ')}.
          </p>
        ) : (
          <>
            <div className="mt-4">
              <PeriodPanel
                from={from}
                to={to}
                onDates={(start, end) => change(() => family.setDates(start, end))}
                calendarOf={(range) => familyCalendarOptions({ members, ...range })}
                checkOf={(period) => familyCheckOptions({ members, ...period })}
              >
                {(result, onMove) => <Result result={result} family={family} onMove={onMove} />}
              </PeriodPanel>
            </div>
            <div aria-live="polite" className="mt-7">
              {query.isError && <p className="text-accent">{query.error.message}</p>}
              {check && check.status !== 'busy' && (
                <Total check={check} hasPeriod={hasPeriod} family={family} hold={hold} isStale={query.isPlaceholderData} />
              )}
            </div>
          </>
        )}
      </section>
    </div>
  );
}

/** Під календарем: кому на вибрані дати вільно, а кому ні. */
function Result({ result, family, onMove }: { result: FamilyCheck; family: Family; onMove: (day: string) => void }) {
  const { relatives, from, to } = family;
  const titles = {
    free: 'Вільно для всієї родини',
    alternative: 'Вільно, але комусь в іншому кольорі',
    busy: 'Не всім вистачає костюмів на ці дати',
  };
  const takeFree = () =>
    family.setPeople(relatives.map((relative, index) => ({ ...relative, choices: result.members[index]?.choices ?? [] })));
  return (
    <>
      <p className={`text-lg font-semibold ${statusColors[result.status]}`}>{titles[result.status]}</p>
      <ul className="mt-1 divide-y divide-line">
        {result.members.map((member, index) => (
          <li key={index} className="flex flex-wrap justify-between gap-x-4 py-2">
            <span>{relatives[index]?.label}</span>
            <span className={statusColors[member.status]}>{member.note}</span>
          </li>
        ))}
      </ul>
      {result.status === 'alternative' && (
        <Button variant="secondary" className="mt-3" onClick={takeFree}>
          Узяти вільні кольори
        </Button>
      )}
      {result.nearest.length > 0 && (
        <div className="mt-4">
          <p className="mb-2 font-semibold">Найближчі вільні дати</p>
          <div className="flex flex-wrap gap-2">
            {result.nearest.map((day) => (
              <button
                key={day}
                type="button"
                className="min-h-11 rounded-lg border border-line px-4 py-2 font-semibold transition hover:border-ink"
                onClick={() => onMove(day)}
              >
                {formatPeriod(day, addDays(day, rentalDays(from, to) - 1))}
              </button>
            ))}
          </div>
        </div>
      )}
    </>
  );
}

type TotalProps = {
  check: FamilyCheck;
  hasPeriod: boolean;
  family: Family;
  hold: ReturnType<typeof useFamilyHold>;
  isStale: boolean;
};

function Total({ check, hasPeriod, family: { set, relatives, from, to }, hold, isStale }: TotalProps) {
  const { status } = useSession();
  const location = useLocation();
  const navigate = useNavigate();
  const rules = useRules();
  const [isBooking, setIsBooking] = useState(false);
  const days = check.members[0]!.price.days;
  const percent = check.members[0]!.price.discountPercent;
  const book = () => {
    if (status !== 'signed-in') {
      navigate(`/login?next=${encodeURIComponent(location.pathname + location.search)}`);
      return;
    }
    setIsBooking(true);
    const members = check.members.map(
      ({ costumeId, items }: { costumeId: FamilyMember['costumeId']; items: { id: number }[] }) => ({
        costumeId,
        items: items.map(({ id }) => id),
      }),
    );
    hold.mutate({ setId: set!.id, from, to, members });
  };
  return (
    <>
      <dl className="space-y-2">
        {check.members.map(({ title, price }, index) => (
          <div key={index} className="flex justify-between gap-4">
            <dt className="min-w-0">
              {relatives[index]?.label}
              <span className="block text-sm text-muted">{title}</span>
            </dt>
            <dd className="shrink-0 text-right">
              {formatPrice(price.total)}
              <span className="block text-sm text-muted">застава {formatPrice(price.deposit)}</span>
            </dd>
          </div>
        ))}
        {percent > 0 && <p className="text-sm text-muted">Знижку {percent}% за тривалість уже враховано.</p>}
        <div className="flex justify-between gap-4 border-t border-line pt-3 text-xl font-bold">
          <dt>Разом за {plural(days, 'добу', 'доби', 'діб')}</dt>
          <dd>{formatPrice(check.total)}</dd>
        </div>
        <div className="flex justify-between gap-4 text-sm text-muted">
          <dt>Застава, повертається після огляду</dt>
          <dd>{formatPrice(check.deposit)}</dd>
        </div>
      </dl>
      {!hasPeriod ? (
        <p className="mt-4 text-muted">Це ціна за одну добу. Виберіть дати, щоб забронювати.</p>
      ) : (
        check.status === 'free' && (
          <>
            <Button className="mt-5 w-full" disabled={hold.isPending || isStale} onClick={book}>
              {hold.isPending
                ? 'Резервуємо…'
                : status === 'signed-in'
                  ? `Зарезервувати на ${plural(rules.holdMinutes, 'хвилину', 'хвилини', 'хвилин')}`
                  : 'Увійти й забронювати'}
            </Button>
            <p className="mt-3 text-center text-sm text-muted">Оплата й видача в прокаті: {PICKUP_ADDRESS}.</p>
          </>
        )
      )}
      {isBooking && hold.isError && (
        <p role="alert" className="mt-3 text-accent">
          {hold.error.message}
        </p>
      )}
    </>
  );
}
