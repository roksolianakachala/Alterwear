import type { ReactNode } from 'react';
import { useProfile } from '@/entities/session/session';
import { Privacy } from '@/features/account/privacy';
import { ProfileForm } from '@/features/account/profile-form';
import { NewPasswordForm } from '@/features/auth/new-password-form';
import { usePageTitle } from '@/shared/lib/use-page-title';
import { Button } from '@/shared/ui/button';
import { Message } from '@/shared/ui/message';

export function AccountPage() {
  usePageTitle('Мої дані');
  const { data: profile, error, refetch } = useProfile();
  if (error && !profile) {
    return (
      <Message title="Дані не завантажились" action={<Button onClick={() => refetch()}>Спробувати ще раз</Button>}>
        {error.message}
      </Message>
    );
  }
  if (!profile)
    return (
      <p role="status" className="text-muted">
        Завантажуємо…
      </p>
    );
  return (
    <div className="max-w-2xl">
      <h1 className="mb-8 text-5xl sm:text-6xl">Мої дані</h1>
      <ProfileForm profile={profile} />
      <Section title="Пароль">
        <NewPasswordForm />
      </Section>
      <Section title="Приватність">
        <Privacy profile={profile} />
      </Section>
    </div>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-12">
      <h2 className="mb-4 text-3xl">{title}</h2>
      {children}
    </section>
  );
}
