import { DoubleSide, MeshPhysicalMaterial } from 'three';
import type { Vec } from '../cloth';
import { band, boots, button, goldMetal, leather, sabre, sash, sashEnd, skirt } from '../garments';
import { CLOTHS } from '../looks';
import { createMannequin, sleeve } from '../mannequin';
import { createBrocade, createVelvet } from '../materials';
import type { Outfit } from '../outfit';
import { cord, ring, solid, surface } from '../shapes';
import { hand, jacket, jacketArm } from '../tailoring';

const TURN = Math.PI * 2;
const TOP = 1.47;
const WAIST = 1.06;

/** Жупан, пояс, шаровари й чоботи. */
export function createCossack(): Outfit<{ sabre: 'срібний' | 'немає' }> {
  const wearer = createMannequin(0);
  const plain = createVelvet(false);
  const trimmed = createVelvet(true);
  const gold = goldMetal();
  const lacquer = leather('#0b0a0a');
  const belt = createBrocade(5, 1);
  belt.paint('#14265c');

  wearer.add(
    solid(
      surface(160, 80, (u, v) => {
        const angle = u * TURN;
        const y = TOP - v * (TOP - WAIST + 0.02);
        return jacket(angle, y, 0.008 + 0.0016 * Math.sin(angle * 6 + y * 14) * Math.min(1, v * 2));
      }),
      plain.outside,
    ),
  );
  // Комір-стійка.
  const collar = (angle: number, v: number): Vec => {
    const front = Math.max(0, Math.cos(angle)) ** 6;
    return [
      Math.sin(angle) * (0.07 + 0.004 * v),
      1.462 + v * (0.058 - 0.01 * front),
      Math.cos(angle) * (0.069 + 0.004 * v) - 0.006,
    ];
  };
  plain.outside.side = DoubleSide;
  wearer.add(
    solid(
      surface(100, 14, (u, v) => collar(u * TURN, 1 - v)),
      plain.outside,
    ),
  );
  for (const v of [0, 1]) {
    wearer.add(
      cord(
        ring(48, (angle) => collar(angle, v)),
        0.0038,
        gold,
        true,
      ),
    );
  }

  // Застібка: край поли в галуні та поперечні шнури з ґудзиками.
  const heights = Array.from({ length: 24 }, (_, index) => WAIST + (index / 23) * (TOP - WAIST));
  wearer.add(
    cord(
      heights.map((y) => jacket(0.03, y, 0.0095)),
      0.005,
      gold,
    ),
  );
  for (let index = 0; index < 7; index += 1) {
    const y = 1.135 + index * 0.047;
    const long = 0.32 + 0.1 * (index / 6);
    for (const side of [1, -1]) {
      for (const shift of [-0.006, 0.006]) {
        wearer.add(
          cord(
            [0.03, 0.12, 0.22, long].map((angle) => jacket(side * angle, y + shift * Math.sin((angle / long) * Math.PI), 0.0095)),
            0.0026,
            gold,
          ),
        );
      }
      wearer.add(button(jacket(side * (long + 0.02), y, 0.011), 0.0072, gold));
    }
    wearer.add(button(jacket(0, y, 0.014), 0.0095, gold));
  }

  for (const side of [1, -1]) {
    const arm = jacketArm(side);
    wearer.add(
      solid(
        sleeve(
          side,
          0,
          0.96,
          (angle, v) =>
            0.069 * Math.min(1, 0.62 + v * 3) ** 0.7 -
            0.022 * v +
            0.0028 * Math.sin(v * 52 + Math.sin(angle) * 2) * Math.exp(-(((v - 0.6) / 0.2) ** 2)),
          arm,
        ),
        plain.outside,
      ),
    );
    wearer.add(band(side, 0.83, 0.049, gold, arm), band(side, 0.95, 0.0465, gold, arm, 0.006), hand(side, lacquer));
  }

  wearer.add(sash(jacket, 1.115, 0.99, belt.material, 0.013));
  const knot = jacket(0.55, 1.045, 0.03);
  wearer.add(button(knot, 0.026, belt.material, 0.7));
  const ends = createBrocade(1, 2);
  ends.paint('#14265c');
  wearer.add(sashEnd(knot, 0.4, 0.02, ends.material), sashEnd(knot, 0.33, -0.035, ends.material));

  // Шаровари: широкі, зібрані над халявами.
  const cloth = new MeshPhysicalMaterial({
    color: '#0b1c4a',
    roughness: 0.6,
    sheen: 0.7,
    sheenRoughness: 0.4,
    sheenColor: '#3f62b8',
    envMapIntensity: 0.6,
    side: DoubleSide,
  });
  wearer.add(
    solid(
      surface(80, 12, (u, v) => jacket(u * TURN, 1.03 - v * 0.17, -0.004)),
      cloth,
    ),
  );
  for (const side of [1, -1]) {
    wearer.add(
      solid(
        surface(110, 60, (u, v) => {
          const angle = u * TURN;
          const full = Math.sin(Math.min(1, 0.22 + v * 0.8) * Math.PI) ** 0.7;
          const reach = 0.062 + 0.07 * full + 0.006 * full * Math.sin(angle * 11 + Math.sin(v * 5));
          return [
            side * (0.09 + 0.022 * v + 0.012 * full) + Math.sin(angle) * reach,
            0.98 - v * 0.71,
            Math.cos(angle) * reach * 1.05,
          ];
        }),
        cloth,
      ),
    );
  }
  wearer.add(boots(leather('#3d0f0a'), { top: 0.31, curl: 0.11 }));
  const blade = sabre();
  wearer.add(blade);

  const red = CLOTHS.червоний;
  plain.paint(red);
  trimmed.paint(red);
  return {
    fabrics: [
      {
        cloth: skirt({
          waist: (angle, y, grow = 0) => jacket(angle, y, grow + 0.004),
          y: WAIST,
          length: 0.47,
          fan: 4,
          gap: 0.16,
          folds: 11,
          body: [
            { center: [0, 0.95, 0], radius: [0.205, 0.2, 0.17] },
            { center: [0, 0.6, 0], radius: [0.3, 0.6, 0.25] },
          ],
        }),
        materials: [trimmed.outside, trimmed.lining],
        wind: 0.6,
      },
    ],
    wearer,
    paint: (look) => {
      blade.visible = look.sabre === 'срібний';
    },
  };
}
