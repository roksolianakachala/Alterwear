import { useState } from 'react';
import { Navigate, useLocation, useSearchParams } from 'react-router';
import { useSession } from '@/entities/session/session';
import { AuthForm } from '@/features/auth/auth-form';
import { ForgotPasswordForm } from '@/features/auth/forgot-password-form';
import { googleErrorText, readLoginReturn, useGoogleEnabled } from '@/features/auth/google';
import { GoogleButton } from '@/features/auth/google-button';
import { usePageTitle } from '@/shared/lib/use-page-title';

/** Дозволяє лише адреси нашого сайту, щоб посилання на вхід не вело на чужий. */
const safePath = (next: string | null) => (next && /^\/(?![/\\])/.test(next) ? next : '/catalog');

const texts = {
  'sign-in': { title: 'Вхід', about: 'Після входу можна бронювати костюми та зберегти свої мірки.' },
  'sign-up': { title: 'Реєстрація', about: 'Після входу можна бронювати костюми та зберегти свої мірки.' },
  forgot: { title: 'Забули пароль?', about: 'Вкажіть пошту, і ми надішлемо посилання, щоб задати новий.' },
};
type Mode = keyof typeof texts;

const linkClass = 'font-semibold text-accent hover:underline';

export function LoginPage() {
  const [params, setParams] = useSearchParams();
  const { status } = useSession();
  const location = useLocation();
  const asked = params.get('mode') ?? '';
  const mode: Mode = asked in texts ? (asked as Mode) : 'sign-in';
  const { title, about } = texts[mode];
  usePageTitle(title);
  const hasGoogle = useGoogleEnabled();
  const [saved] = useState(readLoginReturn);
  const [returnError] = useState(() => googleErrorText(location));
  // Адреса сторінки важливіша: збережене місце потрібне лише після повернення з Google.
  const back = params.has('next') || !saved ? { next: params.get('next'), state: location.state as unknown } : saved;

  if (status === 'signed-in') return <Navigate to={safePath(back.next)} state={back.state} replace />;

  const open = (next: Mode) =>
    setParams(
      (current) => {
        const search = new URLSearchParams(current);
        search.set('mode', next);
        return search;
      },
      { replace: true, state: location.state },
    );

  return (
    <div className="mx-auto mt-8 max-w-md rounded-3xl bg-surface p-6 sm:p-10">
      <h1 className="text-5xl">{title}</h1>
      <p className="mt-3 mb-7 text-muted">{about}</p>
      {hasGoogle && mode !== 'forgot' && <GoogleButton back={back} returnError={returnError} />}
      {mode === 'forgot' ? <ForgotPasswordForm /> : <AuthForm key={mode} mode={mode} />}
      {mode === 'sign-in' && (
        <p className="mt-5 text-center">
          <button type="button" className={linkClass} onClick={() => open('forgot')}>
            Забули пароль?
          </button>
        </p>
      )}
      <p className="mt-5 text-center text-muted">
        {mode === 'sign-in' ? 'Ще немає акаунта?' : mode === 'sign-up' ? 'Вже маєте акаунт?' : 'Згадали?'}{' '}
        <button type="button" className={linkClass} onClick={() => open(mode === 'sign-in' ? 'sign-up' : 'sign-in')}>
          {mode === 'sign-in' ? 'Зареєструватися' : 'Увійти'}
        </button>
      </p>
    </div>
  );
}
