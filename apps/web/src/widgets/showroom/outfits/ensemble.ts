import type { Object3D } from 'three';
import type { Garment } from '@alterwear/shared';
import type { Fabric, Outfit } from '../outfit';
import { createCustom, type CustomOptions, type Wear } from './custom';

/** Колір речі: сталий або з вибраних на сторінці. */
type Dye<Look> = string | ((look: Look) => string);
export type Piece<Look> = [garment: Garment, style: string, fabric: Wear['fabric'], color: Dye<Look>];

type Kit<Look> = {
  add: (...items: Object3D[]) => void;
  hang: (fabric: Fabric) => void;
  /** Фарбування того, чого немає серед речей. */
  onPaint: (paint: (look: Look) => void) => void;
};

/** Готовий костюм зі звичайних речей і власних деталей. */
export function ensemble<Look>(
  pieces: Piece<Look>[],
  options: CustomOptions,
  decorate: (kit: Kit<Look>) => void = () => {},
): Outfit<Look> {
  const base = createCustom(
    pieces.map(([garment, style, fabric]) => ({ garment, style, fabric })),
    options,
  );
  const paints: ((look: Look) => void)[] = [
    (look) => base.paint(pieces.map(([, , , color]) => (typeof color === 'string' ? color : color(look)))),
  ];
  decorate({
    add: (...items) => base.wearer.add(...items),
    hang: (fabric) => base.fabrics.push(fabric),
    onPaint: (paint) => paints.push(paint),
  });
  return { fabrics: base.fabrics, wearer: base.wearer, paint: (look) => paints.forEach((paint) => paint(look)) };
}
