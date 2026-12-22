import type { Notifications } from '@alterwear/shared';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { notificationsOptions } from '@/entities/notification/notifications';
import { useSession } from '@/entities/session/session';
import { api } from '@/shared/api/http';
import { formatDateTime } from '@/shared/lib/format';
import { usePageTitle } from '@/shared/lib/use-page-title';
import { Button } from '@/shared/ui/button';
import { Message } from '@/shared/ui/message';

export function NotificationsPage() {
  usePageTitle('Сповіщення');
  const { userId } = useSession();
  const queryClient = useQueryClient();
  const options = notificationsOptions(userId);
  const { data, error, refetch } = useQuery({ ...options, staleTime: 0 });
  // Що було новим, коли людина відкрила сторінку: позначку лишаємо, хоча на сервері вже прочитано.
  const [fresh, setFresh] = useState<ReadonlySet<number>>(new Set());

  const newest = data?.unread ? data.items[0]?.id : undefined;
  useEffect(() => {
    if (newest === undefined) return;
    const unread = queryClient.getQueryData<Notifications>(options.queryKey)?.items.filter((item) => !item.isRead) ?? [];
    api<void>('/me/notifications/read', { method: 'PUT', body: { upTo: newest } })
      .then(() => {
        setFresh((seen) => new Set([...seen, ...unread.map((item) => item.id)]));
        return queryClient.invalidateQueries({ queryKey: options.queryKey });
      })
      // Не вдалося позначити: спробуємо, коли сторінку відкриють знову.
      .catch(() => undefined);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- options щоразу новий, а ключ той самий
  }, [newest, queryClient, userId]);

  return (
    <div className="max-w-3xl">
      <h1 className="mb-8 text-5xl sm:text-6xl">Сповіщення</h1>
      {error && !data ? (
        <Message title="Сповіщення не завантажились" action={<Button onClick={() => refetch()}>Спробувати ще раз</Button>}>
          {error.message}
        </Message>
      ) : !data ? (
        <p role="status" className="text-muted">
          Завантажуємо…
        </p>
      ) : data.items.length === 0 ? (
        <Message title="Поки що тихо">Тут з’являтимуться новини про ваші броні та нагадування про видачу й повернення.</Message>
      ) : (
        <ul className="divide-y divide-line border-y border-line">
          {data.items.map((item) => (
            <li key={item.id} className="relative flex gap-3 py-4">
              <span className={`mt-2.5 size-2 shrink-0 rounded-full ${fresh.has(item.id) || !item.isRead ? 'bg-accent' : ''}`} />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-baseline justify-between gap-x-4">
                  <p className="text-lg font-bold">
                    {item.link ? (
                      <Link to={item.link} className="after:absolute after:inset-0">
                        {item.title}
                      </Link>
                    ) : (
                      item.title
                    )}
                  </p>
                  <time dateTime={item.createdAt} className="text-sm text-muted">
                    {formatDateTime(item.createdAt)}
                  </time>
                </div>
                <p className="mt-0.5 text-muted">{item.text}</p>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
