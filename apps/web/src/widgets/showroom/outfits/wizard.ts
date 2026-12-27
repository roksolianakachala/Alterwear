import { DoubleSide } from 'three';
import type { Ellipsoid, Vec } from '../cloth';
import {
  band,
  boots,
  button,
  createPointedHat,
  drawStars,
  goldMetal,
  hangingSleeve,
  leather,
  sash,
  sashEnd,
  skirt,
  staff,
} from '../garments';
import { CLOTHS, FELTS, type FeltColor } from '../looks';
import { createMannequin, raisedArm, sleeve } from '../mannequin';
import { createBrocade, createVelvet } from '../materials';
import { tagged, type Outfit } from '../outfit';
import { cord, ring, solid, surface } from '../shapes';
import { fist, hand, jacket, jacketArm } from '../tailoring';

const TURN = Math.PI * 2;
const WAIST = 1.06;

const legs: Ellipsoid[] = [
  { center: [0, 0.95, 0], radius: [0.2, 0.2, 0.16] },
  { center: [0, 0.1, 0], radius: [0.33, 0.95, 0.3] },
];

export type WizardLook = { hat: Extract<FeltColor, 'чорний' | 'синій'>; staff: 'коричневий' | 'немає' };

export function createWizard(): Outfit<WizardLook> {
  const wearer = createMannequin(0);
  const plain = createVelvet(false);
  const starry = createVelvet(drawStars);
  const trailing = createVelvet(drawStars);
  const chest = createVelvet(drawStars);
  const gold = goldMetal();
  const lacquer = leather('#0b0a0a');
  chest.outside.side = DoubleSide;
  for (const texture of [
    chest.outside.map,
    chest.outside.roughnessMap,
    chest.outside.metalnessMap,
    chest.outside.sheenColorMap,
  ]) {
    // Кайма потрібна лише на подолі.
    texture?.repeat.set(1, 0.5);
    texture?.offset.set(0, 0.45);
  }

  wearer.add(
    solid(
      surface(140, 60, (u, v) => {
        const angle = u * TURN;
        return jacket(angle, 1.465 - v * 0.43, 0.008 + 0.004 * Math.sin(angle * 14) * Math.max(0, v - 0.3));
      }),
      chest.outside,
    ),
  );
  // Пелерина на плечах.
  const mantle = (angle: number, v: number): Vec => {
    const y = 1.47 - 0.17 * v ** 1.25 - 0.045 * v * Math.max(0, Math.cos(angle)) ** 3;
    const [x, , z] = jacket(angle, Math.max(1.33, 1.47 - 0.13 * v), 0.022 + 0.024 * v ** 2);
    return [x * (1 + 0.16 * v ** 2), y, z];
  };
  wearer.add(
    solid(
      surface(160, 30, (u, v) => mantle(u * TURN, v)),
      plain.outside,
    ),
  );
  wearer.add(
    cord(
      ring(90, (angle) => mantle(angle, 1)),
      0.005,
      gold,
      true,
    ),
    cord(
      ring(90, (angle) => mantle(angle, 0.9)),
      0.0024,
      gold,
      true,
    ),
  );
  plain.outside.side = DoubleSide;
  const collar = (angle: number, v: number): Vec => {
    const back = (1 - Math.cos(angle)) / 2;
    const height = 0.03 + 0.05 * back;
    return [Math.sin(angle) * (0.072 + v * 0.016), 1.462 + v * height, Math.cos(angle) * (0.07 + v * 0.018) - 0.006];
  };
  wearer.add(
    solid(
      surface(100, 14, (u, v) => collar(u * TURN, 1 - v)),
      plain.outside,
    ),
  );
  wearer.add(
    cord(
      ring(64, (angle) => collar(angle, 1)),
      0.0038,
      gold,
      true,
    ),
  );
  const [, , brooch] = mantle(0, 0.12);
  wearer.add(button([0, 1.452, brooch + 0.006], 0.019, gold));

  const holding = raisedArm(-1);
  for (const side of [1, -1]) {
    const arm = side < 0 ? holding : jacketArm(side);
    wearer.add(
      solid(
        sleeve(side, 0, 0.95, (_, v) => 0.064 - v * 0.022, arm),
        plain.outside,
      ),
    );
    wearer.add(band(side, 0.94, 0.0425, gold, arm, 0.005));
  }
  wearer.add(hand(1, lacquer), fist(-1, lacquer));

  const belt = createBrocade(5, 1);
  belt.paint('#2c1206');
  wearer.add(sash(jacket, 1.1, 1.03, belt.material, 0.013));
  const knot = jacket(0.35, 1.06, 0.03);
  wearer.add(
    button(knot, 0.02, belt.material, 0.7),
    sashEnd(knot, 0.42, 0.02, belt.material),
    sashEnd(knot, 0.34, -0.03, belt.material),
  );
  wearer.add(boots(leather('#1a100a'), { top: 0.25, curl: 0.09 }));

  const { hat, paint: paintHat } = createPointedHat();
  const wood = staff(-1);
  wearer.add(tagged('head', hat), tagged('hand', wood));

  for (const velvet of [plain, starry, trailing, chest]) velvet.paint(CLOTHS.синій);
  return {
    fabrics: [
      {
        cloth: skirt({ waist: jacket, y: WAIST, length: 1.0, fan: 4, body: legs, folds: 12, depth: 0.11, flare: 1.4 }),
        materials: [starry.outside, starry.lining],
        wind: 0.6,
      },
      {
        cloth: hangingSleeve(1, [{ center: [0.275, 0.99, 0.04], radius: [0.055, 0.14, 0.075] }, ...legs], { length: 0.5 }),
        materials: [trailing.outside, trailing.lining],
        wind: 0.7,
      },
    ],
    wearer,
    paint: (look) => {
      paintHat(FELTS[look.hat]);
      wood.visible = look.staff === 'коричневий';
    },
  };
}
