import { useSyncExternalStore } from 'react';

/** Ту саму назву читає index.html, щоб сторінка одразу з'явилася в потрібних кольорах. */
const KEY = 'theme';
export type Theme = 'dark' | 'light';

const root = document.documentElement;
const listeners = new Set<() => void>();
export const currentTheme = (): Theme => (root.dataset.theme === 'light' ? 'light' : 'dark');

export function setTheme(theme: Theme) {
  root.dataset.theme = theme;
  try {
    localStorage.setItem(KEY, theme);
  } catch {
    // Сховище вимкнено в браузері: тема діє до закриття сторінки.
  }
  listeners.forEach((listener) => listener());
}

export const useTheme = () =>
  useSyncExternalStore((listener) => {
    listeners.add(listener);
    return () => listeners.delete(listener);
  }, currentTheme);
