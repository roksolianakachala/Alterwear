import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router';
import { logOptions, systemOptions, useAdminChange } from '@/entities/admin/admin-queries';
import { formatDateTime } from '@/shared/lib/format';
import { usePageTitle } from '@/shared/lib/use-page-title';
import { useUrlState } from '@/shared/lib/use-url-state';
import { Button } from '@/shared/ui/button';
import { Loaded } from '@/shared/ui/loaded';
import { Message } from '@/shared/ui/message';
import { Pager } from '@/shared/ui/pager';

export function AdminLogPage() {
  usePageTitle('Адмін: журнал');
  const { params, update } = useUrlState();
  const query = useQuery(logOptions(params.get('page') ?? '1'));
  return (
    <>
      <h1 className="mb-6 text-5xl">Журнал операцій</h1>
      <System />
      <Loaded query={query}>
        {(data) =>
          data.items.length === 0 ? (
            <Message title="Записів ще немає" />
          ) : (
            <>
              <ol className="divide-y divide-line rounded-3xl bg-surface px-5">
                {data.items.map((entry, index) => (
                  <li key={`${entry.at}-${index}`} className="grid gap-x-6 py-3 sm:grid-cols-[9rem_12rem_1fr]">
                    <time dateTime={entry.at} className="text-muted">
                      {formatDateTime(entry.at)}
                    </time>
                    <span className="truncate font-semibold">{entry.actor}</span>
                    {entry.link ? (
                      <Link to={entry.link} className="hover:underline">
                        {entry.text}
                      </Link>
                    ) : (
                      <span>{entry.text}</span>
                    )}
                  </li>
                ))}
              </ol>
              <Pager {...data} onChange={(page) => update({ page: String(page) })} />
            </>
          )
        }
      </Loaded>
    </>
  );
}

/** Чи встигають фонові задачі: сповіщення й листи. */
function System() {
  const { data } = useQuery(systemOptions);
  const retry = useAdminChange();
  if (!data) return null;
  const failed = data.failedEvents + data.failedEmails;
  return (
    <section className="mb-6 rounded-3xl bg-surface p-5">
      <p>
        <span className={failed > 0 ? 'font-semibold text-accent' : 'font-semibold text-emerald-400'}>
          {failed > 0 ? `Не вдалося виконати задач: ${failed}` : 'Фонові задачі працюють'}
        </span>
        {data.waiting > 0 && <span className="text-muted">, у черзі {data.waiting}</span>}
      </p>
      <p className="text-muted">
        {data.emailsEnabled ? 'Листи клієнтам надсилаються.' : 'Листи вимкнено: на сервері не вказано BREVO_API_KEY і MAIL_FROM.'}
      </p>
      {failed > 0 && (
        <>
          <p className="mt-2 text-sm break-words text-muted">{data.lastError}</p>
          <Button
            variant="secondary"
            className="mt-3"
            disabled={retry.isPending}
            onClick={() => retry.mutate({ path: '/system/retry', method: 'POST' })}
          >
            Повторити
          </Button>
        </>
      )}
    </section>
  );
}
