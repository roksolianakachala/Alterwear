import { useQuery } from '@tanstack/react-query';
import { exceptionsOptions } from '@/entities/booking/manager-queries';
import { ExceptionList } from '@/features/rental/exception-list';
import { usePageTitle } from '@/shared/lib/use-page-title';
import { useUrlState } from '@/shared/lib/use-url-state';
import { Loaded } from '@/shared/ui/loaded';
import { Message } from '@/shared/ui/message';
import { Pager } from '@/shared/ui/pager';
import { Switch } from '@/shared/ui/switch';

const states = { open: 'Відкриті', resolved: 'Вирішені' };

export function ManagerExceptionsPage() {
  usePageTitle('Кабінет: винятки');
  const { params, update } = useUrlState();
  const state = params.get('state') === 'resolved' ? 'resolved' : 'open';
  const query = useQuery(exceptionsOptions(state, params.get('page') ?? '1'));
  return (
    <>
      <h1 className="text-5xl">Винятки</h1>
      <p className="mt-3 mb-6 max-w-prose text-muted">
        Випадки, які не вдалося вирішити за правилами. Коли причина зникає, система закриває їх сама.
      </p>
      <Switch options={states} value={state} onChange={(value) => update({ state: value })} />
      <div className="mt-6">
        <Loaded query={query}>
          {(data) =>
            data.items.length === 0 ? (
              <Message title={state === 'open' ? 'Усе вирішено автоматично' : 'Вирішених винятків ще немає'} />
            ) : (
              <>
                <ExceptionList items={data.items} />
                <Pager {...data} onChange={(page) => update({ page: String(page) })} />
              </>
            )
          }
        </Loaded>
      </div>
    </>
  );
}
