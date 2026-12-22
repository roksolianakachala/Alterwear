import { Link } from 'react-router';
import { useSession } from '@/entities/session/session';
import { NewPasswordForm } from '@/features/auth/new-password-form';
import { usePageTitle } from '@/shared/lib/use-page-title';
import { buttonClass } from '@/shared/ui/button';
import { Message } from '@/shared/ui/message';

/** Сюди веде посилання з листа. Supabase сам перетворює його на вхід. */
export function NewPasswordPage() {
  usePageTitle('Новий пароль');
  const { status } = useSession();
  if (status === 'loading') return null;
  if (status === 'guest') {
    return (
      <Message
        title="Посилання вже не діє"
        action={
          <Link to="/login?mode=forgot" className={buttonClass()}>
            Надіслати новий лист
          </Link>
        }
      >
        Воно працює один раз і недовго.
      </Message>
    );
  }
  return (
    <div className="mx-auto mt-8 max-w-md rounded-3xl bg-surface p-6 sm:p-10">
      <h1 className="mb-7 text-5xl">Новий пароль</h1>
      <NewPasswordForm />
      <Link to="/bookings" className="mt-6 inline-block text-muted underline">
        До мого кабінету
      </Link>
    </div>
  );
}
