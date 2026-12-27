import { DoubleSide, Group, MeshPhysicalMaterial } from 'three';
import type { Vec } from '../cloth';
import { band, boots, button, goldMetal, leather, sabre, sash, sashEnd, skirt } from '../garments';
import { CLOTHS, FELTS, type FeltLook } from '../looks';
import { createMannequin, sleeve } from '../mannequin';
import { createLace, createVelvet } from '../materials';
import { tagged, type Outfit } from '../outfit';
import { cord, ring, solid, surface } from '../shapes';
import { hand, jacket, jacketArm, trousers } from '../tailoring';

const TURN = Math.PI * 2;
const TOP = 1.468;
const WAIST = 1.06;
/** Край поли: камзол не застібнутий, видно жилет і сорочку. */
const open = (y: number) => 0.3 + 0.16 * ((y - WAIST) / (TOP - WAIST)) ** 1.4;

/** Трикутний капелюх: криси загнуті з трьох боків, ріг дивиться вперед. */
export function createTricorn() {
  const felt = new MeshPhysicalMaterial({
    roughness: 0.9,
    sheen: 0.4,
    sheenRoughness: 0.5,
    envMapIntensity: 0.5,
    side: DoubleSide,
  });
  const gold = goldMetal();
  const hat = new Group();
  const brim = (angle: number, v: number): Vec => {
    const fold = ((1 - Math.cos(angle * 3)) / 2) ** 0.75;
    const wide = 0.108 - 0.02 * fold;
    const lean = fold * 1.42;
    const reach = v * wide * Math.cos(lean);
    return [
      Math.sin(angle) * (0.088 + reach),
      v * wide * Math.sin(lean) - 0.01 * v * (1 - fold),
      Math.cos(angle) * (0.106 + reach),
    ];
  };
  hat.add(
    solid(
      surface(180, 20, (u, v) => brim(u * TURN, v)),
      felt,
    ),
  );
  hat.add(
    solid(
      surface(80, 30, (u, v) => {
        const angle = u * TURN;
        const round = Math.min(1, (1 - v) * 1.0001);
        const reach = Math.sqrt(Math.max(0, 1 - round ** 3.4));
        return [Math.sin(angle) * 0.088 * reach, 0.085 * round, Math.cos(angle) * 0.106 * reach];
      }),
      felt,
    ),
  );
  hat.add(
    cord(
      ring(120, (angle) => brim(angle, 1)),
      0.0038,
      gold,
      true,
    ),
  );
  const cockade = button(brim(Math.PI / 3, 0.62), 0.014, gold);
  cockade.rotation.y = Math.PI / 3;
  hat.add(cockade);
  hat.position.set(0, 1.71, 0.004);
  hat.rotation.x = -0.06;
  const paint = (look: FeltLook) => {
    felt.color.set(look.felt);
    felt.sheenColor.set(look.sheen);
  };
  return { hat, paint };
}

export type PirateLook = { coat: 'синій' | 'червоний'; hat: 'чорний' | 'коричневий'; sabre: 'срібний' | 'немає' };

export function createPirateCaptain(): Outfit<PirateLook> {
  const wearer = createMannequin(0);
  const plain = createVelvet(false);
  const trimmed = createVelvet(true);
  const gold = goldMetal();
  const linen = new MeshPhysicalMaterial({
    color: '#e6dcc8',
    roughness: 0.85,
    sheen: 0.2,
    envMapIntensity: 0.45,
    side: DoubleSide,
  });
  const waistcoat = createVelvet(false);
  waistcoat.paint({ velvet: '#2c1a10', sheen: '#6b452a', lining: '#120a06', swatch: '' });
  const silk = new MeshPhysicalMaterial({
    color: '#6d0a1b',
    roughness: 0.45,
    sheen: 0.6,
    sheenRoughness: 0.35,
    sheenColor: '#c2404f',
    envMapIntensity: 0.8,
    side: DoubleSide,
  });
  const lacquer = leather('#0b0a0a');

  // Камзол до талії. Нижче поли з живої тканини.
  plain.outside.side = DoubleSide;
  wearer.add(
    solid(
      surface(160, 80, (u, v) => {
        const y = TOP - v * (TOP - WAIST + 0.02);
        const gap = open(Math.max(WAIST, y));
        return jacket(gap + u * (TURN - gap * 2), y, 0.008);
      }),
      plain.outside,
    ),
  );
  const heights = Array.from({ length: 24 }, (_, index) => WAIST + (index / 23) * (TOP - WAIST));
  for (const side of [1, -1]) {
    wearer.add(
      cord(
        heights.map((y) => jacket(side * open(y), y, 0.0095)),
        0.0055,
        gold,
      ),
      cord(
        heights.map((y) => jacket(side * (open(y) + 0.17), y, 0.0095)),
        0.0028,
        gold,
      ),
    );
    for (let index = 0; index < 7; index += 1) {
      const y = 1.1 + index * 0.048;
      wearer.add(button(jacket(side * (open(y) + 0.085), y, 0.013), 0.0105, gold));
      wearer.add(
        cord(
          [0.02, 0.06, 0.11, 0.15].map((shift) => jacket(side * (open(y) + shift), y, 0.0095)),
          0.0022,
          gold,
        ),
      );
    }
  }
  wearer.add(
    cord(
      ring(48, (angle) => jacket(0.44 + (angle / TURN) * (TURN - 0.88), TOP + 0.002, 0.006)),
      0.0085,
      plain.outside,
    ),
  );

  // Сорочка, жилет і мереживне жабо.
  wearer.add(
    solid(
      surface(80, 40, (u, v) => jacket((u - 0.5) * 1.5, 1.476 - v * 0.2, -0.004)),
      linen,
    ),
  );
  wearer.add(
    solid(
      surface(80, 50, (u, v) => {
        const angle = (u - 0.5) * 1.6;
        const top = 1.31 + 0.15 * Math.min(1, Math.abs(angle) * 1.4);
        return jacket(angle, top + (1.0 - top) * v, 0.0015);
      }),
      waistcoat.outside,
    ),
  );
  for (let index = 0; index < 5; index += 1) wearer.add(button(jacket(0, 1.14 + index * 0.04, 0.004), 0.007, gold));
  wearer.add(
    solid(
      surface(100, 12, (u, v) => {
        const angle = u * TURN;
        return [Math.sin(angle) * (0.0625 + v * 0.008), 1.512 - v * 0.05, Math.cos(angle) * (0.063 + v * 0.01) - 0.003];
      }),
      linen,
    ),
  );
  const lace = createLace(5);
  for (const [y, wide, drop] of [
    [1.36, 0.06, 0.085],
    [1.405, 0.053, 0.08],
    [1.45, 0.045, 0.075],
  ] as const) {
    wearer.add(
      solid(
        surface(90, 10, (u, v) => {
          const across = (u - 0.5) * 2;
          const [, , z] = jacket(across * 0.3, y, 0);
          const wave = Math.sin(across * 14) * 0.011 * (0.3 + v);
          return [across * wide * (0.55 + v * 0.55), y - v * drop, z + 0.014 + v * 0.014 + wave];
        }),
        lace,
      ),
    );
  }
  const brooch = button([0, 1.462, 0.084], 0.012, gold);
  wearer.add(brooch);

  const cuffLace = createLace(9);
  for (const side of [1, -1]) {
    const arm = jacketArm(side);
    wearer.add(
      solid(
        sleeve(
          side,
          0,
          0.8,
          (angle, v) =>
            0.066 * Math.min(1, 0.62 + v * 3) ** 0.7 -
            0.012 * v +
            0.0022 * Math.sin(v * 46 + Math.sin(angle) * 2) * Math.exp(-(((v - 0.62) / 0.16) ** 2)),
          arm,
        ),
        plain.outside,
      ),
    );
    // Широкий відкладний манжет.
    wearer.add(
      solid(
        sleeve(side, 0.66, 0.9, (_, v) => 0.074 + 0.01 * (1 - v), arm),
        plain.outside,
      ),
    );
    wearer.add(
      solid(
        sleeve(side, 0.8, 0.9, (_, v) => 0.045 + 0.029 * v, arm),
        plain.outside,
      ),
    );
    wearer.add(band(side, 0.665, 0.083, gold, arm), band(side, 0.9, 0.073, gold, arm));
    for (const angle of [-0.5, 0.5, 1.5]) {
      const at = arm.getPointAt(0.78);
      wearer.add(button([at.x + side * Math.sin(angle) * 0.079, at.y, at.z + Math.cos(angle) * 0.079], 0.0085, gold));
    }
    wearer.add(
      solid(
        sleeve(side, 0.86, 1, (angle, v) => 0.04 + v * (0.026 + 0.009 * Math.sin(angle * 13)), arm, 128),
        cuffLace,
      ),
    );
    wearer.add(hand(side, lacquer));
  }

  wearer.add(sash(jacket, 1.1, 1.0, silk, 0.012));
  const knot = jacket(-0.5, 1.045, 0.028);
  wearer.add(button(knot, 0.024, silk, 0.7), sashEnd(knot, 0.36, -0.03, silk), sashEnd(knot, 0.3, 0.025, silk));

  const wool = new MeshPhysicalMaterial({ color: '#171112', roughness: 0.9, sheen: 0.2, envMapIntensity: 0.4, side: DoubleSide });
  wearer.add(tagged('bottom', trousers(wool, 0.4), boots(leather('#24140d'), { top: 0.45, hasCuff: true })));

  const { hat, paint: paintHat } = createTricorn();
  const blade = sabre();
  wearer.add(tagged('head', hat), tagged('belt', blade));

  return {
    fabrics: [
      {
        cloth: skirt({
          waist: (angle, y, grow = 0) => jacket(angle, y, grow + 0.004),
          y: WAIST,
          length: 0.5,
          fan: 3.7,
          gap: 0.34,
          folds: 10,
          body: [
            { center: [0, 0.95, 0], radius: [0.205, 0.2, 0.16] },
            { center: [0, 0.5, 0], radius: [0.27, 0.62, 0.21] },
          ],
        }),
        materials: [trimmed.outside, trimmed.lining],
        wind: 0.6,
      },
    ],
    wearer,
    paint: (look) => {
      plain.paint(CLOTHS[look.coat]);
      trimmed.paint(CLOTHS[look.coat]);
      paintHat(FELTS[look.hat]);
      blade.visible = look.sabre === 'срібний';
    },
  };
}
