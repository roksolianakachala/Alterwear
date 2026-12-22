import { useQuery } from '@tanstack/react-query';
import { SizeTable } from '@/entities/costume/size-table';
import { measurementsOptions } from '@/entities/session/measurements';
import { useSession } from '@/entities/session/session';
import { MeasurementsForm } from '@/features/measurements/measurements-form';
import { usePageTitle } from '@/shared/lib/use-page-title';
import { Button } from '@/shared/ui/button';
import { Message } from '@/shared/ui/message';

export function MeasurementsPage() {
  usePageTitle('Мої мірки');
  const { userId } = useSession();
  const options = measurementsOptions(userId);
  const { data, error, refetch } = useQuery(options);

  return (
    <div className="max-w-2xl">
      <h1 className="text-5xl sm:text-6xl">Мої мірки</h1>
      <p className="mt-3 mb-8 text-lg text-muted">Виміряйте себе м’якою стрічкою. Мірки бачите лише ви та працівники прокату.</p>
      {error ? (
        <Message title="Мірки не завантажились" action={<Button onClick={() => refetch()}>Спробувати ще раз</Button>}>
          {error.message}
        </Message>
      ) : data ? (
        <>
          <MeasurementsForm initial={data.measurements} queryKey={options.queryKey} />
          <h2 className="mt-12 mb-3 text-3xl">Таблиця розмірів</h2>
          <SizeTable />
        </>
      ) : (
        <p role="status" className="text-muted">
          Завантажуємо…
        </p>
      )}
    </div>
  );
}
