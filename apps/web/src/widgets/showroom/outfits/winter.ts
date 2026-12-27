import { DoubleSide, MeshPhysicalMaterial } from 'three';
import { WINTER_METALS } from '../looks';
import { skull, torso } from '../mannequin';
import { fur, furRing } from '../fur';
import { goldMetal, leather, sash } from '../garments';
import { tagged, type Outfit } from '../outfit';
import { ball, beard, cap, cuff, felt, furCollar, glossy, halo, star, striped, wings, wristCuff } from '../props';
import { cord, ring, solid, surface } from '../shapes';
import { jacket } from '../tailoring';
import type { Vec } from '../cloth';
import { ensemble } from './ensemble';

const TURN = Math.PI * 2;

const metal = () => new MeshPhysicalMaterial({ metalness: 0.85, roughness: 0.34, envMapIntensity: 1.3, side: DoubleSide });

/** Зірочка: сяйна сукня, велика зірка за спиною і зірка на голові. */
export function createStarlet(): Outfit<{ dress: keyof typeof WINTER_METALS }> {
  return ensemble(
    [
      ['dress', 'short', 'brocade', ({ dress }) => WINTER_METALS[dress].cloth],
      ['footwear', 'shoes', 'satin', ({ dress }) => dress],
      ['accessory', 'gloves', 'satin', 'білий'],
    ],
    { legs: felt('#efe6d8') },
    ({ add, onPaint }) => {
      const shine = metal();
      const big = star(0.56, shine, 5, 0.46);
      big.position.set(0, 1.27, -0.2);
      const small = star(0.075, shine);
      small.position.set(0, 1.835, 0.062);
      const chest = star(0.05, shine);
      chest.position.set(...torso(0, 1.235, 0.012));
      add(
        big,
        chest,
        tagged(
          'fur-head',
          small,
          cord(
            ring(60, (angle) => skull(angle, 1.755 + 0.004 * Math.cos(angle), 0.004)),
            0.005,
            shine,
            true,
          ),
        ),
      );
      onPaint(({ dress }) => shine.color.set(WINTER_METALS[dress].metal));
    },
  );
}

/** Янгол: біла туніка, крила й німб. */
export function createAngel(): Outfit<object> {
  return ensemble([['jacket', 'robe', 'satin', 'білий']], { reach: 0.03 }, ({ add }) => {
    const gold = goldMetal();
    const feathers = new MeshPhysicalMaterial({
      color: '#f3efe8',
      roughness: 0.75,
      sheen: 0.5,
      envMapIntensity: 0.6,
      side: DoubleSide,
    });
    add(tagged('shoulders', wings(feathers)), tagged('head', halo()), sash(jacket, 1.085, 1.045, gold, 0.014));
    for (const v of [1.468])
      add(
        cord(
          ring(60, (angle) => jacket(angle, v - 0.012 * Math.cos(angle), 0.014)),
          0.005,
          gold,
          true,
        ),
      );
  });
}

/** Білий хутряний обідок спереду, на подолі й рукавах. */
const TRIM = '#f6f1ea';

/** Санта-Клаус: кожушок з опушкою, пасок, борода й ковпак. */
export function createSanta(): Outfit<{ beard: string }> {
  return ensemble(
    [
      ['jacket', 'tunic', 'velvet', '#d3141f'],
      ['trousers', 'straight', 'velvet', '#d3141f'],
      ['footwear', 'boots', 'satin', 'чорний'],
      ['accessory', 'gloves', 'satin', 'білий'],
    ],
    {},
    ({ add, onPaint }) => {
      const whiskers = beard('#f4efe6', 1.31);
      onPaint(({ beard: choice }) => (whiskers.visible = choice !== 'немає'));
      const gold = goldMetal();
      const belt = leather('#0d0b0b');
      const buckle: Vec[] = (
        [
          [-0.17, 1.088],
          [0.17, 1.088],
          [0.17, 1.02],
          [-0.17, 1.02],
        ] as const
      ).map(([angle, y]) => jacket(angle, y, 0.036));
      add(
        tagged('face', whiskers),
        tagged('head', cap(felt('#a30d17'), { trim: TRIM, end: 'pom' })),
        furRing((angle) => jacket(angle, 0.872, 0.012), 0.032, { color: TRIM, length: 0.018, repeat: [12, 1] }, 80),
        furCollar(TRIM, jacket, 1.45, 0.034, 0.018),
        fur(12, 40, (u, v) => jacket((u - 0.5) * 0.3, 1.43 - v * 0.55, 0.014), { color: TRIM, length: 0.015, repeat: [1, 6] }),
        sash(jacket, 1.082, 1.026, belt, 0.029),
      );
      for (let index = 0; index < 4; index += 1) add(cord([buckle[index]!, buckle[(index + 1) % 4]!], 0.0062, gold));
      for (const side of [1, -1]) {
        add(wristCuff(side, [0.281, 0.955, 0.052], 0.046, 0.022, TRIM, 0.015));
        add(cuff(side * 0.108, 0.44, 0.005, 0.082, 0.024, TRIM, 0.016));
      }
    },
  );
}

/** Помічник Санти: зубчастий комір, смугасті колготи, дзвіночки. */
export function createHelper(): Outfit<{ suit: string; hat: string }> {
  return ensemble(
    [
      ['jacket', 'tunic', 'velvet', ({ suit }) => suit],
      ['footwear', 'curled', 'velvet', ({ suit }) => suit],
      ['accessory', 'gloves', 'satin', 'білий'],
    ],
    { legs: striped('#c4141f', '#f1ebe2', 13) },
    ({ add, onPaint }) => {
      const contrast = felt('#a30d17');
      const hat = felt('#0f5a2a');
      const gold = goldMetal();
      const teeth = 9;
      const zigzag = (angle: number) => Math.abs((((angle / TURN) * teeth) % 1) * 2 - 1);
      const topped = tagged('head', cap(hat, { trim: TRIM, end: 'bell' }));
      add(
        topped,
        sash(jacket, 1.082, 1.03, leather('#1a0f0b'), 0.018),
        // Зубці коміра й подолу
        solid(
          surface(180, 12, (u, v) => {
            const angle = u * TURN;
            return jacket(angle, 1.462 - v * (0.05 + 0.075 * zigzag(angle)), 0.014 + 0.012 * v);
          }),
          contrast,
        ),
        solid(
          surface(180, 12, (u, v) => {
            const angle = u * TURN;
            return jacket(angle, 0.9 - v * (0.03 + 0.08 * zigzag(angle)), 0.012 + 0.03 * v);
          }),
          contrast,
        ),
      );
      const [first, second] = [jacket(-0.13, 1.092, 0.026), jacket(0.13, 1.02, 0.026)];
      for (const [x, y] of [
        [first[0], first[1]],
        [second[0], second[1]],
      ])
        add(
          cord([[first[0], y!, first[2]] as Vec, [second[0], y!, first[2]] as Vec], 0.005, gold),
          cord(
            [
              [x!, first[1], first[2]],
              [x!, second[1], first[2]],
            ],
            0.005,
            gold,
          ),
        );
      for (let index = 0; index < teeth; index += 1) {
        const angle = (index / teeth) * TURN;
        add(ball(jacket(angle, 1.332, 0.033), 0.0105, gold));
      }
      for (const side of [1, -1]) {
        add(ball([side * 0.143, 0.082, 0.208], 0.014, gold));
        // Гострі вушка на краю ковпака
        const ear = solid(
          surface(24, 16, (u, v) => {
            const half = 0.03 * Math.sin(Math.min(1, 0.25 + v * 0.75) * Math.PI) ** 0.8;
            const angle = u * TURN;
            return [
              side * (v * 0.085),
              Math.sin(angle * side) * half + 0.045 * v * v,
              Math.cos(angle * side) * half * 0.28 - 0.03 * v,
            ];
          }),
          felt('#e2ab86'),
        );
        ear.position.set(side * 0.07, 1.665, 0.012);
        topped.add(ear);
      }
      onPaint(({ suit, hat: color }) => {
        const isGreen = suit === 'зелений';
        contrast.color.set(isGreen ? '#a30d17' : '#0f5a2a');
        hat.color.set(color === 'зелений' ? '#0f5a2a' : '#a30d17');
      });
    },
  );
}

/** Ялинка: пухнасті яруси, кульки, намисто й зірка. */
export function createFirTree(): Outfit<{ star: keyof typeof WINTER_METALS }> {
  return ensemble(
    [
      ['shirt', 'smooth', 'velvet', '#1f6b34'],
      ['trousers', 'straight', 'velvet', '#1f6b34'],
      ['footwear', 'shoes', 'satin', 'коричневий'],
      ['accessory', 'gloves', 'satin', 'зелений'],
    ],
    { reach: 0.08 },
    ({ add, onPaint }) => {
      const balls = ['#c4141f', '#e0a035', '#2f63c4', '#d8d9de'].map(glossy);
      const garland = goldMetal();
      const shine = metal();
      const tiers = [
        { top: 1.475, bottom: 1.17, from: 0.07, to: 0.315, deep: 0.8, count: 9 },
        { top: 1.21, bottom: 0.86, from: 0.17, to: 0.375, deep: 0.88, count: 11 },
        { top: 0.92, bottom: 0.5, from: 0.2, to: 0.45, deep: 0.94, count: 13 },
      ];
      for (const [tier, { top, bottom, from, to, deep, count }] of tiers.entries()) {
        const at = (angle: number, v: number, grow = 0): Vec => {
          const reach = from + (to - from) * v ** 0.8 + grow + 0.012 * v * Math.sin(angle * count);
          return [
            Math.sin(angle) * reach,
            top + (bottom - top) * v + 0.02 * v * Math.cos(angle * count),
            Math.cos(angle) * reach * deep,
          ];
        };
        add(
          fur(96, 18, (u, v) => at(u * TURN, v), {
            color: (_, v) => (v > 0.86 ? '#4d9a55' : '#1d6a35'),
            length: 0.034,
            droop: 0.8,
            repeat: [11, 3],
          }),
          cord(
            ring(count * 6, (angle) => at(angle, 0.62 + 0.09 * Math.cos(angle * count), 0.03)),
            0.0055,
            garland,
            true,
          ),
        );
        for (let index = 0; index < count; index += 1)
          add(ball(at(((index + 0.5) / count) * TURN, 0.93, 0.03), 0.024, balls[(index + tier) % balls.length]!));
      }
      const top = star(0.075, shine);
      top.position.set(0, 1.985, 0.01);
      // Верхівка
      add(
        tagged(
          'head',
          fur(
            56,
            26,
            (u, v) => {
              const reach = 0.02 + 0.095 * v ** 0.8;
              return [Math.sin(u * TURN) * reach, 1.93 - v * 0.215, Math.cos(u * TURN) * reach * 1.17 + 0.002];
            },
            { color: '#1d6a35', length: 0.028, droop: 0.8, repeat: [5, 3] },
          ),
          top,
        ),
      );
      onPaint(({ star: color }) => shine.color.set(WINTER_METALS[color].metal));
    },
  );
}
