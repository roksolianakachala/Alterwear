import type { Audience } from '@alterwear/shared';
import { useQuery } from '@tanstack/react-query';
import { SizeTable } from '@/entities/costume/size-table';
import { measurementsOptions } from '@/entities/session/measurements';
import { AudienceChoice } from '@/shared/ui/audience-choice';
import { useSearchParams } from 'react-router';
import { useSession } from '@/entities/session/session';
import { MeasurementsForm } from '@/features/measurements/measurements-form';
import { usePageTitle } from '@/shared/lib/use-page-title';
import { Button } from '@/shared/ui/button';
import { Message } from '@/shared/ui/message';

export function MeasurementsPage() {
  usePageTitle('Мої мірки');
  const { userId } = useSession();
  const [params, setParams] = useSearchParams();
  const audience: Audience = params.get('for') === 'child' ? 'child' : 'adult';
  const options = measurementsOptions(userId, audience);
  const { data, error, refetch } = useQuery(options);

  return (
    <div className="max-w-2xl">
      <h1 className="text-5xl sm:text-6xl">{audience === 'child' ? 'Мірки дитини' : 'Мої мірки'}</h1>
      <p className="mt-3 mb-8 text-lg text-muted">Знімайте мірки м’якою стрічкою. Їх бачите лише ви та працівники прокату.</p>
      <AudienceChoice
        legend="Чиї мірки"
        labels={{ adult: 'Мої', child: 'Дитини' }}
        value={audience}
        onChange={(next) => setParams(next === 'child' ? { for: 'child' } : {}, { replace: true })}
        className="mb-8"
      />
      {audience === 'child' && (
        <p className="mb-6 text-muted">До 15 років включно. Ім’я та вік дитини не потрібні, вистачить чотирьох чисел.</p>
      )}
      {error ? (
        <Message title="Мірки не завантажились" action={<Button onClick={() => refetch()}>Спробувати ще раз</Button>}>
          {error.message}
        </Message>
      ) : data ? (
        <>
          <MeasurementsForm key={audience} audience={audience} initial={data.measurements} queryKey={options.queryKey} />
          <h2 className="mt-12 mb-3 text-3xl">Таблиця розмірів</h2>
          <SizeTable audience={audience} />
        </>
      ) : (
        <p role="status" className="text-muted">
          Завантажуємо…
        </p>
      )}
    </div>
  );
}
