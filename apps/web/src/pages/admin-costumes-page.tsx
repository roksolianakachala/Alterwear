import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router';
import { adminCostumesOptions } from '@/entities/admin/admin-queries';
import { usePictureOf } from '@/entities/costume/models';
import { formatPrice } from '@/shared/lib/format';
import { usePageTitle } from '@/shared/lib/use-page-title';
import { buttonClass } from '@/shared/ui/button';
import { Loaded } from '@/shared/ui/loaded';

export function AdminCostumesPage() {
  const pictureOf = usePictureOf();
  usePageTitle('Адмін: костюми');
  const query = useQuery(adminCostumesOptions);
  return (
    <>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-5xl">Костюми</h1>
        <Link to="/manager/costumes/new" className={buttonClass()}>
          Додати костюм
        </Link>
      </div>
      <Loaded query={query}>
        {(costumes) => (
          <ul className="divide-y divide-line panel px-5">
            {costumes.map((costume) => (
              <li key={costume.id} className="relative flex flex-wrap items-center gap-x-4 gap-y-2 py-4">
                {costume.imageUrl ? (
                  <img src={pictureOf(costume.imageUrl)} alt="" className="stage aspect-5/6 w-14 rounded-xl object-cover" />
                ) : (
                  <span className="grid aspect-5/6 w-14 place-items-center rounded-xl bg-line text-center text-xs text-muted">
                    без фото
                  </span>
                )}
                <div className="min-w-40 flex-1">
                  <Link to={`/manager/costumes/${costume.id}`} className="text-lg font-bold after:absolute after:inset-0">
                    {costume.title}
                  </Link>
                  <p className="text-sm text-muted">
                    {costume.sizes.length > 0 ? `Комплекти: ${costume.sizes.join(', ')}` : 'Немає жодного повного комплекту'}
                  </p>
                  {!costume.isPublished && <p className="text-sm font-semibold text-accent">Сховано з каталогу</p>}
                </div>
                <div className="text-right">
                  <p className="font-semibold whitespace-nowrap">{formatPrice(costume.dailyPrice)}</p>
                  <p className="text-sm whitespace-nowrap text-muted">застава {formatPrice(costume.deposit)}</p>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Loaded>
    </>
  );
}
