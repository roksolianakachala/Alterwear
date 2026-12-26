import type { TailoringLook, TailoringPart } from '@alterwear/shared';
import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import { Link } from 'react-router';
import { ApiError, apiUpload } from '@/shared/api/http';
import { shrinkImage } from '@/shared/lib/upload-image';

/** Деталі одягу видно й на меншому знімку, а розпізнавання швидше. */
const MAX_SIDE = 1024;

type Props = { isSignedIn: boolean; parts: TailoringPart[]; onChange: (parts: TailoringPart[]) => void };

/** Одягає манекен за фото. Клієнт перевіряє результат і може все змінити або повернути, як було. */
export function PhotoLook({ isSignedIn, parts, onChange }: Props) {
  const [previous, setPrevious] = useState<TailoringPart[]>();
  const read = useMutation({
    mutationFn: async (file: File) => apiUpload<TailoringLook>('/tailoring/look', await shrinkImage(file, MAX_SIDE)),
    onSuccess: (look) => {
      setPrevious(parts);
      onChange(look.parts);
    },
  });
  // Коли сервіс не відповідає, образ усе одно можна зібрати руками.
  const isDown = read.error instanceof ApiError && read.error.status >= 500;

  return (
    <div className="panel p-4 sm:p-5">
      <h3 className="text-2xl">Є фото костюма?</h3>
      <p className="mt-2">Додайте його, і ми одягнемо манекен у схожі речі. Потім усе можна змінити вручну.</p>
      <p className="mt-2 text-sm text-muted">
        Щоб розпізнати одяг, ми передаємо фото сервісу Groq у США. У себе ми його не зберігаємо. Краще виберіть знімок, де не
        видно облич.{' '}
        <Link to="/privacy" className="underline">
          Докладніше
        </Link>
      </p>
      {isSignedIn ? (
        <label className="ticket ticket-secondary mt-4 inline-flex min-h-11 cursor-pointer items-center px-6 font-semibold has-focus-visible:outline-2">
          {read.isPending ? 'Розглядаємо фото…' : 'Одягнути за фото'}
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="sr-only"
            disabled={read.isPending}
            onChange={(event) => {
              const file = event.target.files?.[0];
              event.target.value = '';
              if (file) read.mutate(file);
            }}
          />
        </label>
      ) : (
        <p className="mt-3">
          <Link to="/login?next=/tailoring" className="font-semibold underline">
            Увійдіть
          </Link>
          , щоб додати фото. Заповнене збережеться.
        </p>
      )}
      <div role="status">
        {read.isSuccess && previous && (
          <p className="mt-3">
            Готово, перевірте речі на манекені.{' '}
            <button
              type="button"
              className="min-h-11 font-semibold underline"
              onClick={() => {
                onChange(previous);
                setPrevious(undefined);
              }}
            >
              Повернути, як було
            </button>
          </p>
        )}
      </div>
      {read.error && (
        <p role="alert" className="mt-3 text-sm text-accent">
          {isDown ? 'Розпізнавання фото зараз недоступне. Одягніть манекен вручну або спробуйте пізніше.' : read.error.message}
        </p>
      )}
    </div>
  );
}
