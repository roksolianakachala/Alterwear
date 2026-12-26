import { CanvasTexture, DoubleSide, MeshPhysicalMaterial, MeshStandardMaterial, RepeatWrapping, SRGBColorSpace } from 'three';
import type { Vec } from '../cloth';
import { boots, button, createCape, goldMetal, leather, sabre, skirt } from '../garments';
import { CLOAKS, CLOTHS, type CloakColor } from '../looks';
import { createMannequin, sleeve } from '../mannequin';
import { canvas, createVelvet, GOLD } from '../materials';
import { tagged, type Outfit } from '../outfit';
import { cord, ring, solid, surface } from '../shapes';
import { hand, jacket, jacketArm, trousers } from '../tailoring';

const TURN = Math.PI * 2;
const WAIST = 1.05;

/** Кольчуга: ряди переплетених кілець. */
function createMail(repeatX: number, repeatY: number) {
  const context = canvas(256, 256);
  context.fillStyle = '#050505';
  context.fillRect(0, 0, 256, 256);
  for (let row = 0; row <= 8; row += 1) {
    for (let column = 0; column <= 8; column += 1) {
      const x = column * 32 + (row % 2) * 16;
      const y = row * 32;
      context.lineWidth = 8;
      context.strokeStyle = '#6a6a6a';
      context.beginPath();
      context.ellipse(x, y, 17, 19, 0, 0, TURN);
      context.stroke();
      context.lineWidth = 3.5;
      context.strokeStyle = '#ffffff';
      context.beginPath();
      context.ellipse(x, y, 17, 19, 0, 2.6, 5.6);
      context.stroke();
    }
  }
  const map = new CanvasTexture(context.canvas);
  map.wrapS = RepeatWrapping;
  map.wrapT = RepeatWrapping;
  map.repeat.set(repeatX, repeatY);
  map.anisotropy = 8;
  return new MeshStandardMaterial({
    map,
    bumpMap: map,
    bumpScale: 2.5,
    metalness: 0.9,
    roughness: 0.42,
    envMapIntensity: 1.5,
    side: DoubleSide,
  });
}

/** Герб на грудях: щит із кроквою та трьома зорями. */
function createCrest() {
  const context = canvas(512, 600);
  const alpha = canvas(512, 600);
  const shield = (target: CanvasRenderingContext2D, inset: number) => {
    target.beginPath();
    target.moveTo(inset, inset);
    target.lineTo(512 - inset, inset);
    target.lineTo(512 - inset, 290);
    target.bezierCurveTo(512 - inset, 440, 370, 540, 256, 598 - inset * 1.2);
    target.bezierCurveTo(142, 540, inset, 440, inset, 290);
    target.closePath();
    target.fill();
  };
  alpha.fillStyle = '#000';
  alpha.fillRect(0, 0, 512, 600);
  alpha.fillStyle = '#fff';
  shield(alpha, 4);
  context.fillStyle = GOLD;
  context.fillRect(0, 0, 512, 600);
  context.fillStyle = '#5c0a16';
  shield(context, 26);
  context.fillStyle = GOLD;
  context.beginPath();
  context.moveTo(26, 400);
  context.lineTo(256, 210);
  context.lineTo(486, 400);
  context.lineTo(486, 310);
  context.lineTo(256, 120);
  context.lineTo(26, 310);
  context.fill();
  for (const [x, y, size] of [
    [120, 120, 46],
    [392, 120, 46],
    [256, 430, 62],
  ] as const) {
    context.beginPath();
    for (let index = 0; index < 10; index += 1) {
      const reach = index % 2 ? size * 0.42 : size;
      context.lineTo(x + Math.sin((index / 10) * TURN) * reach, y - Math.cos((index / 10) * TURN) * reach);
    }
    context.fill();
  }
  const map = new CanvasTexture(context.canvas);
  map.colorSpace = SRGBColorSpace;
  map.anisotropy = 8;
  return new MeshPhysicalMaterial({
    map,
    alphaMap: new CanvasTexture(alpha.canvas),
    alphaTest: 0.5,
    roughness: 0.55,
    metalness: 0.25,
    sheen: 0.3,
    envMapIntensity: 0.9,
  });
}

/** Дві золоті смуги по подолу туніки й вузька по розрізу. */
function drawBands(context: CanvasRenderingContext2D) {
  const { width, height } = context.canvas;
  context.fillRect(0, height - 26, width, 26);
  context.fillRect(0, height - 100, width, 14);
  context.fillRect(0, 0, 34, height);
  context.fillRect(width - 34, 0, 34, height);
  for (let index = 0; index < 40; index += 1) {
    const x = ((index + 0.5) / 40) * width;
    context.beginPath();
    context.moveTo(x, height - 82);
    context.lineTo(x + 24, height - 56);
    context.lineTo(x, height - 30);
    context.lineTo(x - 24, height - 56);
    context.fill();
  }
}

/** Каптур облягає голову, а нижче підборіддя переходить у комір. */
function hoodAt(angle: number, y: number, grow: number): Vec {
  const up = Math.max(0, (y - 1.675) / 0.13);
  const down = Math.min(1, Math.max(0, (1.675 - y) / 0.13));
  const reach = Math.sqrt(Math.max(0, 1 - up ** 2.3)) * (1 - 0.14 * down * down * (3 - 2 * down));
  return [Math.sin(angle) * (0.08 + grow) * reach, y, Math.cos(angle) * (0.104 + grow) * reach + 0.008];
}

export type KnightLook = { hood: 'срібний' | 'сірий'; cloak: CloakColor | 'немає'; sabre: 'срібний' | 'немає' };

export function createKnight(): Outfit<KnightLook> {
  const wearer = createMannequin(0);
  const plain = createVelvet(false);
  const trimmed = createVelvet(drawBands);
  const cloak = createVelvet(true);
  const gold = goldMetal();
  const mail = createMail(7, 9);
  const hoodMail = createMail(9, 5);
  const mantleMail = createMail(16, 4);
  const strap = leather('#2a160c');
  plain.outside.side = DoubleSide;

  // Каптур із вирізом для обличчя.
  const hole = canvas(512, 512);
  hole.fillStyle = '#fff';
  hole.fillRect(0, 0, 512, 512);
  hole.fillStyle = '#000';
  hole.beginPath();
  hole.ellipse(256, 258, 62, 172, 0, 0, TURN);
  hole.fill();
  hoodMail.alphaMap = new CanvasTexture(hole.canvas);
  hoodMail.alphaTest = 0.5;
  const HOOD_TOP = 1.804;
  const HOOD_LOW = 1.5;
  const coif = (angle: number, v: number, grow = 0.012): Vec => {
    const y = HOOD_TOP - v * (HOOD_TOP - HOOD_LOW);
    return hoodAt(angle, y, grow);
  };
  const coifed = tagged('head');
  wearer.add(coifed);
  coifed.add(
    solid(
      surface(120, 80, (u, v) => coif(u * TURN - Math.PI, v)),
      hoodMail,
    ),
  );
  const rim = ring(60, (turn): Vec => {
    const angle = ((62 * Math.sin(turn)) / 512) * TURN;
    return coif(angle, (254 - 172 * Math.cos(turn)) / 512, 0.0135);
  });
  coifed.add(cord(rim, 0.0045, strap, true));
  const mantle = (angle: number, v: number): Vec => {
    const y = 1.56 - 0.2 * v ** 1.1 - 0.05 * v * Math.max(0, Math.cos(angle)) ** 2;
    const blend = Math.min(1, v * 2.4) ** 1.3;
    const [nx, , nz] = hoodAt(angle, 1.56, 0.012);
    const [x, , z] = jacket(angle, Math.max(1.35, 1.475 - 0.13 * v), 0.018 + 0.012 * v);
    return [nx + (x - nx) * blend, y, nz + (z - nz) * blend];
  };
  coifed.add(
    solid(
      surface(150, 40, (u, v) => mantle(u * TURN, v)),
      mantleMail,
    ),
  );

  // Туніка поверх кольчуги.
  wearer.add(
    solid(
      surface(140, 70, (u, v) => {
        const angle = u * TURN;
        return jacket(angle, 1.46 - v * 0.43, 0.007 + 0.005 * Math.sin(angle * 9) * Math.max(0, v - 0.45));
      }),
      plain.outside,
    ),
  );
  wearer.add(
    solid(
      surface(40, 50, (u, v) => jacket((u - 0.5) * 0.98, 1.318 - v * 0.2, 0.012)),
      createCrest(),
    ),
  );

  wearer.add(
    solid(
      surface(120, 10, (u, v) => {
        const angle = u * TURN;
        return jacket(angle, 1.075 - v * 0.042, 0.017 + 0.003 * Math.sin(v * Math.PI));
      }),
      strap,
    ),
  );
  const [, buckleY, buckleZ] = jacket(0, WAIST + 0.003, 0.024);
  const frame: Vec[] = [
    [-0.026, buckleY + 0.026, buckleZ],
    [0.026, buckleY + 0.026, buckleZ],
    [0.026, buckleY - 0.026, buckleZ],
    [-0.026, buckleY - 0.026, buckleZ],
  ];
  for (let index = 0; index < 4; index += 1) wearer.add(cord([frame[index]!, frame[(index + 1) % 4]!], 0.0046, gold));
  for (let index = 2; index < 16; index += 1)
    wearer.add(button(jacket((index / 18) * TURN + 0.17, WAIST + 0.003, 0.021), 0.0055, gold, 1));

  const gauntlet = leather('#1d110a');
  for (const side of [1, -1]) {
    const arm = jacketArm(side);
    // Кольчужний рукав, а поверх нього короткий рукав туніки.
    wearer.add(
      solid(
        sleeve(side, 0, 0.97, (angle, v) => 0.06 - 0.016 * v + 0.0018 * Math.sin(v * 44 + Math.sin(angle) * 2), arm),
        mail,
      ),
    );
    wearer.add(
      solid(
        sleeve(
          side,
          0,
          0.36,
          (angle, v) => 0.066 * Math.min(1, 0.62 + v * 1.4) ** 0.7 + 0.012 * v + 0.004 * v * Math.sin(angle * 7),
          arm,
        ),
        plain.outside,
      ),
    );
    wearer.add(
      solid(
        sleeve(side, 0.35, 0.365, (angle, v) => 0.0785 + 0.004 * Math.sin(angle * 7) + 0.003 * Math.sin(v * Math.PI), arm),
        gold,
      ),
    );
    wearer.add(
      solid(
        sleeve(side, 0.8, 1, (_, v) => 0.058 - 0.018 * v, arm),
        gauntlet,
      ),
      hand(side, gauntlet),
    );
  }

  const wool = createMail(6, 12);
  wearer.add(trousers(wool, 0.3), boots(leather('#22130b'), { top: 0.38, hasCuff: true }));
  const blade = sabre();
  wearer.add(tagged('belt', blade));

  plain.paint(CLOTHS.сірий);
  trimmed.paint(CLOTHS.сірий);
  return {
    fabrics: [
      {
        cloth: skirt({
          waist: jacket,
          y: WAIST,
          length: 0.5,
          fan: 3.4,
          gap: 0.1,
          folds: 10,
          body: [
            { center: [0, 0.95, 0], radius: [0.205, 0.2, 0.16] },
            { center: [0, 0.5, 0], radius: [0.25, 0.62, 0.2] },
          ],
        }),
        materials: [trimmed.outside, trimmed.lining],
        wind: 0.6,
      },
      { slot: 'shoulders', cloth: createCape(), materials: [cloak.outside, cloak.lining], wind: 0.7 },
    ],
    wearer,
    paint: (look) => {
      const tone = look.hood === 'срібний' ? '#e3e6ea' : '#8b8e94';
      for (const material of [hoodMail, mantleMail]) material.color.set(tone);
      blade.visible = look.sabre !== 'немає';
      for (const material of [cloak.outside, cloak.lining]) material.visible = look.cloak !== 'немає';
      if (look.cloak !== 'немає') cloak.paint(CLOAKS[look.cloak]);
    },
  };
}
