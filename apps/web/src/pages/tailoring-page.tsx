import { useQuery } from '@tanstack/react-query';
import { themesOptions } from '@/entities/costume/queries';
import { useSavedMeasurements } from '@/entities/session/measurements';
import { useSession } from '@/entities/session/session';
import { tailoringTermsOptions } from '@/entities/tailoring/tailoring';
import { TailoringForm } from '@/features/tailoring/tailoring-form';
import { usePageTitle } from '@/shared/lib/use-page-title';
import { Loaded } from '@/shared/ui/loaded';

export function TailoringPage() {
  usePageTitle('Пошити на замовлення');
  const { status } = useSession();
  const { saved, isLoading } = useSavedMeasurements();
  const themes = useQuery(themesOptions);
  const terms = useQuery(tailoringTermsOptions);
  return (
    <div className="mt-6">
      <h1 className="text-5xl sm:text-6xl">Пошити на замовлення</h1>
      <p className="mt-3 mb-10 max-w-2xl text-lg text-muted">
        Опишіть костюм, якого немає в каталозі: ми його пошиємо, а ви доплатите частину вартості й візьмете в оренду першими.
      </p>
      <Loaded query={terms}>
        {(data) =>
          status === 'loading' || isLoading || themes.isPending ? (
            <p role="status" className="text-muted">
              Завантажуємо…
            </p>
          ) : (
            <TailoringForm themes={themes.data ?? []} terms={data} savedMeasurements={saved} />
          )
        }
      </Loaded>
    </div>
  );
}
