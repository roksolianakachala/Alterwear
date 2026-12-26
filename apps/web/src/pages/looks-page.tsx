import { ONE_SIZE } from '@alterwear/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router';
import { usePictureOf } from '@/entities/costume/models';
import { lookLink, looksOptions } from '@/entities/look/looks';
import { useSession } from '@/entities/session/session';
import { api } from '@/shared/api/http';
import { usePageTitle } from '@/shared/lib/use-page-title';
import { Button, buttonClass } from '@/shared/ui/button';
import { Message } from '@/shared/ui/message';

export function LooksPage() {
  const pictureOf = usePictureOf();
  usePageTitle('Мої образи');
  const { userId } = useSession();
  const queryClient = useQueryClient();
  const options = looksOptions(userId);
  const { data, error, refetch } = useQuery(options);
  const remove = useMutation({
    mutationFn: (id: number) => api<void>(`/me/looks/${id}`, { method: 'DELETE' }),
    onSettled: () => queryClient.invalidateQueries({ queryKey: options.queryKey }),
  });

  return (
    <div className="max-w-3xl">
      <h1 className="mb-8 text-5xl sm:text-6xl">Мої образи</h1>
      {error ? (
        <Message title="Образи не завантажились" action={<Button onClick={() => refetch()}>Спробувати ще раз</Button>}>
          {error.message}
        </Message>
      ) : !data ? (
        <p role="status" className="text-muted">
          Завантажуємо…
        </p>
      ) : data.length === 0 ? (
        <Message
          title="Збережених образів немає"
          action={
            <Link to="/constructor" className={buttonClass()}>
              Скласти образ
            </Link>
          }
        >
          Складіть образ і збережіть його, а він чекатиме тут.
        </Message>
      ) : (
        <ul className="divide-y divide-line border-y border-line">
          {data.map((look) => (
            <li key={look.id} className="flex gap-4 py-5 sm:gap-6">
              {look.costume?.imageUrl && (
                <img
                  src={pictureOf(look.costume.imageUrl)}
                  alt=""
                  className="stage aspect-5/6 w-20 self-start rounded-xl object-cover sm:w-24"
                />
              )}
              <div className="min-w-0 flex-1">
                <h2 className="text-3xl break-words">{look.name}</h2>
                <p className="mt-1 text-muted">
                  {look.costume ? (
                    <>
                      {look.costume.title}, розмір {look.size}
                    </>
                  ) : look.audience === 'child' ? (
                    'Власний образ для дитини'
                  ) : (
                    'Власний образ'
                  )}
                </p>
                <p className="mt-1">
                  {look.choices
                    .map(
                      ({ name, color, size }) =>
                        `${name.toLowerCase()} (${color}${size && size !== ONE_SIZE ? `, ${size}` : ''})`,
                    )
                    .join(', ')}
                </p>
                <div className="mt-2 flex flex-wrap gap-x-6">
                  <Link
                    to={lookLink(look)}
                    className="inline-flex min-h-11 items-center font-semibold text-accent hover:underline"
                  >
                    Відкрити
                  </Link>
                  <button
                    type="button"
                    disabled={remove.isPending}
                    onClick={() => remove.mutate(look.id)}
                    className="min-h-11 font-semibold text-muted hover:text-ink"
                  >
                    Видалити
                  </button>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
