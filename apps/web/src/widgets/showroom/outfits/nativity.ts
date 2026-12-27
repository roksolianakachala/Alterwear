import type { Material } from 'three';
import type { Vec } from '../cloth';
import { fur, furRing } from '../fur';
import { goldMetal, leather, sash, sashEnd } from '../garments';
import { tagged, type Outfit } from '../outfit';
import { ball, beard, crook, embroidery, felt, glossy, headscarf, pole, printed, star } from '../props';
import { ring, solid, surface } from '../shapes';
import { jacket } from '../tailoring';
import { ensemble } from './ensemble';

const TURN = Math.PI * 2;
const wood = () => leather('#4a2c17');

/** Марія: світла сукня й блакитне покривало. */
export const createMary = (): Outfit<object> =>
  ensemble(
    [
      ['jacket', 'robe', 'linen', '#f1e6d2'],
      ['cloak', 'hooded', 'linen', '#4a82c4'],
      ['accessory', 'belt', 'linen', '#4a82c4'],
    ],
    {},
  );

/** Смугаста тканина, як на домотканих накидках. */
const woven = (ground: string, lines: string[], repeat: [number, number]) =>
  printed(
    128,
    16,
    (context) => {
      context.fillStyle = ground;
      context.fillRect(0, 0, 128, 16);
      lines.forEach((line, index) => {
        context.fillStyle = line;
        context.fillRect(18 + index * 34, 0, 14, 16);
        context.fillRect(38 + index * 34, 0, 3, 16);
      });
    },
    repeat,
  );

/** Йосип: довга туніка, хустка зі шнуром, борода й палиця. */
export const createJoseph = (): Outfit<object> =>
  ensemble([['jacket', 'robe', 'linen', '#a06a3c']], { isHolding: true }, ({ add }) => {
    const rope = felt('#5a3a1c');
    add(
      tagged('head', headscarf(woven('#d8c39a', ['#6b4426', '#8a5a38', '#6b4426'], [9, 1]), rope), beard('#5a3a22', 1.4)),
      tagged('hand', pole(wood(), 1.72)),
      sash(jacket, 1.09, 1.04, woven('#6b4426', ['#d8c39a', '#3a2113', '#d8c39a'], [1, 1]), 0.015),
      sashEnd(jacket(0.45, 1.06, 0.03), 0.34, 0.02, felt('#55341a')),
    );
  });

/** Цар: корона, мантія з горностаєм і скринька з дарами. */
export const createMagus = (): Outfit<{ cloak: string }> =>
  ensemble(
    [
      ['jacket', 'robe', 'brocade', '#3f1f78'],
      ['cloak', 'cape', 'velvet', ({ cloak }) => cloak],
      ['headwear', 'crown', 'satin', 'золотий'],
      ['footwear', 'shoes', 'satin', 'золотий'],
    ],
    { isHolding: true },
    ({ add }) => {
      const gold = goldMetal();
      const lid = glossy('#7a0f20');
      const ermine = (u: number, v: number) => {
        const column = Math.floor(u * 26);
        const isSpot =
          Math.abs(u * 26 - column - 0.5) < 0.17 && Math.abs(v * 3 - Math.floor(v * 3) - (column % 2 ? 0.3 : 0.7)) < 0.2;
        return isSpot ? '#17110f' : '#f6f1ea';
      };
      add(
        beard('#3a2a22', 1.42),
        tagged(
          'mantle',
          fur(
            156,
            24,
            (u, v) => {
              const angle = u * TURN;
              const [x, y, z] = jacket(angle, 1.462 - v * 0.11, 0.026 + 0.012 * Math.sin(v * Math.PI));
              return [x * (1 + 0.16 * v), y, z * (1 + 0.24 * v)];
            },
            { color: ermine, length: 0.012, repeat: [12, 1.5] },
          ),
        ),
        sash(jacket, 1.085, 1.045, gold, 0.014),
      );
      // Скринька на долоні
      const [x, y, z] = [-0.425, 1.215, 0.235];
      const wide = 0.062;
      const box = (size: Vec, at: Vec, material: Material = lid) =>
        solid(
          surface(48, 12, (u, v) => {
            // Згладжений паралелепіпед
            const angle = u * TURN;
            const tilt = v * Math.PI;
            const soft = (value: number) => Math.sign(value) * Math.abs(value) ** 0.28;
            return [
              at[0] + soft(Math.sin(angle)) * soft(Math.sin(tilt)) * size[0],
              at[1] + soft(Math.cos(tilt)) * size[1],
              at[2] + soft(Math.cos(angle)) * soft(Math.sin(tilt)) * size[2],
            ];
          }),
          material,
        );
      add(
        tagged(
          'hand',
          box([wide, 0.035, 0.045], [x, y, z]),
          box([wide * 1.06, 0.007, 0.049], [x, y + 0.018, z], gold),
          box([wide, 0.018, 0.044], [x, y + 0.04, z]),
          ball([x, y + 0.012, z + 0.05], 0.011, gold),
          ball([x, y + 0.066, z], 0.012, gold),
        ),
      );
    },
  );

/** Овеча безрукавка з відкритим передом. */
function vest(hide: string, wool: string) {
  const item = tagged('vest');
  const open = 0.42;
  const at = (angle: number, y: number, grow = 0.012) => jacket(angle, y, grow);
  item.add(
    solid(
      surface(120, 50, (u, v) => at(open + u * (TURN - open * 2), 1.458 - v * 0.5)),
      felt(hide),
    ),
    furRing((angle) => at(angle, 1.455 - 0.016 * Math.cos(angle)), 0.026, { color: wool, length: 0.018 }),
    fur(100, 8, (u, v) => at(open + u * (TURN - open * 2), 0.985 - v * 0.05, 0.016), {
      color: wool,
      length: 0.02,
      repeat: [12, 1],
    }),
  );
  for (const side of [1, -1])
    item.add(
      fur(8, 40, (u, v) => at(side * open + (u - 0.5) * 0.2, 1.44 - v * 0.48, 0.016), {
        color: wool,
        length: 0.018,
        repeat: [1, 7],
      }),
    );
  return item;
}

/** Пастушок: вишита сорочка, кептар, ґирлиґа й капелюх. */
export const createShepherd = (): Outfit<object> =>
  ensemble(
    [
      ['shirt', 'smooth', 'linen', '#f4ecdc'],
      ['trousers', 'straight', 'linen', '#efe4cf'],
      ['footwear', 'boots', 'satin', '#7a4a26'],
      ['accessory', 'belt', 'linen', '#b3202c'],
    ],
    { isHolding: true },
    ({ add }) => {
      const straw = felt('#6b4a2a');
      const ribbon = felt('#a3121c');
      add(embroidery(jacket), tagged('hand', crook(wood())), vest('#a8713c', '#f1e8d8'));
      const crown = (angle: number, v: number): Vec => {
        const up = 1 - v;
        const reach = Math.min(1, v * 5) ** 0.5;
        return [
          Math.sin(angle) * 0.089 * reach * (1 - 0.1 * up),
          1.728 + up * 0.105,
          Math.cos(angle) * 0.108 * reach * (1 - 0.1 * up),
        ];
      };
      add(
        tagged(
          'head',
          solid(
            surface(80, 30, (u, v) => crown(u * TURN, v)),
            straw,
          ),
          solid(
            surface(100, 14, (u, v) => {
              const angle = u * TURN;
              return [
                Math.sin(angle) * (0.088 + 0.095 * v),
                1.73 - 0.012 * Math.sin(v * Math.PI) + 0.03 * v * v * Math.sin(angle) ** 2,
                Math.cos(angle) * (0.107 + 0.095 * v),
              ];
            }),
            straw,
          ),
          solid(
            surface(80, 6, (u, v) => {
              const [x, , z] = crown(u * TURN, 0.9);
              return [x * 1.035, 1.758 - v * 0.026, z * 1.035];
            }),
            ribbon,
          ),
        ),
      );
    },
  );

/** Звіздар: вишиванка, червоний пояс, смушева шапка й різдвяна зірка на палиці. */
export const createStarBearer = (): Outfit<{ sharovary: string }> =>
  ensemble(
    [
      ['shirt', 'smooth', 'linen', '#f4ecdc'],
      ['trousers', 'wide', 'satin', ({ sharovary }) => sharovary],
      ['footwear', 'boots', 'satin', '#a3121c'],
      ['accessory', 'belt', 'satin', '#c4141f'],
    ],
    { isHolding: true },
    ({ add }) => {
      const gold = goldMetal();
      const rays = star(0.215, [glossy('#c4141f'), glossy('#e0a035'), glossy('#1f55b4'), glossy('#1f7a3c')], 8, 0.5);
      rays.position.set(-0.425, 1.68, 0.25);
      const heart = star(0.085, gold, 8, 0.6);
      heart.position.set(-0.425, 1.68, 0.29);
      const carol = tagged('hand', pole(wood(), 1.68), rays, heart);
      add(embroidery(jacket), carol);
      ['#c4141f', '#e0a035', '#1f55b4', '#1f7a3c', '#f1ebe2'].forEach((color, index) => {
        const x = -0.425 + (index - 2) * 0.03;
        carol.add(
          solid(
            surface(4, 30, (u, v) => [
              x + (u - 0.5) * 0.02 + (index - 2) * 0.02 * v,
              1.58 - v * (0.33 + 0.05 * (index % 2)),
              0.262 + 0.018 * Math.sin(v * 9 + index),
            ]),
            felt(color),
          ),
        );
      });
      for (const [index, angle] of ring(8, (turn) => turn).entries())
        carol.add(
          ball(
            [-0.425 + Math.sin(angle) * 0.222, 1.68 + Math.cos(angle) * 0.222, 0.25],
            0.011,
            index % 2 ? gold : glossy('#c4141f'),
          ),
        );
      // Смушева шапка
      add(
        tagged(
          'head',
          fur(
            64,
            26,
            (u, v) => {
              const angle = u * TURN;
              const reach = Math.min(1, v * 3.4) ** 0.55;
              return [
                Math.sin(angle) * (0.09 + 0.004 * v) * reach,
                1.86 - 0.02 * reach - Math.max(0, v - 0.28) * 0.155,
                Math.cos(angle) * (0.109 + 0.004 * v) * reach + 0.002,
              ];
            },
            { color: '#33302f', length: 0.012, repeat: [7, 4], droop: 0 },
          ),
        ),
      );
    },
  );
