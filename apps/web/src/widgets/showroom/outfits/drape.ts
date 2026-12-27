import type { Material } from 'three';
import type { Ellipsoid, Vec } from '../cloth';
import { button, CAPE_SPREAD, createCape, goldMetal } from '../garments';
import { torso } from '../mannequin';
import { tagged, type Fabric } from '../outfit';
import { cord } from '../shapes';
import type { Shell } from '../tailoring';
import { createHood } from './hooded-cloak';

const TURN = Math.PI * 2;

type Drape = {
  /** Де плащ лежить на плечах. */
  line: (angle: number) => Vec;
  /** Що під ним: пишна спідниця чи довга мантія відводять тканину від ніг. */
  under?: Ellipsoid;
  /** Верхній шар на грудях: по ньому лежить ланцюжок. */
  outer: Shell;
  materials: Material[];
  hood?: Material[];
  isHooded?: boolean;
};

/** Плащ із двома застібками й ланцюжком, з каптуром або без. */
export function drape({ line, under, outer, materials, hood = materials, isHooded = false }: Drape) {
  const cloth = materials[0]!;
  const gold = goldMetal();
  const trim = tagged('shoulders');
  const fabrics: Fabric[] = [{ slot: 'shoulders', cloth: createCape(line, under, under ? 2.2 : 3.5), materials, wind: 0.7 }];
  const edge = (index: number) => Math.PI - CAPE_SPREAD + (index / 39) * CAPE_SPREAD * 2;
  trim.add(
    cord(
      Array.from({ length: 40 }, (_, index) => line(edge(index))),
      0.011,
      cloth,
    ),
  );
  const from = Math.PI - CAPE_SPREAD;
  for (const side of [1, -1]) {
    const [x, y, z] = line(side * from);
    trim.add(button([x, y, z + 0.008], 0.016, gold, 0.6));
  }
  trim.add(
    cord(
      Array.from({ length: 13 }, (_, index): Vec => {
        const t = index / 12;
        const [x, y, z] = line((t - 0.5) * 2 * from);
        return outer(Math.atan2(x, z), y - 0.035 * Math.sin(t * Math.PI), 0.016);
      }),
      0.0032,
      gold,
    ),
  );
  if (isHooded) {
    fabrics.push(raiseHood(hood));
    trim.add(hoodSeam(hood[0]!));
  }
  return { fabrics, trim };
}

export const raiseHood = (materials: Material[]): Fabric => ({ slot: 'hood', cloth: createHood(), materials, wind: 0.8 });

/** Шов, яким каптур пришито до плаща. */
export const hoodSeam = (material: Material) =>
  cord(
    Array.from({ length: 48 }, (_, index) => torso(0.42 + (index / 47) * (TURN - 0.84), 1.45, 0.02)),
    0.018,
    material,
  );
