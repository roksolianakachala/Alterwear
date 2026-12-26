import { Group, Vector3, type Material } from 'three';
import type { Vec } from '../cloth';
import { goldMetal, leather, sabre } from '../garments';
import { skull, torso } from '../mannequin';
import { createLace } from '../materials';
import { tagged, type Outfit } from '../outfit';
import { ball, basket, beastHood, beastTail, blade, bow, cap, felt, glossy, printed, striped, wristCuff } from '../props';
import { cord, ring, solid, surface } from '../shapes';
import { jacket, type Shell } from '../tailoring';
import { ensemble } from './ensemble';

const TURN = Math.PI * 2;

/** Круглий мереживний комір у складку. */
const ruff = (body: Shell, y: number, wide: number, material: Material = createLace(9)) =>
  solid(
    surface(200, 12, (u, v) => {
      const angle = u * TURN;
      const [x, , z] = body(angle, y, 0.004);
      const out = v * wide;
      return [x + Math.sin(angle) * out, y + 0.01 - v * 0.028 + 0.009 * v * Math.sin(angle * 22), z + Math.cos(angle) * out];
    }),
    material,
  );

/** Мальвіна: лялькова сукня, блакитні локони, бант і панталони. */
export const createMalvina = (): Outfit<{ dress: string }> =>
  ensemble(
    [
      ['dress', 'short', 'satin', ({ dress }) => dress],
      ['trousers', 'breeches', 'cotton', 'білий'],
      ['wig', 'curls', 'cotton', '#58a8e6'],
      ['footwear', 'shoes', 'satin', 'білий'],
    ],
    { legs: felt('#efe6d8') },
    ({ add, onPaint }) => {
      const ribbon = felt('#ffffff');
      const top = bow(ribbon, 0.1);
      top.position.set(0.03, 1.815, 0.02);
      top.rotation.set(-0.25, 0.1, -0.12);
      const waist = bow(ribbon, 0.15);
      waist.position.set(...torso(Math.PI, 1.06, 0.03));
      waist.rotation.y = Math.PI;
      const chest = bow(ribbon, 0.052);
      chest.position.set(...torso(0, 1.335, 0.014));
      add(tagged('head', top), waist, chest, ruff(torso, 1.44, 0.075));
      // Рюші на панталонах
      for (const side of [1, -1])
        for (const y of [0.47, 0.5])
          add(
            solid(
              surface(100, 6, (u, v) => {
                const angle = u * TURN;
                const reach = 0.066 + 0.03 * v + 0.007 * v * Math.sin(angle * 14);
                return [side * 0.096 + Math.sin(angle) * reach, y - v * 0.035, 0.006 + Math.cos(angle) * reach * 1.1];
              }),
              createLace(5),
            ),
          );
      onPaint(({ dress }) => ribbon.color.set(dress === 'рожевий' ? '#2f7fc0' : '#d0527a'));
    },
  );

/** Буратіно: смугастий ковпак, довгий ніс, курточка й золотий ключик. */
export const createBuratino = (): Outfit<{ key: string }> =>
  ensemble(
    [
      ['shirt', 'smooth', 'cotton', '#f4ecdc'],
      ['jacket', 'short', 'velvet', '#8a5a2c'],
      ['trousers', 'breeches', 'cotton', '#2f8a3f'],
      ['footwear', 'shoes', 'satin', '#7a4a26'],
    ],
    { legs: striped('#f1ebe2', '#c98a3c', 11), isHolding: true },
    ({ add, onPaint }) => {
      const wood = felt('#d9a066', 0.6);
      const gold = goldMetal();
      const [, y, z] = skull(0, 1.662, 0);
      add(
        tagged('head', cap(striped('#c4141f', '#f1ebe2', 6), { end: 'pom', trim: undefined, tall: 1.1 })),
        solid(
          surface(28, 40, (u, v) => {
            const angle = u * TURN;
            const reach = (0.018 - 0.0075 * v) * Math.sqrt(Math.max(0, 1 - Math.max(0, (v - 0.92) / 0.08) ** 2));
            return [Math.sin(angle) * reach, y + 0.016 * v + Math.cos(angle) * reach, z - 0.012 + v * 0.2];
          }),
          wood,
        ),
        cord(
          ring(50, (angle) => skull(angle, 1.664 + 0.012 * (1 - Math.cos(angle)), 0.0015)),
          0.0013,
          felt('#efe6d8'),
          true,
        ),
        ruff(jacket, 1.462, 0.085, felt('#f6f1ea')),
      );
      const tie = bow(felt('#c4141f'), 0.07);
      tie.position.set(...jacket(0, 1.43, 0.045));
      add(tie);
      // Золотий ключик у руці
      const [kx, kz] = [-0.425, 0.235];
      const key = new Group();
      add(tagged('hand', key));
      onPaint(({ key: choice }) => (key.visible = choice !== 'немає'));
      key.add(
        cord(
          [
            [kx, 1.03, kz],
            [kx, 1.2, kz],
            [kx, 1.36, kz],
          ],
          0.0095,
          gold,
        ),
        ...[-1, 0, 1].map((lobe) =>
          cord(
            ring(24, (angle): Vec => [
              kx + lobe * 0.04 + Math.sin(angle) * 0.03,
              1.392 + (lobe === 0 ? 0.042 : 0) + Math.cos(angle) * 0.03,
              kz,
            ]),
            0.0075,
            gold,
            true,
          ),
        ),
        ball([kx, 1.36, kz], 0.016, gold),
        cord(
          [
            [kx, 1.045, kz],
            [kx + 0.055, 1.045, kz],
          ],
          0.0085,
          gold,
        ),
        cord(
          [
            [kx, 1.085, kz],
            [kx + 0.042, 1.085, kz],
          ],
          0.0085,
          gold,
        ),
        cord(
          [
            [kx + 0.055, 1.03, kz],
            [kx + 0.055, 1.062, kz],
          ],
          0.0085,
          gold,
        ),
      );
    },
  );

/** Пиріжки під серветкою. */
function pies([x, y, z]: Vec) {
  const item = new Group();
  const crust = glossy('#b8742c');
  for (const [dx, dz, turn] of [
    [-0.045, 0.045, 0.3],
    [0.04, 0.05, -0.4],
    [0.045, -0.045, 0.9],
    [-0.035, -0.055, 0.1],
  ] as const) {
    const pie = ball([x + dx, y + 0.008, z + dz], [0.043, 0.024, 0.03], crust);
    pie.rotation.y = turn;
    item.add(pie);
  }
  const check = printed(
    64,
    64,
    (context) => {
      context.fillStyle = '#f6f1ea';
      context.fillRect(0, 0, 64, 64);
      context.fillStyle = 'rgba(190, 20, 32, 0.6)';
      context.fillRect(0, 0, 32, 64);
      context.fillRect(0, 0, 64, 32);
    },
    [5, 5],
  );
  item.add(
    solid(
      surface(30, 30, (u, v) => {
        const [a, b] = [(u - 0.5) * 0.2, (v - 0.5) * 0.3];
        const over = Math.max(0, Math.abs(b) - 0.11);
        return [x + a, y + 0.034 + 0.008 * Math.sin(a * 60) * Math.cos(b * 45) - over * 1.4, z + b * 0.98];
      }),
      check,
    ),
  );
  return item;
}

/** Червона Шапочка: червоний плащик із каптуром, спідниця, жилетка й кошик пиріжків. */
export const createRedHood = (): Outfit<{ basket: string }> =>
  ensemble(
    [
      ['shirt', 'smooth', 'cotton', 'білий'],
      ['corset', 'laced', 'velvet', '#4a2c1c'],
      ['skirt', 'short', 'cotton', '#3f6b3a'],
      ['cloak', 'hooded', 'velvet', '#d3141f'],
      ['footwear', 'shoes', 'satin', '#7a2a1c'],
    ],
    { legs: felt('#efe6d8'), reach: 0.13 },
    ({ add, onPaint }) => {
      const hamper = basket(pies, 0.13);
      add(tagged('hand', hamper));
      onPaint(({ basket: choice }) => (hamper.visible = choice !== 'немає'));
    },
  );

/** Попелюшка на балу: пишна сукня, висока зачіска, діадема й рукавички. */
export const createCinderella = (): Outfit<{ gown: string }> =>
  ensemble(
    [
      ['dress', 'full', 'satin', ({ gown }) => gown],
      ['wig', 'updo', 'cotton', '#e8c070'],
      ['headwear', 'diadem', 'satin', 'срібний'],
      ['accessory', 'necklace', 'satin', 'білий'],
      ['accessory', 'gloves', 'satin', 'білий'],
    ],
    {},
    ({ add, onPaint }) => {
      const ribbon = felt('#ffffff', 0.4);
      const back = bow(ribbon, 0.2);
      back.position.set(...torso(Math.PI, 1.06, 0.04));
      back.rotation.y = Math.PI;
      const front = bow(ribbon, 0.06);
      front.position.set(...torso(0, 1.325, 0.016));
      add(back, front);
      onPaint(({ gown }) => ribbon.color.set(gown === 'рожевий' ? '#d98aa4' : '#8fc0e6'));
    },
  );

/** Кіт у чоботях: рудий мисливець у капелюсі з пером, плащі й високих чоботях. */
export const createPussInBoots = (): Outfit<{ cloak: string; hat: string; sabre: string }> => {
  const ginger = '#d98436';
  const cream = '#fbeed8';
  return ensemble(
    [
      ['shirt', 'lace', 'velvet', ginger],
      ['trousers', 'straight', 'velvet', ginger],
      ['cloak', 'cape', 'velvet', ({ cloak }) => cloak],
      ['footwear', 'boots', 'satin', '#6b3a1c'],
      ['accessory', 'gloves', 'velvet', cream],
      ['accessory', 'belt', 'satin', '#3a2113'],
    ],
    {},
    ({ add, onPaint }) => {
      const brim = felt('#2a1a12');
      const gold = goldMetal();
      const plume = felt('#f6f1ea');
      const sword = sabre(leather('#1a0f0b'));
      add(
        tagged(
          'fur-head',
          beastHood({
            color: ginger,
            light: cream,
            ears: 'pointed',
            inner: '#a85f22',
            nose: '#c4606e',
            face: 'low',
            muzzle: [0.03, 0.02, 0.02],
            hasWhiskers: true,
          }),
        ),
        beastTail('thin', ginger, cream),
        tagged('belt', sword),
      );
      for (const side of [1, -1]) add(wristCuff(side, [0.281, 0.957, 0.052], 0.036, 0.016, cream, 0.012));
      // Капелюх сидить між вухами, криси загнуті з одного боку
      const hat = new Group();
      hat.add(
        solid(
          surface(120, 20, (u, v) => {
            const angle = u * TURN;
            const reach = 0.078 + 0.13 * v;
            const lift = 0.075 * v ** 1.6 * Math.max(0, Math.sin(angle)) ** 1.5 + 0.012 * v * Math.sin(angle * 3);
            return [Math.sin(angle) * reach * (1 - 0.25 * lift * 4), lift - 0.012 * v, Math.cos(angle) * reach * 1.1];
          }),
          brim,
        ),
        solid(
          surface(80, 30, (u, v) => {
            const angle = u * TURN;
            const reach = Math.min(1, v * 4) ** 0.5;
            return [Math.sin(angle) * (0.066 + 0.014 * v) * reach, 0.1 * (1 - v), Math.cos(angle) * (0.074 + 0.014 * v) * reach];
          }),
          brim,
        ),
        cord(
          ring(50, (angle): Vec => [Math.sin(angle) * 0.0805, 0.014, Math.cos(angle) * 0.0885]),
          0.006,
          gold,
          true,
        ),
      );
      const feather = solid(blade(0.27, 0.05, 1.3, 0.2), plume);
      feather.position.set(0.07, 0.03, 0.03);
      feather.quaternion.setFromUnitVectors(new Vector3(0, -1, 0), new Vector3(0.55, 0.5, -0.67).normalize());
      hat.add(feather);
      hat.position.set(0, 1.828, 0.004);
      hat.rotation.set(-0.08, 0, -0.1);
      add(tagged('head', hat));
      onPaint(({ hat: color, sabre: choice }) => {
        brim.color.set(color === 'чорний' ? '#17151a' : '#4a2c18');
        sword.visible = choice !== 'немає';
      });
    },
  );
};
