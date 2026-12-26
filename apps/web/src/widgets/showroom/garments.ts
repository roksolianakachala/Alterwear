import {
  CanvasTexture,
  CatmullRomCurve3,
  DoubleSide,
  Group,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  SphereGeometry,
  Vector3,
  type Material,
} from 'three';
import { Cloth, type Ellipsoid, type Vec } from './cloth';
import type { FeltLook } from './looks';
import { sleeve } from './mannequin';
import { canvas, GOLD } from './materials';
import { cord, ring, solid, surface } from './shapes';
import { jacket, type Shell } from './tailoring';

const TURN = Math.PI * 2;

export const goldMetal = () => new MeshStandardMaterial({ color: GOLD, metalness: 1, roughness: 0.3, envMapIntensity: 1.3 });
export const leather = (color: string) =>
  new MeshPhysicalMaterial({ color, roughness: 0.48, clearcoat: 0.25, clearcoatRoughness: 0.5, envMapIntensity: 0.8 });

type SkirtOptions = {
  /** До чого пришито верхній край. */
  waist: Shell;
  y: number;
  length: number;
  /** Кут викрійки: чим більший, тим ширший поділ. */
  fan: number;
  /** Наскільки поли розходяться спереду, у радіанах. 0 означає суцільну спідницю. */
  gap?: number;
  body: Ellipsoid[];
  folds?: number;
  depth?: number;
  flare?: number;
  columns?: number;
  rows?: number;
};

/** Спідниця, поли камзола або мантії: тканина, пришита по лінії талії. */
export function skirt({
  waist,
  y,
  length,
  fan,
  gap = 0,
  body,
  folds = 13,
  depth = 0.1,
  flare = 2.2,
  columns = 72,
  rows = 24,
}: SkirtOptions) {
  // Суцільну зшиваємо ззаду, щоб шва не було видно.
  const angleAt = (u: number) => (gap > 0 ? gap + u * (TURN - gap * 2) : Math.PI + u * TURN);
  let girth = 0;
  for (let index = 1; index <= 60; index += 1) {
    const a = waist(angleAt((index - 1) / 60), y, 0.008);
    const b = waist(angleAt(index / 60), y, 0.008);
    girth += Math.hypot(a[0] - b[0], a[2] - b[2]);
  }
  const inner = girth / fan;
  return new Cloth({
    columns,
    rows,
    body,
    seams: gap > 0 ? [] : Array.from({ length: rows }, (_, row) => [row * columns, (row + 1) * columns - 1]),
    bendStiffness: 0.35,
    puff: (u, v) => 0.02 + depth * Math.min(1, v * 3) * (0.5 + 0.5 * Math.sin(u * TURN * folds + Math.sin(u * TURN * 3) * 0.9)),
    pattern: (u, v) => [Math.cos(u * fan) * (inner + v * length), Math.sin(u * fan) * (inner + v * length)],
    start: (u, v) => {
      const [x, , z] = waist(angleAt(u), y, 0.008);
      const spread = 1 + flare * Math.sin((v * Math.PI) / 2);
      return [x * spread, y - v * length * 0.95, z * spread];
    },
    isPinned: (_, row) => row === 0,
  });
}

/** Пояс навколо талії зі складками. */
export const sash = (body: Shell, top: number, bottom: number, material: Material, grow = 0.012) =>
  solid(
    surface(140, 24, (u, v) => {
      const angle = u * TURN;
      const fold = 0.0028 * Math.sin(v * 22 + Math.sin(angle * 2) * 1.4) + 0.006 * Math.sin(v * Math.PI);
      return body(angle, top + (bottom - top) * v + 0.008 * Math.sin(angle + 0.6), grow + fold);
    }),
    material,
  );

/** Кінець пояса, що звисає від вузла. */
export const sashEnd = ([x, y, z]: Vec, length: number, lean: number, material: Material) =>
  solid(
    surface(24, 40, (u, v) => {
      const wide = 0.02 + 0.034 * v;
      const across = (u - 0.5) * 2;
      return [
        x + lean * v + across * wide,
        y - v * length,
        z + 0.16 * v ** 0.8 + 0.007 * Math.sin(across * 5 + v * 3) * (0.4 + v),
      ];
    }),
    material,
  );

export function button(at: Vec, size: number, material: Material, flat = 0.55) {
  const item = solid(new SphereGeometry(size, 20, 14), material);
  item.position.set(...at);
  item.scale.z = flat;
  return item;
}

/** Кільце тасьми на рукаві. */
export const band = (side: number, at: number, radius: number, material: Material, arm: CatmullRomCurve3, size = 0.004) =>
  solid(
    sleeve(side, at - 0.008, at + 0.008, (_, v) => radius + size * Math.sin(v * Math.PI), arm),
    material,
  );

type BootOptions = {
  /** Висота халяви. */
  top: number;
  /** Відворот халяви. */
  hasCuff?: boolean;
  /** Наскільки загнуто носок. */
  curl?: number;
};

export function boots(material: Material, { top, hasCuff = false, curl = 0 }: BootOptions) {
  const group = new Group();
  for (const side of [1, -1]) {
    const boot = new Group();
    boot.add(
      solid(
        surface(56, 60, (u, v) => {
          const angle = u * TURN;
          const y = top - v * (top - 0.05);
          const calf = 0.056 + 0.022 * Math.sin(Math.min(1, (y / top) * 1.05) * Math.PI * 0.62);
          const crease = 0.0035 * Math.sin(y * 95 + Math.sin(angle) * 1.5) * Math.exp(-(((y - 0.13) / 0.06) ** 2));
          return [Math.sin(angle) * (calf + crease), y, Math.cos(angle) * (calf * 1.1 + crease)];
        }),
        material,
      ),
      solid(
        surface(48, 56, (u, v) => {
          const angle = u * TURN;
          const along = Math.cos(v * Math.PI);
          const cap = Math.sqrt(Math.max(0, 1 - Math.abs(along) ** 3));
          const height = 0.036 + 0.075 / (1 + Math.exp((-along - 0.05) * 7));
          const wide = 0.044 + 0.01 * Math.sin(v * 5 + 0.6);
          const up = Math.cos(angle);
          const lift = curl * Math.max(0, -along - 0.35) ** 2;
          return [
            Math.sin(angle) * wide * cap,
            (up > 0 ? 0.012 + up * height * cap : 0.012 * (1 + up)) + lift,
            0.055 - along * 0.15,
          ];
        }),
        material,
      ),
    );
    if (hasCuff) {
      boot.add(
        solid(
          surface(64, 16, (u, v) => {
            const angle = u * TURN;
            const reach = 0.082 + 0.026 * Math.sin(v * 2.2);
            return [Math.sin(angle) * reach, top + 0.012 - v * 0.11, Math.cos(angle) * reach * 1.08];
          }),
          material,
        ),
      );
    }
    boot.position.set(side * 0.108, 0, 0.005);
    boot.rotation.y = side * 0.16;
    group.add(boot);
  }
  return group;
}

/** Шабля в піхвах при лівому боці. */
export function sabre(sheath: Material = leather('#1a0f0b')) {
  const group = new Group();
  const steel = new MeshStandardMaterial({ color: '#cfd2d6', metalness: 1, roughness: 0.24, envMapIntensity: 1.6 });
  const gold = goldMetal();
  const curve = (t: number): Vec => [0.25 + t * 0.12, 1.0 - t * 0.62, 0.14 - t * 0.3 - 0.09 * Math.sin(t * Math.PI)];
  const blade = (from: number, to: number, wide: number, material: Material) =>
    solid(
      surface(24, 50, (u, v) => {
        const t = from + (to - from) * v;
        const [x, y, z] = curve(t);
        const angle = u * TURN;
        const closed = Math.sqrt(Math.max(0, 1 - Math.max(0, (t - 0.94) / 0.06) ** 2));
        return [
          x + Math.sin(angle) * 0.007 * closed,
          y + Math.cos(angle) * wide * 0.4 * closed,
          z + Math.cos(angle) * wide * closed,
        ];
      }),
      material,
    );
  group.add(
    blade(0, 1, 0.019, sheath),
    blade(0, 0.07, 0.0215, gold),
    blade(0.3, 0.35, 0.0215, gold),
    blade(0.9, 1, 0.0215, gold),
  );
  const grip: Vec[] = [
    [0.248, 1.01, 0.145],
    [0.238, 1.055, 0.175],
    [0.232, 1.1, 0.19],
  ];
  group.add(cord(grip, 0.0115, sheath));
  group.add(
    cord(
      [
        [0.25, 1.004, 0.125],
        [0.246, 1.008, 0.19],
        [0.236, 1.06, 0.215],
        [0.232, 1.108, 0.196],
      ],
      0.0045,
      steel,
    ),
  );
  const pommel = solid(new SphereGeometry(0.0155, 20, 14), gold);
  pommel.position.set(0.231, 1.11, 0.192);
  group.add(pommel);
  return group;
}

/** Наскільки плащ заходить наперед, рахуючи від середини спини. */
export const CAPE_SPREAD = 2.2;

/** Лінія, де плащ пришито до коміра: спереду нижче, на ключицях. */
export function capeLine(angle: number, grow = 0.012): Vec {
  const front = (1 + Math.cos(angle)) / 2;
  return jacket(angle, 1.446 - 0.02 * front, grow);
}

/** Плащ на плечах, відкритий спереду. */
export function createCape(
  line: (angle: number) => Vec = capeLine,
  skirt: Ellipsoid = { center: [0, 0.1, -0.06], radius: [0.43, 0.8, 0.26] },
  fan = 3.5,
) {
  return new Cloth({
    columns: 72,
    rows: 27,
    body: [
      { center: [0, 1.31, -0.012], radius: [0.26, 0.135, 0.135] },
      { center: [0, 1.0, -0.03], radius: [0.25, 0.5, 0.14] },
      // Руки: плащ лягає на них зверху.
      ...[1, -1].flatMap((side): Ellipsoid[] => [
        { center: [side * 0.225, 1.21, -0.012], radius: [0.09, 0.2, 0.09] },
        { center: [side * 0.272, 0.97, 0.045], radius: [0.08, 0.24, 0.11] },
      ]),
      skirt,
    ],
    bendStiffness: 0.3,
    puff: (u, v) => 0.16 * Math.min(1, v * 4) * (0.5 + 0.5 * Math.sin(u * Math.PI * 24 + Math.sin(u * 15) * 1.2)),
    pattern: (u, v) => [Math.cos(u * fan) * (0.14 + v * 1.36), Math.sin(u * fan) * (0.14 + v * 1.36)],
    start: (u, v) => {
      const [x, y, z] = line(Math.PI - CAPE_SPREAD + u * CAPE_SPREAD * 2);
      const wide = 1 + v * 3.6;
      return [x * wide, y - v * 1.2, z * wide - v * 0.16];
    },
    isPinned: (_, row) => row === 0,
  });
}

/** Широкий рукав із живої тканини: висить від ліктя. */
export const hangingSleeve = (side: number, body: Ellipsoid[], { y = 1.13, length = 0.62, fan = 3.4 } = {}) =>
  skirt({
    waist: (angle, height, grow = 0) => [
      side * 0.243 + Math.sin(angle) * (0.05 + grow),
      height - 0.012 * Math.sin(angle) * side,
      -0.006 + Math.cos(angle) * (0.05 + grow),
    ],
    y,
    length,
    fan,
    body,
    folds: 4,
    depth: 0.12,
    flare: 1.4,
    columns: 26,
    rows: 15,
  });

/** Рука, відведена вбік, щоб тримати посох. */
export const raisedArm = (side: number) =>
  new CatmullRomCurve3([
    new Vector3(side * 0.13, 1.35, -0.012),
    new Vector3(side * 0.2, 1.31, -0.01),
    new Vector3(side * 0.275, 1.21, 0.0),
    new Vector3(side * 0.345, 1.13, 0.08),
    new Vector3(side * 0.405, 1.12, 0.19),
  ]);

/** Посох проходить крізь долоню відведеної руки. */
export function staff(side: number, glow = { color: '#ffb45a', emissive: '#ff8a2a' }) {
  const group = new Group();
  const wood = new MeshStandardMaterial({ color: '#4a2c17', roughness: 0.75, envMapIntensity: 0.6 });
  const gold = goldMetal();
  const crystal = new MeshPhysicalMaterial({
    ...glow,
    emissiveIntensity: 0.7,
    roughness: 0.08,
    clearcoat: 1,
    envMapIntensity: 1.6,
  });
  const x = side * 0.425;
  const z = 0.235;
  group.add(
    solid(
      surface(28, 160, (u, v) => {
        const angle = u * TURN;
        const y = 1.78 - v * 1.765;
        const knots = 0.0022 * Math.sin(y * 31) + 0.0016 * Math.sin(angle * 3 + y * 40);
        const reach = 0.0135 + 0.004 * v + knots;
        return [x + 0.007 * Math.sin(y * 7) + Math.sin(angle) * reach, y, z + 0.006 * Math.cos(y * 6) + Math.cos(angle) * reach];
      }),
      wood,
    ),
  );
  // Гілки обіймають кристал.
  for (let index = 0; index < 4; index += 1) {
    const turn = (index / 4) * TURN;
    const claw = [
      [0.012, 1.74],
      [0.045, 1.8],
      [0.05, 1.86],
      [0.022, 1.925],
    ].map(([reach = 0, y = 0]): Vec => [x + Math.sin(turn) * reach, y, z + Math.cos(turn) * reach]);
    group.add(cord(claw, 0.0065, wood));
  }
  const gem = solid(new SphereGeometry(1, 6, 4), crystal);
  gem.scale.set(0.03, 0.055, 0.03);
  gem.position.set(x, 1.855, z);
  group.add(gem);
  for (const y of [1.735, 1.21, 1.05]) {
    group.add(
      cord(
        ring(20, (angle): Vec => [x + Math.sin(angle) * 0.0165, y, z + Math.cos(angle) * 0.0165]),
        0.0035,
        gold,
        true,
      ),
    );
  }
  return group;
}

/** Стиснута долоня навколо посоха. */
export function fist(side: number, material: Material) {
  const group = new Group();
  for (let index = 0; index < 4; index += 1) {
    const finger = solid(new SphereGeometry(1, 20, 14), material);
    finger.scale.set(0.03, 0.0125, 0.03);
    finger.position.set(side * 0.425, 1.145 - index * 0.021, 0.232);
    group.add(finger);
  }
  const palm = solid(new SphereGeometry(1, 24, 18), material);
  palm.scale.set(0.024, 0.044, 0.04);
  palm.position.set(side * 0.412, 1.115, 0.21);
  group.add(palm);
  return group;
}

/** Гостроверхий капелюх: широкі хвилясті криси, верхівка зім'ята й зігнута набік. */
export function createPointedHat() {
  const felt = new MeshPhysicalMaterial({
    roughness: 0.92,
    sheen: 0.45,
    sheenRoughness: 0.5,
    envMapIntensity: 0.45,
    side: DoubleSide,
  });
  const gold = goldMetal();
  const ribbon = new MeshPhysicalMaterial({
    color: '#2a0f38',
    roughness: 0.4,
    sheen: 0.6,
    sheenColor: '#8c5bd0',
    side: DoubleSide,
  });
  const hat = new Group();
  const brim = (angle: number, v: number): Vec => {
    const reach = v * 0.15;
    const wave = v ** 1.6 * (0.022 * Math.sin(angle * 2 + 0.7) + 0.009 * Math.sin(angle * 5));
    return [Math.sin(angle) * (0.09 + reach), -0.022 * v ** 2 + wave, Math.cos(angle) * (0.108 + reach)];
  };
  const cone = (angle: number, v: number, grow = 0): Vec => {
    const taper = (1 - v) ** 0.92;
    const crumple = 0.006 * Math.sin(v * 24 + Math.sin(angle + v * 5) * 1.6) * Math.min(1, v * 4) * taper ** 0.4;
    const bend = Math.max(0, v - 0.42);
    return [
      Math.sin(angle) * (0.09 * taper + crumple + grow) - bend ** 1.7 * 0.3,
      v * 0.36 - bend ** 2 * 0.2,
      Math.cos(angle) * (0.108 * taper + crumple + grow) - bend ** 1.5 * 0.16,
    ];
  };
  hat.add(
    solid(
      surface(140, 24, (u, v) => brim(u * TURN, v)),
      felt,
    ),
  );
  hat.add(
    solid(
      surface(90, 90, (u, v) => cone(u * TURN, 1 - v)),
      felt,
    ),
  );
  hat.add(
    solid(
      surface(90, 10, (u, v) => cone(u * TURN, 0.125 - v * 0.12, 0.003)),
      ribbon,
    ),
  );
  hat.add(
    cord(
      ring(100, (angle) => brim(angle, 1)),
      0.0032,
      gold,
      true,
    ),
  );
  const buckle: Vec[] = [
    [-0.026, 0.04],
    [0.026, 0.04],
    [0.026, 0.005],
    [-0.026, 0.005],
  ].map(([x = 0, y = 0]) => [x, y, 0.108 - y * 0.32 + 0.006]);
  for (let index = 0; index < 4; index += 1) hat.add(cord([buckle[index]!, buckle[(index + 1) % 4]!], 0.0042, gold));
  hat.position.set(0, 1.713, 0.004);
  hat.rotation.x = -0.1;
  const paint = (look: FeltLook) => {
    felt.color.set(look.felt);
    felt.sheenColor.set(look.sheen);
  };
  return { hat, paint };
}

/** Нерівний, ніби обірваний поділ: маска прозорості. */
export function raggedHem(tatters: number, depth: number) {
  const context = canvas(2048, 512);
  const { width, height } = context.canvas;
  context.fillStyle = '#fff';
  context.beginPath();
  context.moveTo(0, 0);
  context.lineTo(width, 0);
  context.lineTo(width, height * (1 - depth));
  for (let index = tatters; index >= 0; index -= 1) {
    // Однаковий на обох краях, тому шва не видно.
    const phase = (index % tatters) * 2.4;
    const x = (index / tatters) * width;
    const step = width / tatters;
    context.lineTo(x + step * 0.22, height * (1 - depth * (0.95 + 0.3 * Math.sin(phase))));
    context.lineTo(x, height * (1 - depth * 0.42 * (1 + Math.sin(phase * 1.7))));
    context.lineTo(x - step * 0.3, height * (1 - depth * (0.8 + 0.25 * Math.cos(phase))));
  }
  context.lineTo(0, 0);
  context.fill();
  return new CanvasTexture(context.canvas);
}

/** Золоті зорі та місяці для мантії. */
export function drawStars(context: CanvasRenderingContext2D) {
  const { width, height } = context.canvas;
  const star = (x: number, y: number, size: number, turn: number) => {
    context.beginPath();
    for (let index = 0; index < 10; index += 1) {
      const angle = turn + (index / 10) * TURN;
      const reach = index % 2 ? size * 0.4 : size;
      context.lineTo(x + Math.sin(angle) * reach, y - Math.cos(angle) * reach);
    }
    context.fill();
  };
  const moon = (x: number, y: number, size: number) => {
    context.beginPath();
    context.arc(x, y, size, 0.5, TURN - 0.5);
    context.arc(x + size * 0.45, y, size * 0.76, TURN - 0.72, 0.72, true);
    context.fill();
  };
  const columns = 26;
  for (let row = 0; row < 7; row += 1) {
    for (let column = 0; column < columns; column += 1) {
      const seed = Math.abs(Math.sin(row * 12.9 + column * 78.2) * 43758.5) % 1;
      const x = ((column + 0.5 + (row % 2) * 0.5) / columns) * width;
      const y = height * (0.06 + row * 0.12) + (seed - 0.5) * 46;
      if (seed > 0.86) moon(x, y, 20);
      else star(x, y, 7 + seed * 15, seed * 1.2);
    }
  }
  context.fillRect(0, height - 12, width, 12);
  context.fillRect(0, height - 122, width, 7);
  for (let index = 0; index < 48; index += 1) star(((index + 0.5) / 48) * width, height - 64, index % 2 ? 17 : 34, 0);
}
