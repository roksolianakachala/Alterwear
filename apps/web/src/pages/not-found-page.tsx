import { Link } from 'react-router';
import { usePageTitle } from '@/shared/lib/use-page-title';
import { buttonClass } from '@/shared/ui/button';
import { Message } from '@/shared/ui/message';

export function NotFoundPage() {
  usePageTitle('Сторінку не знайдено');
  return (
    <Message title="Такої сторінки немає" action={<Link to="/catalog" className={buttonClass()}>До каталогу</Link>}>
      Перевірте адресу або почніть із каталогу.
    </Message>
  );
}
