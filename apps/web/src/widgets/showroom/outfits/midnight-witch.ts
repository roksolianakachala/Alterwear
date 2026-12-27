import { DoubleSide, MeshPhysicalMaterial, SphereGeometry } from 'three';
import type { Ellipsoid } from '../cloth';
import { band, boots, button, createPointedHat, goldMetal, hangingSleeve, leather, raggedHem, skirt, staff } from '../garments';
import { CLOTHS, FELTS, type FeltColor } from '../looks';
import { armPath, createMannequin, raisedArm, sleeve, torso } from '../mannequin';
import { createLace, createVelvet } from '../materials';
import { tagged, type Outfit } from '../outfit';
import { cord, ring, solid, surface } from '../shapes';
import { fist, hand } from '../tailoring';

const TURN = Math.PI * 2;
const WAIST = 1.075;
const TOP = 1.36;

const hips: Ellipsoid[] = [
  { center: [0, 1.0, 0], radius: [0.165, 0.16, 0.13] },
  { center: [0, 0.1, 0], radius: [0.34, 0.95, 0.32] },
];

/** Корсет: виріз серцем, мис на талії. */
const bodice = (angle: number, v: number, grow = 0.007) => {
  const front = Math.max(0, Math.cos(angle));
  const top = TOP - 0.03 * Math.exp(-((Math.sin(angle) / 0.2) ** 2)) * (front > 0 ? 1 : 0);
  const y = top + (WAIST - 0.02 - 0.09 * front ** 10 - top) * v;
  const [x, , z] = torso(angle, Math.max(y, 1.06), grow);
  const point = torso(angle, y, 0);
  return [x, y, y > 1.06 ? z : Math.max(z, point[2]) + (1.06 - y) * 0.35] as [number, number, number];
};

export type WitchLook = { hat: Extract<FeltColor, 'чорний' | 'синій'>; staff: 'коричневий' | 'немає' };

export function createMidnightWitch(): Outfit<WitchLook> {
  const wearer = createMannequin();
  const plain = createVelvet(false);
  const tattered = createVelvet(false);
  const trailing = createVelvet(false);
  const gold = goldMetal();
  const lacquer = leather('#0b0a0a');
  const satin = new MeshPhysicalMaterial({
    color: '#0c0810',
    roughness: 0.36,
    sheen: 0.4,
    sheenColor: '#6c4a94',
    envMapIntensity: 1.2,
    side: DoubleSide,
  });
  for (const [velvet, tatters, depth] of [
    [tattered, 26, 0.26],
    [trailing, 9, 0.42],
  ] as const) {
    const alphaMap = raggedHem(tatters, depth);
    for (const material of [velvet.outside, velvet.lining]) {
      material.alphaMap = alphaMap;
      material.alphaTest = 0.5;
    }
  }

  // Чорна обірвана нижня спідниця.
  const under = new MeshPhysicalMaterial({
    color: '#0a080d',
    roughness: 0.8,
    sheen: 0.5,
    sheenColor: '#4b3a63',
    envMapIntensity: 0.4,
    side: DoubleSide,
    alphaMap: raggedHem(34, 0.16),
    alphaTest: 0.5,
  });
  wearer.add(
    solid(
      surface(240, 40, (u, v) => {
        const angle = u * TURN;
        const y = WAIST - v * 0.99;
        const reach = 0.1 + 0.2 * Math.sin((v * Math.PI) / 2) ** 0.8 + 0.012 * v * Math.sin(angle * 22);
        return [Math.sin(angle) * (reach + 0.015), y, Math.cos(angle) * reach];
      }),
      under,
    ),
  );

  wearer.add(
    solid(
      surface(128, 48, (u, v) => bodice(u * TURN, v)),
      plain.outside,
    ),
  );
  const panel = (v: number) => 0.34 - v * 0.2;
  wearer.add(
    solid(
      surface(32, 40, (u, v) => bodice((u - 0.5) * 2 * panel(v), v, 0.0095)),
      satin,
    ),
  );
  for (let index = 0; index < 7; index += 1) {
    const v = 0.08 + index * 0.12;
    const next = v + 0.12;
    for (const side of [1, -1]) {
      const from = side * panel(v) * 1.04;
      const to = -side * panel(next) * 1.04;
      if (index < 6) {
        wearer.add(
          cord(
            [0, 0.25, 0.5, 0.75, 1].map((t) => bodice(from + (to - from) * t, v + 0.12 * t, side > 0 ? 0.016 : 0.014)),
            0.0021,
            gold,
          ),
        );
      }
      wearer.add(button(bodice(from, v, 0.012), 0.005, gold, 1));
    }
  }
  const lace = createLace(14);
  lace.color.set('#1b1322');
  wearer.add(
    solid(
      surface(280, 8, (u, v) => {
        const angle = u * TURN;
        const [x, y, z] = bodice(angle, 0, 0.01 + v * (0.012 + 0.006 * Math.sin(angle * 36)));
        return [x, y + 0.026 - v * 0.05, z];
      }),
      lace,
    ),
    cord(
      ring(80, (angle) => bodice(angle, 0, 0.0095)),
      0.0038,
      gold,
      true,
    ),
  );
  // Оксамитка з підвіскою на шиї.
  wearer.add(
    solid(
      surface(64, 6, (u, v) => torso(u * TURN, 1.525 - v * 0.02, 0.0025)),
      satin,
    ),
  );
  const gem = solid(
    new SphereGeometry(1, 24, 18),
    new MeshPhysicalMaterial({ color: '#7a35d0', roughness: 0.06, clearcoat: 1, envMapIntensity: 2.4 }),
  );
  gem.scale.set(0.009, 0.0125, 0.006);
  gem.position.set(...torso(0, 1.503, 0.007));
  wearer.add(gem);

  const holding = raisedArm(-1);
  for (const side of [1, -1]) {
    const arm = side < 0 ? holding : armPath(side);
    wearer.add(
      solid(
        sleeve(
          side,
          0,
          0.94,
          (angle, v) =>
            0.054 +
            0.012 * Math.sin(Math.min(1, v * 3.2) * Math.PI) -
            0.017 * v +
            0.0016 * Math.sin(v * 40 + Math.sin(angle) * 2),
          arm,
        ),
        plain.outside,
      ),
      band(side, 0.93, 0.038, gold, arm),
    );
  }
  wearer.add(hand(1, lacquer), fist(-1, lacquer));
  wearer.add(boots(leather('#0f0b12'), { top: 0.3 }));

  const { hat, paint: paintHat } = createPointedHat();
  const wand = staff(-1);
  wearer.add(tagged('head', hat), tagged('hand', wand));

  const purple = CLOTHS.фіолетовий;
  for (const velvet of [plain, tattered, trailing]) velvet.paint(purple);
  return {
    fabrics: [
      {
        cloth: skirt({ waist: torso, y: WAIST, length: 0.98, fan: 4.4, body: hips, folds: 14, depth: 0.12 }),
        materials: [tattered.outside, tattered.lining],
        wind: 0.7,
      },
      {
        cloth: hangingSleeve(1, [{ center: [0.29, 1.0, 0.055], radius: [0.05, 0.14, 0.075] }, ...hips], {
          y: 1.12,
          length: 0.52,
        }),
        materials: [trailing.outside, trailing.lining],
        wind: 0.8,
      },
    ],
    wearer,
    paint: (look) => {
      paintHat(FELTS[look.hat]);
      wand.visible = look.staff === 'коричневий';
    },
  };
}
