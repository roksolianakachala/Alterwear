import { useQuery } from '@tanstack/react-query';
import { themesOptions } from '@/entities/costume/queries';
import { measurementsOptions } from '@/entities/session/measurements';
import { useSession } from '@/entities/session/session';
import { tailoringTermsOptions } from '@/entities/tailoring/tailoring';
import { TailoringForm } from '@/features/tailoring/tailoring-form';
import { usePageTitle } from '@/shared/lib/use-page-title';
import { Loaded } from '@/shared/ui/loaded';

export function TailoringPage() {
  usePageTitle('Свій костюм');
  const { status, userId } = useSession();
  const saved = useQuery(measurementsOptions(userId));
  const themes = useQuery(themesOptions);
  const terms = useQuery(tailoringTermsOptions);
  return (
    <div className="mt-6">
      <h1 className="text-5xl sm:text-6xl">Свій костюм</h1>
      <p className="mt-3 mb-10 max-w-2xl text-lg text-muted">
        Немає потрібного образу в каталозі? Опишіть його, а ми пошиємо. Ви доплачуєте частину вартості й берете костюм в оренду
        першими.
      </p>
      <Loaded query={terms}>
        {(data) =>
          status === 'loading' || saved.isLoading || themes.isPending ? (
            <p role="status" className="text-muted">
              Завантажуємо…
            </p>
          ) : (
            <TailoringForm themes={themes.data ?? []} terms={data} savedMeasurements={saved.data?.measurements ?? null} />
          )
        }
      </Loaded>
    </div>
  );
}
