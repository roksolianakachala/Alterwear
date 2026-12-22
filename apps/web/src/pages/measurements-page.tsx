import { useQuery } from '@tanstack/react-query';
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
    <div className="mx-auto mt-6 max-w-2xl">
      <h1 className="text-3xl sm:text-4xl">Мої мірки</h1>
      <p className="mt-3 mb-8 text-lg text-muted">Виміряйте себе м’якою стрічкою. Мірки бачите лише ви та менеджер прокату.</p>
      {error ? (
        <Message title="Мірки не завантажились" action={<Button onClick={() => refetch()}>Спробувати ще раз</Button>}>
          {error.message}
        </Message>
      ) : data ? (
        <MeasurementsForm initial={data.measurements} queryKey={options.queryKey} />
      ) : (
        <p role="status" className="text-muted">
          Завантажуємо…
        </p>
      )}
    </div>
  );
}
