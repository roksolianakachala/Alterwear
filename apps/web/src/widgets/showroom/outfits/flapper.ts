import {
  CanvasTexture,
  DoubleSide,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  RepeatWrapping,
  SphereGeometry,
  type Material,
} from 'three';
import type { Vec } from '../cloth';
import { button, leather, skirt } from '../garments';
import { CROWNS, type CrownColor } from '../looks';
import { armPath, blouseSleeve, createMannequin, skull, sleeve, torso } from '../mannequin';
import { canvas } from '../materials';
import { tagged, type Outfit } from '../outfit';
import { cord, ring, solid, surface } from '../shapes';
import { hand, shell, shoes } from '../tailoring';

const TURN = Math.PI * 2;

/** Пряма сукня двадцятих із заниженою талією. */
const dress = shell([
  [0.6, 0.185, 0.142, 0],
  [0.78, 0.182, 0.138, 0],
  [0.92, 0.174, 0.13, 0],
  [1.05, 0.146, 0.112, 0.004],
  [1.16, 0.136, 0.112, 0.008],
  [1.27, 0.15, 0.132, 0.01],
  [1.36, 0.157, 0.104, 0],
]);
const top = (angle: number) => 1.355 - 0.03 * Math.max(0, Math.cos(angle)) ** 6 - 0.03 * Math.max(0, -Math.cos(angle)) ** 4;

/** Паєтки з віялами ар-деко: рельєф у яскравості, колір дає матеріал. */
function sequins() {
  const context = canvas(1024, 1024);
  context.fillStyle = '#8b8b8b';
  context.fillRect(0, 0, 1024, 1024);
  for (let y = 0; y <= 1024; y += 16) {
    for (let x = (y / 16) % 2 ? 0 : 8; x <= 1024; x += 16) {
      const shade = 110 + Math.random() * 110;
      context.fillStyle = `rgb(${shade},${shade},${shade})`;
      context.beginPath();
      context.arc(x, y, 7.4, 0, TURN);
      context.fill();
    }
  }
  const size = 128;
  for (let row = 0; row <= 8; row += 1) {
    for (let column = 0; column <= 4; column += 1) {
      const x = column * size * 2 + (row % 2) * size;
      const y = row * size;
      for (const [reach, line] of [
        [124, 13],
        [92, 7],
        [60, 7],
        [28, 9],
      ] as const) {
        context.strokeStyle = '#ffffff';
        context.lineWidth = line;
        context.beginPath();
        context.arc(x, y + size, reach, Math.PI, TURN);
        context.stroke();
      }
      context.lineWidth = 5;
      for (let ray = 1; ray < 8; ray += 1) {
        const angle = Math.PI + (ray / 8) * Math.PI;
        context.beginPath();
        context.moveTo(x + Math.cos(angle) * 32, y + size + Math.sin(angle) * 32);
        context.lineTo(x + Math.cos(angle) * 118, y + size + Math.sin(angle) * 118);
        context.stroke();
      }
    }
  }
  const texture = new CanvasTexture(context.canvas);
  texture.wrapS = RepeatWrapping;
  texture.wrapT = RepeatWrapping;
  texture.repeat.set(4, 3);
  texture.anisotropy = 8;
  return texture;
}

/** Нитки бахроми. */
function strands() {
  const context = canvas(2048, 128);
  context.fillStyle = '#000';
  context.fillRect(0, 0, 2048, 128);
  context.fillStyle = '#fff';
  context.fillRect(0, 0, 2048, 7);
  for (let x = 0; x < 2048; x += 8) context.fillRect(x, 0, 5, 128 - Math.random() * 14);
  const texture = new CanvasTexture(context.canvas);
  texture.anisotropy = 8;
  return texture;
}

/** Страусове перо: стрижень і м'які борідки. */
function feather(material: Material, length: number, lean: number) {
  return solid(
    surface(40, 60, (u, v) => {
      const across = (u - 0.5) * 2;
      const wide = 0.034 * Math.sin(Math.min(1, 0.12 + v * 0.95) * Math.PI) ** 0.6;
      const curl = v ** 2.4 * 0.055;
      return [
        across * wide + lean * v ** 1.4 + 0.003 * Math.sin(v * 50 + across * 3),
        v * length - curl * 0.7,
        -curl - across ** 2 * 0.012,
      ];
    }),
    material,
  );
}
function barbs() {
  const context = canvas(256, 512);
  context.fillStyle = '#000';
  context.fillRect(0, 0, 256, 512);
  context.strokeStyle = '#fff';
  context.lineWidth = 2.6;
  for (let y = 0; y < 560; y += 4.2) {
    for (const side of [1, -1]) {
      const reach = 96 + Math.random() * 34;
      context.beginPath();
      context.moveTo(128, y);
      context.quadraticCurveTo(128 + side * reach * 0.6, y - 12, 128 + side * reach, y - 38 - Math.random() * 14);
      context.stroke();
    }
  }
  context.lineWidth = 7;
  context.beginPath();
  context.moveTo(128, 0);
  context.lineTo(128, 512);
  context.stroke();
  return new CanvasTexture(context.canvas);
}

export type FlapperLook = { dress: CrownColor; band: 'золотий' | 'чорний' };

export function createFlapper(): Outfit<FlapperLook> {
  const wearer = createMannequin(0.8);
  const lacquer = leather('#0c0a0a');
  const pattern = sequins();
  const cloth = new MeshStandardMaterial({
    map: pattern,
    bumpMap: pattern,
    bumpScale: 1.4,
    metalness: 0.92,
    roughness: 0.34,
    envMapIntensity: 1.5,
    side: DoubleSide,
  });
  const metal = new MeshStandardMaterial({ metalness: 1, roughness: 0.25, envMapIntensity: 1.6 });
  const fringe = new MeshStandardMaterial({
    alphaMap: strands(),
    alphaTest: 0.45,
    metalness: 0.75,
    roughness: 0.38,
    envMapIntensity: 1.5,
    side: DoubleSide,
  });
  const pearl = new MeshPhysicalMaterial({ color: '#f3e8d8', roughness: 0.22, clearcoat: 0.8, envMapIntensity: 1.2 });

  wearer.add(
    solid(
      surface(140, 90, (u, v) => {
        const angle = u * TURN;
        return dress(angle, top(angle) + (0.6 - top(angle)) * v);
      }),
      cloth,
    ),
    cord(
      ring(90, (angle) => dress(angle, top(angle), 0.0015)),
      0.0042,
      metal,
      true,
    ),
  );
  for (const side of [1, -1]) {
    // Тонкі бретелі з намистин.
    for (let index = 0; index <= 22; index += 1) {
      const t = index / 22;
      const angle = side * (0.62 + t * (Math.PI - 1.24));
      const lift = Math.sin(t * Math.PI);
      const [x, y, z] = dress(angle, 1.33);
      const [sx, , sz] = torso(angle, 1.425, 0.005);
      const bead = solid(new SphereGeometry(0.0052, 12, 8), metal);
      bead.position.set(x + (sx - x) * lift, y + (1.432 - y) * lift ** 0.8, z + (sz - z) * lift);
      wearer.add(bead);
    }
    const arm = armPath(side, [0.287, 0.925, 0.072]);
    wearer.add(
      solid(
        sleeve(side, 0, 1, (_, v) => 0.04 - 0.016 * v + 0.003 * Math.sin(v * Math.PI * 2), arm),
        lacquer,
      ),
      hand(side, lacquer),
      ...blouseSleeve(side, arm),
    );
    for (const at of [0.88, 0.92, 0.96]) {
      wearer.add(
        solid(
          sleeve(side, at - 0.008, at + 0.008, (_, v) => 0.026 + 0.0045 * Math.sin(v * Math.PI), arm),
          metal,
        ),
      );
    }
    wearer.add(
      solid(
        surface(56, 70, (u, v) => {
          const angle = u * TURN;
          const y = 0.95 - v * 0.89;
          const thigh = 0.034 + 0.056 * (1 - v) ** 1.4;
          const calf = 0.012 * Math.exp(-(((y - 0.32) / 0.1) ** 2));
          return [
            side * (0.078 + 0.032 * v) + Math.sin(angle) * (thigh + calf),
            y,
            Math.cos(angle) * (thigh + calf) + 0.012 * v - calf * 0.6,
          ];
        }),
        lacquer,
      ),
    );
  }
  const heels = shoes(metal);
  heels.scale.set(0.95, 0.82, 0.9);
  wearer.add(heels);

  // Довге намисто у два оберти.
  for (const [drop, wide, count] of [
    [0.31, 0.085, 74],
    [0.17, 0.075, 56],
  ] as const) {
    for (let index = 0; index < count; index += 1) {
      const angle = (index / count) * TURN;
      const down = (1 + Math.cos(angle)) / 2;
      const y = 1.452 - drop * down ** 0.75;
      const x = Math.sin(angle) * (0.064 + (wide - 0.064) * down);
      const isBack = Math.cos(angle) < -0.2;
      const turn = Math.asin(Math.max(-1, Math.min(1, x / (y < 1.36 ? 0.155 : 0.062 + (1.452 - y) * 0.9))));
      const bead = solid(new SphereGeometry(0.0062, 14, 10), pearl);
      const [, , z] = y < 1.36 ? dress(turn, y, 0.008) : torso(isBack ? Math.PI - turn : turn, y, 0.008);
      bead.position.set(x, y, z);
      wearer.add(bead);
    }
  }

  // Пов'язка на чолі з брошкою і пір'ям.
  const line = (angle: number, shift: number, grow = 0.003): Vec =>
    skull(angle, 1.7 + shift + 0.012 * Math.cos(angle + Math.PI), grow);
  const ribbon = new MeshStandardMaterial({
    map: pattern,
    metalness: 0.9,
    roughness: 0.35,
    envMapIntensity: 1.4,
    side: DoubleSide,
  });
  const plume = new MeshPhysicalMaterial({
    alphaMap: barbs(),
    alphaTest: 0.35,
    roughness: 0.9,
    sheen: 0.7,
    envMapIntensity: 0.7,
    side: DoubleSide,
  });
  const crown = tagged('head');
  crown.add(
    solid(
      surface(90, 8, (u, v) => line(u * TURN, 0.014 - v * 0.028)),
      ribbon,
    ),
  );
  for (const shift of [0.014, -0.014]) {
    crown.add(
      cord(
        ring(60, (angle) => line(angle, shift)),
        0.0022,
        metal,
        true,
      ),
    );
  }
  const at = line(0.85, 0.004, 0.008);
  for (const [length, lean, turn] of [
    [0.24, 0.03, 0.1],
    [0.2, 0.07, -0.35],
    [0.18, -0.03, 0.45],
  ] as const) {
    const item = feather(plume, length, lean);
    item.position.set(...at);
    item.rotation.set(-0.1, 0.85, turn * 0.6, 'YXZ');
    crown.add(item);
  }
  const brooch = button([at[0] + 0.004, at[1], at[2] + 0.004], 0.0165, metal, 0.5);
  brooch.rotation.y = 0.85;
  const stone = button([at[0] + 0.01, at[1], at[2] + 0.01], 0.0085, pearl, 0.7);
  crown.add(brooch, stone);
  wearer.add(crown);

  const legs = [
    { center: [0, 0.85, 0] as Vec, radius: [0.176, 0.3, 0.136] as Vec },
    { center: [0, 0.4, 0] as Vec, radius: [0.19, 0.42, 0.15] as Vec },
  ];
  return {
    fabrics: [0.93, 0.8, 0.67].map((y) => ({
      cloth: skirt({
        waist: dress,
        y,
        length: 0.185,
        fan: 1.15,
        body: legs,
        folds: 21,
        depth: 0.05,
        flare: 0.25,
        columns: 84,
        rows: 9,
      }),
      materials: [fringe],
      wind: 1.1,
    })),
    wearer,
    paint: (look) => {
      const color = CROWNS[look.dress].metal;
      cloth.color.set(color);
      fringe.color.set(color);
      metal.color.set(color);
      ribbon.color.set(look.band === 'чорний' ? '#1c1a1f' : CROWNS.золотий.metal);
      plume.color.set(look.band === 'чорний' ? '#141217' : '#f1e4cb');
    },
  };
}
