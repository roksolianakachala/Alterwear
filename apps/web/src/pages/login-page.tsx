import { useState } from 'react';
import { Navigate, useLocation, useSearchParams } from 'react-router';
import { useSession } from '@/entities/session/session';
import { AuthForm } from '@/features/auth/auth-form';
import { usePageTitle } from '@/shared/lib/use-page-title';

/** Дозволяє лише адреси нашого сайту, щоб посилання на вхід не вело на чужий. */
const safePath = (next: string | null) => (next && /^\/(?![/\\])/.test(next) ? next : '/catalog');

export function LoginPage() {
  const [mode, setMode] = useState<'sign-in' | 'sign-up'>('sign-in');
  const [params] = useSearchParams();
  const { status } = useSession();
  const location = useLocation();
  const isSignUp = mode === 'sign-up';
  usePageTitle(isSignUp ? 'Реєстрація' : 'Вхід');

  if (status === 'signed-in') return <Navigate to={safePath(params.get('next'))} state={location.state} replace />;

  return (
    <div className="mx-auto mt-8 max-w-md rounded-3xl bg-surface p-6 sm:p-10">
      <h1 className="text-3xl">{isSignUp ? 'Реєстрація' : 'Вхід'}</h1>
      <p className="mt-3 mb-7 text-muted">Після входу можна бронювати костюми та зберегти свої мірки.</p>
      <AuthForm key={mode} mode={mode} />
      <p className="mt-6 text-center text-muted">
        {isSignUp ? 'Вже маєте акаунт?' : 'Ще немає акаунта?'}{' '}
        <button
          type="button"
          className="font-semibold text-curtain hover:underline"
          onClick={() => setMode(isSignUp ? 'sign-in' : 'sign-up')}
        >
          {isSignUp ? 'Увійти' : 'Зареєструватися'}
        </button>
      </p>
    </div>
  );
}
