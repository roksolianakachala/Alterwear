import { Group } from 'three';
import type { Vec } from '../cloth';
import { fur, furBall } from '../fur';
import { skull, torso } from '../mannequin';
import { tagged, type Outfit } from '../outfit';
import { ball, basket, beastHood, beastTail, blade, bow, felt, flower, glossy, printed, wristCuff } from '../props';
import { ring, solid, surface } from '../shapes';
import { jacket } from '../tailoring';
import { ANIMALS } from './animals';
import { ensemble } from './ensemble';

const TURN = Math.PI * 2;

/** Писанкові узори: смуги з ромбами, сорок клинців і зорі. */
function drawEgg(ground: string) {
  return (context: CanvasRenderingContext2D) => {
    const { width, height } = context.canvas;
    const [cream, yellow, dark] = ['#f6ead2', '#eeb422', '#1a1210'];
    context.fillStyle = ground;
    context.fillRect(0, 0, width, height);
    const band = (from: number, to: number, color: string) => {
      context.fillStyle = color;
      context.fillRect(0, from * height, width, (to - from) * height);
    };
    band(0.3, 0.315, cream);
    band(0.685, 0.7, cream);
    band(0.315, 0.685, dark);
    const cells = 8;
    const step = width / cells;
    const rhombus = (x: number, y: number, wide: number, tall: number, color: string) => {
      context.fillStyle = color;
      context.beginPath();
      context.moveTo(x, y - tall);
      context.lineTo(x + wide, y);
      context.lineTo(x, y + tall);
      context.lineTo(x - wide, y);
      context.fill();
    };
    for (let index = 0; index < cells; index += 1) {
      const x = (index + 0.5) * step;
      const y = height / 2;
      rhombus(x, y, step * 0.47, height * 0.17, cream);
      rhombus(x, y, step * 0.41, height * 0.148, ground);
      // Восьмикутна зоря
      for (let ray = 0; ray < 8; ray += 1) {
        context.save();
        context.translate(x, y);
        context.rotate((ray / 8) * TURN);
        rhombus(0, -height * 0.052, step * 0.06, height * 0.05, ray % 2 ? yellow : cream);
        context.restore();
      }
      for (const side of [1, -1]) {
        rhombus(x + step / 2, y + side * height * 0.115, step * 0.13, height * 0.045, yellow);
        rhombus(x + step / 2, y + side * height * 0.115, step * 0.06, height * 0.02, dark);
      }
    }
    // Клинці вгорі й унизу
    for (let index = 0; index < cells * 2; index += 1) {
      const x = (index + 0.5) * (step / 2);
      for (const [base, peak] of [
        [0.3, 0.215],
        [0.7, 0.785],
      ] as const) {
        context.fillStyle = index % 2 ? yellow : cream;
        context.beginPath();
        context.moveTo(x - step * 0.25, base * height);
        context.lineTo(x, peak * height);
        context.lineTo(x + step * 0.25, base * height);
        context.fill();
      }
      context.fillStyle = cream;
      for (const y of [0.17, 0.83]) {
        context.beginPath();
        context.arc(x, y * height, step * 0.055, 0, TURN);
        context.fill();
      }
    }
    for (const y of [0.1, 0.13, 0.87, 0.9]) band(y, y + 0.008, yellow);
  };
}
const EGGS: Record<string, string> = { червоний: '#a8141c', синій: '#1c3f93' };

/** Писанка: яйце з писанковим узором і вінок зі стрічками. */
export function createEasterEgg(): Outfit<{ egg: string }> {
  return ensemble(
    [
      ['shirt', 'smooth', 'linen', '#f4ecdc'],
      ['footwear', 'shoes', 'satin', 'червоний'],
    ],
    { reach: 0.12, legs: felt('#efe6d8') },
    ({ add, onPaint }) => {
      const eggs = Object.fromEntries(
        Object.entries(EGGS).map(([name, color]) => {
          const egg = solid(
            surface(120, 80, (u, v) => {
              // Яйце: зверху вужче. Отвори для шиї й ніг сховані всередині.
              const angle = u * TURN;
              const at = 0.13 + v * 0.77;
              const reach = Math.sin(at * Math.PI) * (0.262 + 0.05 * at);
              return [Math.sin(angle) * reach, 1.03 + Math.cos(at * Math.PI) * 0.45, Math.cos(angle) * reach * 0.84];
            }),
            printed(1024, 1024, drawEgg(color)),
          );
          add(egg);
          return [name, egg];
        }),
      );
      onPaint(({ egg }) => {
        for (const [name, item] of Object.entries(eggs)) item.visible = name === egg;
      });
      const wreath = tagged('head');
      add(wreath);
      const petals = ['#c4141f', '#f1ebe2', '#e0a035', '#3a6bc4'].map((color) => felt(color));
      const heart = felt('#e0a035');
      const dark = felt('#3a1d12');
      const leaves = felt('#2c6b34');
      ring(13, (angle, index) => {
        const place = (item: Group | ReturnType<typeof solid>, y: number, grow: number) => {
          item.position.set(...skull(angle, y, grow));
          item.rotation.set(-0.25, angle, 0, 'YXZ');
          wreath.add(item);
        };
        const kind = index % petals.length;
        place(flower(index % 2 ? 0.034 : 0.042, petals[kind]!, kind === 2 ? dark : heart), 1.752, 0.016);
        const leaf = solid(blade(0.05, 0.013, 0.3), leaves);
        leaf.position.set(...skull(angle + 0.24, 1.752, 0.008));
        leaf.rotation.set(-0.3, angle + 0.24, index % 2 ? 2.3 : 0.8, 'YXZ');
        wreath.add(leaf);
      });
      ['#c4141f', '#e0a035', '#1f55b4', '#1f7a3c', '#f1ebe2', '#8f1428', '#4a82c4'].forEach((color, index) => {
        const across = (index - 3) * 0.024;
        wreath.add(
          solid(
            surface(4, 40, (u, v) => [
              across * (1 + 0.5 * v) + (u - 0.5) * 0.02,
              1.735 - v * (0.62 - 0.05 * (index % 2)),
              -0.1 - 0.17 * Math.min(1, v * 1.7) ** 1.3 + 0.006 * Math.sin(v * 12 + index),
            ]),
            felt(color),
          ),
        );
      });
    },
  );
}

/** Крашанки в кошику. */
function eggs([x, y, z]: Vec) {
  const item = new Group();
  const colors = ['#d8505e', '#4a9ad0', '#f0c23c', '#67b06a', '#a06ad0'];
  colors.forEach((color, index) => {
    const angle = (index / 5) * TURN;
    const egg = ball([x + Math.sin(angle) * 0.06, y + 0.012, z + Math.cos(angle) * 0.074], [0.028, 0.038, 0.028], glossy(color));
    egg.rotation.set(Math.cos(angle) * 0.4, 0, -Math.sin(angle) * 0.4);
    item.add(egg);
  });
  item.add(ball([x, y + 0.026, z], [0.03, 0.04, 0.03], glossy('#e98a3c')));
  return item;
}

/** Великодній кролик: жилетка, метелик і кошик крашанок. */
export function createEasterBunny(): Outfit<{ vest: string }> {
  const { color, light } = ANIMALS.hare;
  return ensemble(
    [
      ['shirt', 'smooth', 'velvet', color],
      ['trousers', 'straight', 'velvet', color],
      ['accessory', 'gloves', 'velvet', 'білий'],
      ['footwear', 'shoes', 'velvet', 'білий'],
    ],
    {},
    ({ add, onPaint }) => {
      const cloth = felt('#4f9fc4');
      const tie = felt('#e0a035');
      const open = 0.3;
      const vestment = tagged('vest');
      const basketful = tagged('hand', basket(eggs));
      const knot = bow(tie, 0.075);
      knot.position.set(...jacket(0, 1.448, 0.024));
      add(tagged('fur-head', beastHood(ANIMALS.hare)), beastTail('pom', light), vestment, basketful);
      vestment.add(
        solid(
          surface(120, 50, (u, v) => {
            // Викот і два гострі кутики спереду
            const y = 1.45 - v * 0.44;
            const gap = 0.05 + open * Math.max(0, (y - 1.13) / 0.32) ** 1.2 + 0.5 * Math.max(0, 1.05 - y) * 3;
            return jacket(gap + u * (TURN - gap * 2), y, 0.0095);
          }),
          cloth,
        ),
        knot,
      );
      for (const y of [1.075, 1.12]) vestment.add(ball(jacket(0.1, y, 0.013), [0.009, 0.009, 0.005], glossy('#e0a035')));
      for (const side of [1, -1]) add(wristCuff(side, [0.283, 0.955, 0.055], 0.034, 0.016, light, 0.012));
      onPaint(({ vest }) => {
        cloth.color.set(vest === 'рожевий' ? '#b8506e' : '#2f7ba6');
        tie.color.set(vest === 'рожевий' ? '#2f7ba6' : '#c98a1e');
      });
    },
  );
}

/** Курчатко: пухнасте жовте тільце, крильця, дзьобик і чубчик. */
export function createChick(): Outfit<object> {
  const yellow = '#ffd23c';
  const orange = '#e8741a';
  return ensemble(
    [
      ['shirt', 'smooth', 'velvet', yellow],
      ['footwear', 'shoes', 'satin', orange],
      ['accessory', 'gloves', 'velvet', yellow],
    ],
    { legs: felt(orange), reach: 0.1 },
    ({ add }) => {
      add(
        fur(
          80,
          50,
          (u, v) => {
            const angle = u * TURN;
            const y = 1.47 - v * 0.75;
            const [x, , z] = torso(angle, Math.max(0.9, y), 0, 0);
            const puff = 0.15 * Math.sin(Math.min(1, v * 0.96 + 0.04) * Math.PI) ** 0.7;
            const close = 1 - Math.max(0, (v - 0.85) / 0.15) ** 2 * 0.45;
            return [(x + Math.sin(angle) * puff) * close, y, (z + Math.cos(angle) * puff) * close];
          },
          {
            color: (u, v) => (Math.hypot(Math.min(u, 1 - u) * 5.2, (v - 0.55) * 2.4) < 1 ? '#fff0b0' : yellow),
            length: 0.024,
            repeat: [8, 5],
          },
        ),
      );
      const beak = glossy(orange);
      const hood = beastHood({
        ...ANIMALS.bear,
        color: yellow,
        light: yellow,
        ears: 'round',
        muzzle: [0.001, 0.001, 0.001],
        nose: orange,
      });
      hood.children.filter((child) => child instanceof Group).forEach((child) => (child.visible = false));
      const head = tagged('fur-head', hood);
      add(head);
      for (const up of [1, -1])
        hood.add(
          solid(
            surface(28, 18, (u, v) => {
              const angle = u * TURN;
              const half = 1 - v;
              return [
                Math.sin(angle) * 0.026 * half,
                1.772 +
                  up * 0.003 +
                  (up > 0 ? Math.max(0, Math.cos(angle)) * 0.017 : Math.min(0, Math.cos(angle)) * 0.011) * half -
                  0.012 * v,
                0.105 + v * (up > 0 ? 0.062 : 0.046),
              ];
            }),
            beak,
          ),
        );
      for (const [lean, tall] of [
        [-0.5, 0.055],
        [0, 0.08],
        [0.5, 0.055],
      ] as const) {
        const tuft = furBall([0, tall * 0.7, 0], [0.012, tall, 0.012], { color: yellow, length: 0.012 });
        tuft.position.set(lean * 0.03, 1.81, 0);
        tuft.rotation.z = -lean;
        head.add(tuft);
      }
      for (const side of [1, -1]) {
        const wing = furBall([0, -0.15, 0], [0.032, 0.17, 0.085], {
          color: (_, v) => (v > 0.75 ? '#f0a81c' : yellow),
          length: 0.02,
          repeat: [3, 4],
        });
        wing.position.set(side * 0.27, 1.33, -0.02);
        wing.rotation.z = side * 0.42;
        add(wing);
        // Широкі лапки з трьома пальцями
        for (const toe of [-1, 0, 1]) {
          const claw = ball(
            [side * 0.128 + toe * 0.043, 0.024, 0.175 - Math.abs(toe) * 0.016],
            [0.022, 0.02, 0.055],
            glossy(orange),
          );
          claw.rotation.y = toe * 0.45 + side * 0.14;
          add(claw);
        }
      }
    },
  );
}
