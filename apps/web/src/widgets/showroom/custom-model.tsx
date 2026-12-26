import type { Audience, TailoringPart } from '@alterwear/shared';
import { useEffect, useRef, useState } from 'react';
import { currentTheme, useTheme } from '@/shared/lib/theme';
import { cutting } from './mannequin';
import { ModelViewer } from './model-viewer';
import { createCustom, type CustomLook } from './outfits/custom';
import { createStage, type Stage } from './stage';

type Props = { audience: Audience; parts: TailoringPart[]; className: string };

/** Манекен у речах, які вибрав клієнт. Колір змінюється одразу, а для іншого крою тканина лягає наново. */
export default function CustomModel({ audience, parts, className }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const stage = useRef<Stage<CustomLook>>(null);
  const [state, setState] = useState<'loading' | 'ready' | 'failed'>('loading');
  const [zoom, setZoom] = useState(0);
  const theme = useTheme();
  const cut = JSON.stringify(parts.map(({ garment, style, fabric }) => ({ garment, style, fabric })));
  const colors = JSON.stringify(parts.map(({ color, shade }) => shade ?? color));

  useEffect(() => {
    // Кольори додаємо окремо, щоб від них крій не змінювався.
    const plain = (JSON.parse(cut) as TailoringPart[]).map((part) => ({ ...part, color: 'чорний' as const }));
    const outfit = cutting(audience, () => createCustom(plain));
    if (stage.current) {
      stage.current.wear(outfit, audience);
      return;
    }
    try {
      stage.current = createStage(canvas.current!, outfit, {
        isStill: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
        theme: currentTheme(),
        view: 'viewer',
        figure: audience,
        onReady: () => setState('ready'),
      });
    } catch {
      // Немає WebGL: заявку можна скласти й без манекена.
      queueMicrotask(() => setState('failed'));
    }
  }, [cut, audience]);
  useEffect(() => stage.current?.setLook(JSON.parse(colors) as CustomLook), [colors, cut, audience]);
  useEffect(() => stage.current?.setZoom(zoom), [zoom]);
  useEffect(() => stage.current?.setTheme(theme), [theme]);
  useEffect(
    () => () => {
      stage.current?.dispose();
      stage.current = null;
    },
    [],
  );

  return (
    <ModelViewer
      canvas={canvas}
      label="Манекен у вибраних речах"
      isReady={state === 'ready'}
      zoom={zoom}
      onZoom={setZoom}
      onTurn={(angle) => stage.current?.turn(angle)}
    >
      <div className={`grid place-items-center rounded-3xl bg-ground p-6 text-center text-muted ${className}`}>
        {state === 'failed' ? 'Цей браузер не показує 3D, але річ за річчю образ можна скласти нижче.' : 'Одягаємо манекен…'}
      </div>
    </ModelViewer>
  );
}
