import type { Audience } from '@alterwear/shared';
import { useEffect, useRef, useState } from 'react';
import { currentTheme, useTheme } from '@/shared/lib/theme';
import type { Outfit } from './outfit';
import { createStage, type Stage } from './stage';

type Fitting = {
  audience: Audience;
  /** Опис крою. Коли він змінюється, манекен перевдягають і тканина лягає наново. */
  cut: string;
  /** Кольори речей. Вони змінюються одразу. */
  colors: string[];
  sew: (cut: string, audience: Audience) => Outfit<string[]> | Promise<Outfit<string[]>>;
};

/** Манекен, на якому речі міняють по одній. */
export function useFitting({ audience, cut, colors, sew }: Fitting) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const stage = useRef<Stage<string[]>>(null);
  const [state, setState] = useState<'loading' | 'ready' | 'failed'>('loading');
  const [zoom, setZoom] = useState(0);
  const theme = useTheme();
  const palette = JSON.stringify(colors);
  const latest = useRef(palette);

  useEffect(() => {
    latest.current = palette;
    stage.current?.setLook(JSON.parse(palette) as string[]);
  }, [palette]);
  useEffect(() => {
    let isStale = false;
    const dress = (outfit: Outfit<string[]>) => {
      if (isStale) return;
      if (stage.current) stage.current.wear(outfit, audience);
      else
        stage.current = createStage(canvas.current!, outfit, {
          isStill: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
          theme: currentTheme(),
          view: 'viewer',
          figure: audience,
          onReady: () => setState('ready'),
        });
      stage.current.setLook(JSON.parse(latest.current) as string[]);
    };
    // Немає WebGL або зв'язку: вибирати речі можна й без манекена.
    Promise.resolve(sew(cut, audience))
      .then(dress)
      .catch(() => !isStale && !stage.current && setState('failed'));
    return () => {
      isStale = true;
    };
  }, [cut, audience, sew]);
  useEffect(() => stage.current?.setZoom(zoom), [zoom]);
  useEffect(() => stage.current?.setTheme(theme), [theme]);
  useEffect(
    () => () => {
      stage.current?.dispose();
      stage.current = null;
    },
    [],
  );

  return { state, viewer: { canvas, zoom, onZoom: setZoom, onTurn: (angle: number) => stage.current?.turn(angle) } };
}
