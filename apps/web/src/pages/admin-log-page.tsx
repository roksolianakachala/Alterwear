import { useQuery } from '@tanstack/react-query';
import { logOptions, systemOptions, useAdminChange } from '@/entities/admin/admin-queries';
import { DecisionList } from '@/entities/booking/decision-list';
import { usePageTitle } from '@/shared/lib/use-page-title';
import { useUrlState } from '@/shared/lib/use-url-state';
import { Button } from '@/shared/ui/button';
import { Loaded } from '@/shared/ui/loaded';
import { Message } from '@/shared/ui/message';
import { Pager } from '@/shared/ui/pager';
import { Switch } from '@/shared/ui/switch';

const authors = { all: 'Усе', auto: 'Система', manual: 'Працівники' };

export function AdminLogPage() {
  usePageTitle('Адмін: журнал');
  const { params, update } = useUrlState();
  const chosen = params.get('by');
  const by = chosen === 'auto' || chosen === 'manual' ? chosen : 'all';
  const query = useQuery(logOptions(by, params.get('page') ?? '1'));
  return (
    <>
      <h1 className="mb-6 text-5xl">Журнал операцій</h1>
      <System />
      <div className="mb-6">
        <Switch options={authors} value={by} onChange={(value) => update({ by: value })} />
      </div>
      <Loaded query={query}>
        {(data) =>
          data.items.length === 0 ? (
            <Message title="Записів ще немає" />
          ) : (
            <>
              <DecisionList items={data.items} />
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
