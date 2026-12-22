import { Button } from '@/shared/ui/button';
import { Message } from '@/shared/ui/message';

/** Показується, якщо в коді сторінки сталася непередбачена помилка. */
export function ErrorPage() {
  return (
    <div className="mx-auto max-w-2xl px-4 py-20">
      <Message title="Щось зламалося" action={<Button onClick={() => window.location.assign('/')}>На головну</Button>}>
        Сторінка не змогла відкритися. Спробуйте почати з головної.
      </Message>
    </div>
  );
}
