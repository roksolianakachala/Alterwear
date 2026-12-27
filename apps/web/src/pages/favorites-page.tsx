import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router';
import { CostumeGrid, CostumeGridSkeleton } from '@/entities/costume/costume-grid';
import { favoritesOptions } from '@/entities/costume/favorites';
import { useSession } from '@/entities/session/session';
import { usePageTitle } from '@/shared/lib/use-page-title';
import { Button, buttonClass } from '@/shared/ui/button';
import { Message } from '@/shared/ui/message';

export function FavoritesPage() {
  usePageTitle('Обране');
  const { userId } = useSession();
  const { data, error, refetch } = useQuery(favoritesOptions(userId));
  return (
    <>
      <h1 className="mb-8 text-5xl sm:text-6xl">Обране</h1>
      {error ? (
        <Message title="Обране не завантажилось" action={<Button onClick={() => refetch()}>Спробувати ще раз</Button>}>
          {error.message}
        </Message>
      ) : !data ? (
        <CostumeGridSkeleton count={3} />
      ) : data.length === 0 ? (
        <Message
          title="Тут поки порожньо"
          action={
            <Link to="/catalog" className={buttonClass()}>
              До каталогу
            </Link>
          }
        >
          Натисніть серце на костюмі, щоб не загубити його.
        </Message>
      ) : (
        <CostumeGrid costumes={data} />
      )}
    </>
  );
}
