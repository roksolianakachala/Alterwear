import { useEffect, useRef, type RefObject } from 'react';
import { currentTheme, useTheme } from '@/shared/lib/theme';
import type { CloakColor, MaskColor } from './looks';
import { createHoodedCloak } from './outfits/hooded-cloak';
import { createStage, type Stage } from './stage';

type Scene3d = Stage<{ cloak: CloakColor; mask: MaskColor }>;

type Props = { cloak: CloakColor; mask: MaskColor; track: RefObject<HTMLElement | null> };

/** 3D-сцена за текстом. track це блок, прокручування якого повертає костюм. */
export default function Showroom({ cloak, mask, track }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const scene = useRef<Scene3d>(null);
  const theme = useTheme();

  useEffect(() => {
    const element = canvas.current;
    if (!element) return;
    const isStill = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let showroom: Scene3d;
    try {
      showroom = createStage(element, createHoodedCloak(), {
        isStill,
        theme: currentTheme(),
        view: 'page',
        onReady: () => {
          element.dataset.ready = '';
        },
      });
    } catch {
      // Немає WebGL: сторінка лишається повноцінною, просто без сцени.
      element.hidden = true;
      return;
    }
    scene.current = showroom;

    const onScroll = () => {
      const box = track.current?.getBoundingClientRect();
      if (!box) return;
      const distance = box.height - window.innerHeight;
      showroom.setProgress(distance > 0 ? Math.min(1, Math.max(0, -box.top / distance)) : 0);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      showroom.dispose();
      scene.current = null;
    };
  }, [track]);

  useEffect(() => scene.current?.setLook({ cloak, mask }), [cloak, mask]);
  useEffect(() => scene.current?.setTheme(theme), [theme]);

  return (
    <canvas
      ref={canvas}
      aria-hidden="true"
      className="relative size-full opacity-0 transition-opacity duration-700 data-ready:opacity-100"
    />
  );
}
