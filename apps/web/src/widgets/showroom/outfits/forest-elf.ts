import { DoubleSide, Group, MeshPhysicalMaterial, SphereGeometry } from 'three';
import type { Ellipsoid, Vec } from '../cloth';
import { band, createCape, goldMetal, hangingSleeve, leather, skirt } from '../garments';
import { CLOAKS, CLOTHS, CROWNS, type CloakColor, type CrownColor } from '../looks';
import { armPath, createMannequin, skull, sleeve, torso } from '../mannequin';
import { createBrocade, createVelvet } from '../materials';
import { tagged, type Outfit } from '../outfit';
import { cord, ring, solid, surface } from '../shapes';
import { hand } from '../tailoring';

const TURN = Math.PI * 2;
const WAIST = 1.06;

const legs: Ellipsoid[] = [
  { center: [0, 0.98, 0], radius: [0.168, 0.16, 0.128] },
  { center: [0, 0.1, 0], radius: [0.31, 0.95, 0.29] },
];

/** Плащ тримається на плечах сукні. */
export const elfLine = (angle: number): Vec => torso(angle, 1.41 + 0.008 * (1 - Math.cos(angle)), 0.014);

/** Листок: вигнута пластинка від основи до кінчика. */
function leaf(material: MeshPhysicalMaterial, length: number, wide: number) {
  return solid(
    surface(16, 20, (u, v) => {
      const across = (u - 0.5) * 2;
      const shape = Math.sin(Math.max(0, Math.min(1, v)) * Math.PI) ** 0.8 * (1 - 0.35 * v);
      return [across * wide * shape, v * length, 0.18 * length * Math.sin(v * 2.4) - 0.25 * wide * across ** 2 * shape];
    }),
    material,
  );
}

export function createDiadem() {
  const diadem = new Group();
  const metal = new MeshPhysicalMaterial({ metalness: 1, roughness: 0.24, envMapIntensity: 1.8, side: DoubleSide });
  const line = (angle: number): Vec =>
    skull(angle, 1.706 - 0.02 * Math.max(0, Math.cos(angle)) ** 8 + 0.012 * (1 - Math.cos(angle)), 0.0035);
  diadem.add(cord(ring(72, line), 0.0028, metal, true));
  for (let index = 1; index <= 6; index += 1) {
    for (const side of [1, -1]) {
      const angle = side * index * 0.23;
      const item = leaf(metal, 0.05 - index * 0.0042, 0.0105);
      item.position.set(...line(angle));
      item.rotation.set(0.05, angle, -side * (0.35 + index * 0.1), 'YXZ');
      diadem.add(item);
    }
  }
  const middle = leaf(metal, 0.062, 0.013);
  middle.position.set(...line(0));
  diadem.add(middle);
  const stone = solid(
    new SphereGeometry(1, 24, 18),
    new MeshPhysicalMaterial({ color: '#0f8a4e', roughness: 0.05, clearcoat: 1, envMapIntensity: 2.4 }),
  );
  stone.scale.set(0.0085, 0.0125, 0.006);
  const [, y, z] = line(0);
  stone.position.set(0, y - 0.004, z + 0.005);
  diadem.add(stone);
  return { diadem, paint: (color: string) => metal.color.set(color) };
}

export function createForestElf(): Outfit<{ diadem: CrownColor; cloak: CloakColor | 'немає' }> {
  const wearer = createMannequin();
  const plain = createVelvet(false);
  const trimmed = createVelvet(true);
  const trailing = createVelvet(true);
  const cloak = createVelvet(true);
  const gold = goldMetal();
  const lacquer = leather('#0b0a0a');
  const pale = createBrocade(9, 6);
  pale.paint('#5d7350');

  // Світла нижня сукня видно у розрізі.
  wearer.add(
    solid(
      surface(200, 50, (u, v) => {
        const angle = u * TURN;
        const y = 1.05 - v * 1.03;
        const reach = 0.095 + 0.2 * Math.sin((v * Math.PI) / 2) + 0.009 * v * Math.sin(angle * 20);
        return [Math.sin(angle) * (reach + 0.018), y, Math.cos(angle) * reach];
      }),
      pale.material,
    ),
  );

  /** Човниковий виріз: плечі прикрито, спереду м'який V. */
  const neckline = (angle: number) =>
    1.41 - 0.085 * Math.max(0, Math.cos(angle)) ** 5 - 0.02 * Math.max(0, -Math.cos(angle)) ** 3;
  const bodice = (angle: number, v: number, grow = 0.006): Vec => {
    const top = neckline(angle);
    return torso(angle, top + (1.045 - top) * v, grow);
  };
  wearer.add(
    solid(
      surface(140, 60, (u, v) => bodice(u * TURN, v)),
      plain.outside,
    ),
  );
  wearer.add(
    cord(
      ring(100, (angle) => bodice(angle, 0, 0.0075)),
      0.0042,
      gold,
      true,
    ),
  );
  // Листяна гілка від вирізу до пояса.
  const vine = new MeshPhysicalMaterial({
    color: '#d8942c',
    metalness: 1,
    roughness: 0.32,
    envMapIntensity: 1.4,
    side: DoubleSide,
  });
  const stem = Array.from({ length: 16 }, (_, index) => bodice(0.05 * Math.sin(index * 0.9), 0.05 + index * 0.06, 0.009));
  wearer.add(cord(stem, 0.0019, gold));
  for (let index = 0; index < 11; index += 1) {
    for (const side of [1, -1]) {
      const item = leaf(vine, 0.043 - Math.abs(index - 4) * 0.0022, 0.0085);
      const angle = side * 0.045;
      item.position.set(...bodice(angle, 0.1 + index * 0.078, 0.009));
      item.rotation.set(-0.12, side * 0.25, -side * 1.05);
      wearer.add(item);
    }
  }

  // Низький пояс кутом із підвіскою.
  const girdle = (angle: number, shift = 0): Vec => {
    const front = Math.max(0, Math.cos(angle)) ** 4;
    const [x, y, z] = torso(angle, 1.055 - 0.075 * front + shift, 0.03 + 0.008 * front);
    return [x, y, z];
  };
  for (const [shift, size] of [
    [0.008, 0.004],
    [-0.008, 0.004],
  ] as const) {
    wearer.add(
      cord(
        ring(90, (angle) => girdle(angle, shift)),
        size,
        gold,
        true,
      ),
    );
  }
  ring(26, (angle) => {
    const bead = solid(new SphereGeometry(0.0062, 14, 10), gold);
    bead.position.set(...girdle(angle));
    wearer.add(bead);
  });
  const [, tipY, tipZ] = girdle(0);
  wearer.add(
    cord(
      Array.from({ length: 8 }, (_, index): Vec => [0, tipY - index * 0.045, tipZ + 0.006 + index * 0.013]),
      0.0032,
      gold,
    ),
  );
  const pendant = leaf(vine, 0.06, 0.016);
  pendant.position.set(0, tipY - 0.31, tipZ + 0.1);
  pendant.rotation.z = Math.PI;
  wearer.add(pendant);

  for (const side of [1, -1]) {
    const arm = armPath(side);
    wearer.add(
      solid(
        sleeve(side, 0, 0.94, (angle, v) => 0.05 - 0.014 * v + 0.0014 * Math.sin(v * 44 + Math.sin(angle) * 2), arm),
        plain.outside,
      ),
      band(side, 0.42, 0.049, gold, arm),
      band(side, 0.93, 0.0365, gold, arm),
      hand(side, lacquer),
    );
  }

  const { diadem, paint } = createDiadem();
  wearer.add(tagged('head', diadem));

  for (const velvet of [plain, trimmed, trailing]) velvet.paint({ ...CLOTHS.зелений, lining: '#5d7350' });
  const forearm = (side: number): Ellipsoid[] => [{ center: [side * 0.288, 1.0, 0.055], radius: [0.05, 0.15, 0.075] }, ...legs];
  return {
    fabrics: [
      { slot: 'shoulders', cloth: createCape(elfLine), materials: [cloak.outside, cloak.lining], wind: 0.7 },
      {
        cloth: skirt({ waist: torso, y: WAIST, length: 1.04, fan: 4.1, gap: 0.46, body: legs, folds: 13, depth: 0.1 }),
        materials: [trimmed.outside, trimmed.lining],
        wind: 0.6,
      },
      ...[1, -1].map((side) => ({
        cloth: hangingSleeve(side, forearm(side), { length: 0.56, fan: 2.7 }),
        materials: [trailing.outside, trailing.lining],
        wind: 0.8,
      })),
    ],
    wearer,
    paint: (look) => {
      paint(CROWNS[look.diadem].metal);
      for (const material of [cloak.outside, cloak.lining]) material.visible = look.cloak !== 'немає';
      if (look.cloak !== 'немає') cloak.paint(CLOAKS[look.cloak]);
    },
  };
}
