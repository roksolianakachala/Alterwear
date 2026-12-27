import { useQuery } from '@tanstack/react-query';
import { Link, useParams } from 'react-router';
import { adminCostumeOptions, referencesOptions } from '@/entities/admin/admin-queries';
import { CostumeForm } from '@/features/admin/costume-form';
import { usePageTitle } from '@/shared/lib/use-page-title';
import { Loaded } from '@/shared/ui/loaded';

export function AdminCostumePage() {
  const { id } = useParams();
  usePageTitle(id ? 'Адмін: костюм' : 'Адмін: новий костюм');
  const references = useQuery(referencesOptions);
  const costume = useQuery({ ...adminCostumeOptions(id ?? ''), enabled: id !== undefined });
  return (
    <div className="max-w-3xl">
      <Link to="/manager/costumes" className="text-muted hover:underline">
        ← Усі костюми
      </Link>
      <Loaded query={references}>
        {(lists) =>
          id === undefined ? (
            <CostumeForm references={lists} />
          ) : (
            <Loaded query={costume}>{(data) => <CostumeForm key={data.id} references={lists} costume={data} />}</Loaded>
          )
        }
      </Loaded>
    </div>
  );
}
