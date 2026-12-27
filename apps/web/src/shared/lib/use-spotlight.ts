import { useEffect } from 'react';

const LIT = '.panel, .chip, .ticket-secondary, .tilt-area';

/** Один слухач на весь сайт: елемент під курсором дізнається, де саме курсор, а решту роблять стилі. */
export function useSpotlight() {
  useEffect(() => {
    let lit: HTMLElement[] = [];
    const clear = (element: HTMLElement) => {
      for (const name of ['--tilt-x', '--tilt-y']) element.style.removeProperty(name);
      // Кнопка пам'ятає місце, звідки курсор пішов: оксамит стікає туди ж.
      if (!element.matches('.ticket-secondary')) for (const name of ['--x', '--y']) element.style.removeProperty(name);
    };
    const move = (event: PointerEvent) => {
      if (event.pointerType !== 'mouse') return;
      const next: HTMLElement[] = [];
      for (let element = event.target as Element | null; element; element = element.parentElement) {
        if (!(element instanceof HTMLElement) || !element.matches(LIT)) continue;
        next.push(element);
        const { left, top, width, height } = element.getBoundingClientRect();
        const x = event.clientX - left;
        const y = event.clientY - top;
        element.style.setProperty('--x', `${x}px`);
        element.style.setProperty('--y', `${y}px`);
        if (element.matches('.tilt-area')) {
          element.style.setProperty('--tilt-x', ((x / width) * 2 - 1).toFixed(3));
          element.style.setProperty('--tilt-y', ((y / height) * 2 - 1).toFixed(3));
        }
      }
      lit.filter((element) => !next.includes(element)).forEach(clear);
      lit = next;
    };
    const leave = () => {
      lit.forEach(clear);
      lit = [];
    };
    document.addEventListener('pointermove', move, { passive: true });
    document.documentElement.addEventListener('pointerleave', leave);
    return () => {
      document.removeEventListener('pointermove', move);
      document.documentElement.removeEventListener('pointerleave', leave);
    };
  }, []);
}
