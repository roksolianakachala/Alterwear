import type { AccountExport, Profile } from '@alterwear/shared';
import { useMutation } from '@tanstack/react-query';
import { useNavigate } from 'react-router';
import { api } from '@/shared/api/http';
import { translate } from '@/shared/i18n/translate';
import { supabase } from '@/shared/api/supabase';
import { Button } from '@/shared/ui/button';

function saveFile(name: string, data: unknown) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
  const link = Object.assign(document.createElement('a'), { href: url, download: name });
  link.click();
  URL.revokeObjectURL(url);
}

export function Privacy({ profile }: { profile: Profile }) {
  const navigate = useNavigate();
  const download = useMutation({
    mutationFn: () => api<AccountExport>('/me/export'),
    onSuccess: (data) => saveFile('alterwear-my-data.json', data),
  });
  const remove = useMutation({
    mutationFn: () => api<void>('/me', { method: 'DELETE' }),
    onSuccess: async () => {
      await navigate('/');
      // Входу на сервері вже може не бути, тому виходимо лише в цьому браузері.
      await supabase?.auth.signOut({ scope: 'local' });
    },
  });
  const error = download.error ?? remove.error;

  return (
    <div className="space-y-4">
      <p className="text-muted">
        Мірки бачите ви та працівник прокату, який видає вам костюм. Ім’я біля відгуку видно всім, пошту й телефон лише
        працівникам прокату.
      </p>
      <div className="flex flex-wrap gap-3">
        <Button variant="secondary" disabled={download.isPending} onClick={() => download.mutate()}>
          Завантажити мої дані
        </Button>
        {profile.role === 'client' && (
          <Button
            variant="secondary"
            disabled={remove.isPending}
            onClick={() => {
              const question = 'Видалити акаунт? Ім’я, пошта, телефон, мірки, обране й образи зникнуть назавжди.';
              if (window.confirm(translate(question))) remove.mutate();
            }}
          >
            Видалити акаунт
          </Button>
        )}
      </div>
      {error && (
        <p role="alert" className="text-accent">
          {error.message}
        </p>
      )}
    </div>
  );
}
