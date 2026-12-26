import { ITEM_CODE } from '@alterwear/shared';
import { useEffect, useId, useRef, useState } from 'react';
import { codeFrom } from '@/shared/lib/item-code';
import { Button } from './button';
import { inputClass } from './field';

type Props = { onCode: (code: string) => void };

/** Сканує етикетки камерою, а без камери приймає код із клавіатури. */
export function CodeScanner({ onCode }: Props) {
  const [text, setText] = useState('');
  const [isOpen, setIsOpen] = useState(false);
  const [error, setError] = useState<string>();
  const id = useId();
  return (
    <div>
      <form
        className="flex flex-wrap gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          const code = codeFrom(text);
          const isCode = ITEM_CODE.test(code);
          setError(isCode ? undefined : code ? 'Код: літери, цифри й дефіс, від 2 до 20 символів' : 'Введіть код із бирки');
          if (!isCode) return;
          onCode(code);
          setText('');
        }}
      >
        <input
          aria-label="Код речі"
          placeholder="Код із бирки"
          autoCapitalize="characters"
          autoComplete="off"
          aria-invalid={Boolean(error)}
          aria-describedby={error ? id : undefined}
          className={`${inputClass} min-w-0 flex-1 basis-40`}
          value={text}
          onChange={(event) => {
            setText(event.target.value);
            setError(undefined);
          }}
        />
        <Button type="submit" variant="secondary">
          Додати
        </Button>
        <Button variant="secondary" aria-expanded={isOpen} onClick={() => setIsOpen(!isOpen)}>
          {isOpen ? 'Закрити камеру' : 'Сканувати камерою'}
        </Button>
      </form>
      {error && (
        <p id={id} role="alert" className="mt-1.5 text-sm text-accent">
          {error}
        </p>
      )}
      {isOpen && <Camera onCode={onCode} />}
    </div>
  );
}

const PAUSE = 200;
const SIDE = 480;

function Camera({ onCode }: Props) {
  const video = useRef<HTMLVideoElement>(null);
  const [error, setError] = useState<string>();
  const report = useRef(onCode);
  useEffect(() => {
    report.current = onCode;
  });

  useEffect(() => {
    let stream: MediaStream | undefined;
    let timer: number | undefined;
    let isActive = true;
    let last = '';

    const start = async () => {
      const [{ decodeQR }, camera] = await Promise.all([
        import('qr/decode.js'),
        navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } }),
      ]);
      stream = camera;
      if (!isActive) return stop();
      const element = video.current!;
      element.srcObject = stream;
      await element.play();
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = SIDE;
      const context = canvas.getContext('2d', { willReadFrequently: true })!;
      const look = () => {
        // Рамка на екрані квадратна, тому й розпізнаємо лише середину кадру.
        const side = Math.min(element.videoWidth, element.videoHeight);
        context.drawImage(
          element,
          (element.videoWidth - side) / 2,
          (element.videoHeight - side) / 2,
          side,
          side,
          0,
          0,
          SIDE,
          SIDE,
        );
        try {
          const code = codeFrom(decodeQR(context.getImageData(0, 0, SIDE, SIDE)));
          // Та сама етикетка лишається в кадрі, повідомляємо про неї один раз.
          if (code !== last) {
            last = code;
            navigator.vibrate?.(80);
            report.current(code);
          }
        } catch {
          // У кадрі немає етикетки.
        }
        timer = window.setTimeout(look, PAUSE);
      };
      look();
    };
    const stop = () => {
      window.clearTimeout(timer);
      stream?.getTracks().forEach((track) => track.stop());
    };
    start().catch(() => {
      if (isActive) setError('Камера недоступна. Дозвольте її в браузері або введіть код із бирки.');
    });
    return () => {
      isActive = false;
      stop();
    };
  }, []);

  if (error) {
    return (
      <p role="alert" className="mt-3 text-accent">
        {error}
      </p>
    );
  }
  return (
    <figure className="mt-3 max-w-xs">
      <video ref={video} muted playsInline className="aspect-square w-full rounded-2xl bg-black object-cover" />
      <figcaption className="mt-2 text-sm text-muted">Наведіть камеру на етикетку. Речі додаються одна за одною.</figcaption>
    </figure>
  );
}
