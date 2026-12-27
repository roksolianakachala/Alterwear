import { Fragment, useEffect, useState } from 'react';
import { translate } from '@/shared/i18n/translate';

const SECONDS_PER_LETTER = 0.075;
const PAUSE = 0.08;

/** Текст, який пишеться на очах. Чекає на шрифт, а з налаштуванням зменшеного руху з'являється одразу. */
export function Handwriting({ text: source, onWritten }: { text: string; onWritten: () => void }) {
  const [isFontReady, setIsFontReady] = useState(false);
  const text = translate(source);
  const words = text.split(' ');

  useEffect(() => {
    let isActive = true;
    const begin = () => {
      if (!isActive) return;
      setIsFontReady(true);
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) onWritten();
    };
    // Без шрифту теж починаємо, щоб заголовок не зник зовсім.
    const timer = setTimeout(begin, 1500);
    void document.fonts.load('1em "Great Vibes"', text).then(begin, begin);
    return () => {
      isActive = false;
      clearTimeout(timer);
    };
  }, [text, onWritten]);

  return words.map((word, index) => {
    const before = words.slice(0, index);
    const delay = before.join('').length * SECONDS_PER_LETTER + index * PAUSE;
    const style = { '--pen-time': `${word.length * SECONDS_PER_LETTER}s`, '--pen-delay': `${delay}s` };
    return (
      <Fragment key={index}>
        <span
          style={style as React.CSSProperties}
          className={isFontReady ? 'pen' : 'opacity-0'}
          onAnimationEnd={index === words.length - 1 ? onWritten : undefined}
        >
          {word}
        </span>
        {index < words.length - 1 && ' '}
      </Fragment>
    );
  });
}
