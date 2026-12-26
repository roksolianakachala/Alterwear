import {
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  CatmullRomCurve3,
  DoubleSide,
  Group,
  MeshPhysicalMaterial,
  RepeatWrapping,
  SphereGeometry,
  SRGBColorSpace,
  Vector3,
  type Material,
} from 'three';
import type { Vec } from './cloth';
import { fur, furBall, furRing } from './fur';
import { goldMetal } from './garments';
import { givenPose, raisedArm, skull, sleeve } from './mannequin';
import { canvas } from './materials';
import { cord, profile, ring, solid, surface } from './shapes';
import type { Shell } from './tailoring';

const TURN = Math.PI * 2;

/** Проста тканина або фетр. */
export const felt = (color: string, roughness = 0.9) =>
  new MeshPhysicalMaterial({ color, roughness, sheen: 0.4, sheenRoughness: 0.5, envMapIntensity: 0.5, side: DoubleSide });
/** Гладкий пластик, намистини, очі. */
export const glossy = (color: string) =>
  new MeshPhysicalMaterial({ color, roughness: 0.2, clearcoat: 0.8, envMapIntensity: 1.1, side: DoubleSide });

/** Тканина з намальованим узором. */
export function printed(width: number, height: number, draw: (context: CanvasRenderingContext2D) => void, repeat = [1, 1]) {
  const context = canvas(width, height);
  draw(context);
  const map = new CanvasTexture(context.canvas);
  map.colorSpace = SRGBColorSpace;
  map.wrapS = map.wrapT = RepeatWrapping;
  map.repeat.set(repeat[0]!, repeat[1]!);
  map.anisotropy = 8;
  return new MeshPhysicalMaterial({ map, roughness: 0.85, sheen: 0.2, envMapIntensity: 0.5, side: DoubleSide });
}

/** Поперечні смужки. */
export const striped = (first: string, second: string, count: number) =>
  printed(
    8,
    64,
    (context) => {
      context.fillStyle = first;
      context.fillRect(0, 0, 8, 64);
      context.fillStyle = second;
      context.fillRect(0, 32, 8, 32);
    },
    [1, count],
  );

export function ball(at: Vec, size: number | Vec, material: Material) {
  const item = solid(new SphereGeometry(1, 20, 14), material);
  item.scale.set(...((typeof size === 'number' ? [size, size, size] : size) as Vec));
  item.position.set(...at);
  return item;
}

/** Трубка вздовж кривої з радіусом, що залежить від кута й відстані. */
const tube = (points: Vec[], radius: (angle: number, v: number) => number, material: Material, detail = 48) =>
  solid(sleeve(1, 0, 1, radius, new CatmullRomCurve3(points.map((point) => new Vector3(...point))), detail), material);

const MIDDLE = 1.678;
const TOP = 0.148;
/** Точка на шапці з каптуром: купол над головою, нижче прилягає до щік і шиї. */
function hoodAt(angle: number, y: number, grow = 0): Vec {
  const up = Math.max(0, (y - MIDDLE) / TOP);
  const reach = Math.sqrt(Math.max(0, 1 - up ** 2.3));
  const down = Math.max(0, MIDDLE - y);
  // Під підборіддям шапка звужується до шиї, а нижче лягає на плечі.
  const slim = 1 - 1.9 * Math.min(down, 0.14) + 2.2 * Math.max(0, down - 0.165);
  return [
    Math.sin(angle) * (0.094 + grow) * reach * slim,
    y + grow * up,
    Math.cos(angle) * (0.116 + grow) * reach * slim + 0.006 - down * 0.06,
  ];
}
/** Наскільки відкрите обличчя на висоті y: овал від чола до підборіддя. */
const FACE = { middle: 1.655, tall: 0.098 };
const faceAt = (y: number) => 0.92 * Math.sqrt(Math.max(0, 1 - Math.abs((y - FACE.middle) / FACE.tall) ** 2.4));

export type Ears = 'pointed' | 'round' | 'long';
export type Beast = {
  color: string;
  /** Щоки, мордочка й груди. */
  light: string;
  ears: Ears;
  inner: string;
  /** Кінчики вух і хвоста. */
  tip?: string;
  nose?: string;
  mane?: string;
  /** Яка мордочка над чолом. low: лише носик і вуса на обличчі, щоб поверх сів капелюх. */
  face?: 'high' | 'low';
  muzzle?: Vec;
  hasWhiskers?: boolean;
};

function ear(kind: Ears, side: number, { color, inner, tip = color }: Beast) {
  const shape = {
    pointed: { wide: 0.042, tall: 0.105, of: (v: number) => Math.min(1, (1 - v) * 1.15) ** 0.85, lean: -0.24 },
    round: {
      wide: 0.044,
      tall: 0.074,
      of: (v: number) => Math.sqrt(Math.max(0, 1 - Math.max(0, v * 1.3 - 0.3) ** 2)),
      lean: -0.6,
    },
    long: {
      wide: 0.03,
      tall: 0.25,
      of: (v: number) => (0.62 + 0.5 * Math.sin(v * 2.6)) * Math.sqrt(Math.max(0, 1 - Math.max(0, v * 2 - 1) ** 3)),
      lean: -0.16,
    },
  }[kind];
  const at =
    (scale: number, forward: number) =>
    (u: number, v: number): Vec => {
      // Згори донизу, щоб поверхня дивилася назовні.
      const h = 1 - v;
      const angle = u * TURN;
      const half = shape.wide * Math.max(0.05, shape.of(h)) * scale;
      const cup = 0.5 * half * Math.sin(angle) ** 2;
      const bend = kind === 'long' ? 0.05 * Math.max(0, h - 0.45) ** 2 * side : 0;
      return [
        Math.sin(angle) * half + bend,
        h * shape.tall * (0.5 + 0.5 * scale) + (1 - scale) * 0.004,
        Math.cos(angle) * half * 0.3 * (scale < 1 ? 0.6 : 1) + cup - (kind === 'long' ? 0.05 * h * h : 0) + forward,
      ];
    };
  const item = new Group();
  item.add(
    fur(28, 18, at(1, 0), { color: (_, v) => (v < 0.3 ? tip : color), length: 0.006, repeat: [3, 2] }),
    solid(surface(28, 18, at(0.66, 0.015)), felt(inner)),
  );
  const place = kind === 'long' ? 0.038 : kind === 'round' ? 0.068 : 0.056;
  item.position.set(side * place, kind === 'round' ? 1.782 : 1.796, 0.0);
  item.rotation.set(-0.08, side * 0.3, side * shape.lean);
  return item;
}

/** Плюшева шапка-звірятко: вуха, мордочка над чолом і відкрите обличчя. */
export function beastHood(beast: Beast) {
  const { color, light, mane, nose = '#17110f', muzzle = [0.034, 0.024, 0.04], face = 'high', hasWhiskers } = beast;
  const hood = new Group();
  const at = (u: number, v: number): Vec => {
    const y = v < 0.5 ? MIDDLE + TOP * Math.cos(v * Math.PI) : MIDDLE - (v - 0.5) * 2 * 0.215;
    const open = faceAt(y);
    return hoodAt(open + u * (TURN - open * 2), y, 0.002);
  };
  hood.add(
    fur(72, 42, at, { color: (u, v) => (v > 0.52 && Math.min(u, 1 - u) < 0.09 ? light : color), length: 0.011, repeat: [8, 5] }),
  );
  // Край навколо обличчя
  const edge = Array.from({ length: 41 }, (_, index): Vec => {
    const t = (index / 40) * 2 - 1;
    const turn = t * Math.PI;
    const y = FACE.middle + FACE.tall * Math.sign(Math.cos(turn)) * Math.abs(Math.cos(turn)) ** (1 / 1.2);
    return hoodAt(Math.sign(t) * faceAt(y), y, 0.004);
  });
  hood.add(cord(edge.slice(0, -1), 0.0065, felt(light), true));
  for (const side of [1, -1]) hood.add(ear(beast.ears, side, beast));
  if (mane) {
    // Грива: кілька рядів довгого ворсу навколо обличчя.
    for (const [thick, grow, back] of [
      [0.03, 0.012, 0],
      [0.034, 0.022, 0.045],
    ] as const)
      hood.add(
        fur(
          72,
          14,
          (u, v) => {
            const angle = u * TURN;
            const around = v * TURN;
            const wide = 0.09 + grow + Math.cos(around) * thick;
            const tall = 0.125 + grow + Math.cos(around) * thick;
            return [Math.sin(angle) * wide, 1.675 + Math.cos(angle) * tall, 0.045 - back - Math.sin(around) * thick];
          },
          { color: mane, length: 0.042, repeat: [7, 1], droop: 0.25 },
        ),
      );
  }
  const dark = glossy('#0c0909');
  const [wide, tall, deep] = muzzle;
  const y = face === 'high' ? 1.773 : 1.648;
  const z = face === 'high' ? 0.112 : 0.104;
  if (face === 'high') {
    hood.add(furBall([0, y, z], [wide, tall, deep], { color: light, length: 0.006 }));
    for (const side of [1, -1]) {
      hood.add(ball([side * 0.037, y + 0.033, z - 0.018], [0.0095, 0.0115, 0.008], dark));
      hood.add(ball([side * 0.037 + 0.003, y + 0.037, z - 0.0105], 0.0026, glossy('#ffffff')));
    }
  }
  // Плюш товстий, тому голова звірятка більша за людську.
  hood.scale.set(1.13, 1.08, 1.13);
  hood.position.y = -1.6 * 0.08;
  const front = face === 'high' ? z + deep : z + 0.012;
  hood.add(ball([0, y + tall * 0.35, front], [0.0115, 0.0085, 0.008], glossy(nose)));
  if (hasWhiskers)
    for (const side of [1, -1])
      for (const lift of [-1, 0, 1])
        hood.add(
          cord(
            [
              [side * 0.015, y + lift * 0.004, front - 0.012],
              [side * 0.05, y + lift * 0.011 + 0.003, front - 0.012],
              [side * 0.085, y + lift * 0.019 - 0.003, front - 0.028],
            ],
            0.0011,
            felt('#efe6d8'),
          ),
        );
  return hood;
}

export type Tail = 'bushy' | 'thin' | 'tuft' | 'pom' | 'stub';
/** Хвіст кріпиться до пояса ззаду й виглядає збоку, щоб його було видно й спереду. */
export function beastTail(kind: Tail, color: string, tip = color) {
  if (kind === 'pom') return furBall([0, 0.93, -0.19], [0.052, 0.05, 0.05], { color, length: 0.02 });
  if (kind === 'stub') return furBall([0, 0.95, -0.165], [0.038, 0.036, 0.036], { color, length: 0.012 });
  const path = new CatmullRomCurve3(
    (
      [
        [0.0, 0.97, -0.13],
        [0.07, 0.86, -0.21],
        [0.2, 0.72, -0.27],
        [0.33, 0.7, -0.27],
        [0.42, 0.81, -0.24],
        [0.43, 0.97, -0.21],
        ...(kind === 'bushy' ? [] : [[0.38, 1.07, -0.2] as Vec]),
      ] as Vec[]
    ).map((point) => new Vector3(...point)),
  );
  const shape =
    kind === 'bushy'
      ? profile([
          [0, 0.018],
          [0.3, 0.05],
          [0.62, 0.074],
          [0.85, 0.052],
          [1, 0.002],
        ])
      : kind === 'tuft'
        ? profile([
            [0, 0.012],
            [0.8, 0.012],
            [0.9, 0.04],
            [1, 0.002],
          ])
        : profile([
            [0, 0.017],
            [0.9, 0.017],
            [1, 0.002],
          ]);
  const frames = 60;
  const sections = path.computeFrenetFrames(frames);
  return fur(
    26,
    frames - 20,
    (u, v) => {
      const at = Math.min(1, Math.max(0, v));
      const index = at * frames;
      const low = Math.min(frames - 1, Math.floor(index));
      const right = sections.normals[low]!.clone().lerp(sections.normals[low + 1]!, index - low);
      const front = sections.binormals[low]!.clone().lerp(sections.binormals[low + 1]!, index - low);
      const [reach = 0] = shape(at);
      const { x, y, z } = path
        .getPointAt(at)
        .addScaledVector(right, Math.cos(-u * TURN) * reach)
        .addScaledVector(front, Math.sin(-u * TURN) * reach);
      return [x, y, z];
    },
    {
      color: (_, v) => (v > (kind === 'tuft' ? 0.82 : 0.74) ? tip : color),
      length: kind === 'thin' ? 0.007 : kind === 'tuft' ? 0.014 : 0.028,
      repeat: [2, 7],
      droop: 0.1,
    },
  );
}

/** Світла грудка: овальна латка на тулубі. */
export const chestPatch = (body: Shell, color: string, top = 1.41, bottom = 1.0, wide = 0.62) =>
  fur(
    30,
    34,
    (u, v) => {
      const across = Math.sqrt(Math.max(0.03, 1 - (2 * v - 1) ** 2));
      return body((u - 0.5) * 2 * wide * across, top + (bottom - top) * v, 0.0085);
    },
    { color, length: 0.011, repeat: [2, 3] },
  );

/** Опушка на зап'ястку, комірі, подолі чи халяві. */
export const cuff = (x: number, y: number, z: number, reach: number, thick: number, color: string, length?: number) =>
  furRing((angle) => [x + Math.sin(angle) * reach, y, z + Math.cos(angle) * reach], thick, { color, length, repeat: [4, 1] }, 28);

/** Опушка на рукаві опущеної руки. Коли рука щось тримає, лягає навколо піднятого зап'ястка. */
export function wristCuff(side: number, [x, y, z]: Vec, reach: number, thick: number, color: string, length?: number) {
  const pose = givenPose();
  if (!pose?.isRaised || side > 0)
    return cuff(side * (x + (side > 0 ? (pose?.left ?? 0) : (pose?.right ?? 0))), y, z, reach, thick, color, length);
  const arm = raisedArm(side);
  const at = arm.getPointAt(0.93);
  const along = arm.getTangentAt(0.93);
  const across = new Vector3(0, 1, 0).cross(along).normalize();
  const up = along.clone().cross(across);
  return furRing(
    (angle) => {
      const [right, top] = [Math.sin(angle) * reach, Math.cos(angle) * reach];
      return [at.x + across.x * right + up.x * top, at.y + across.y * right + up.y * top, at.z + across.z * right + up.z * top];
    },
    thick,
    { color, length, repeat: [4, 1] },
    28,
  );
}
export const furCollar = (color: string, body: Shell, y = 1.448, thick = 0.026, length?: number) =>
  furRing((angle) => body(angle, y - 0.018 * Math.max(0, Math.cos(angle)), 0.006), thick, { color, length });

/** М'який ковпак, що звисає набік. */
export function cap(material: Material, { trim, end, tall = 1 }: { trim?: string; end?: 'pom' | 'bell'; tall?: number }) {
  const item = new Group();
  const points: Vec[] = [
    [0, 1.715, 0.002],
    [0, 1.79, -0.008],
    [0.012, 1.86, -0.022],
    [0.065, 1.9 + 0.03 * tall, -0.03],
    [0.13, 1.885 + 0.02 * tall, -0.028],
    [0.168, 1.82, -0.012],
    [0.176, 1.82 - 0.085 * tall, 0.012],
  ];
  const width = profile([
    [0, 0.09],
    [0.2, 0.088],
    [0.42, 0.064],
    [0.7, 0.036],
    [1, 0.013],
  ]);
  item.add(
    tube(
      points,
      (angle, v) => {
        const [reach = 0] = width(v);
        const deep = 1 + 0.2 * Math.sin(angle) ** 2 * Math.max(0, 1 - v * 2.4);
        return reach * deep + 0.0035 * Math.sin(v * 38 + Math.sin(angle) * 1.8) * Math.min(1, v * 5) * (1 - v);
      },
      material,
    ),
  );
  if (trim)
    item.add(
      furRing((angle) => [Math.sin(angle) * 0.088, 1.722 - 0.012 * Math.cos(angle), Math.cos(angle) * 0.107 + 0.002], 0.021, {
        color: trim,
        length: 0.013,
      }),
    );
  const [x, y, z] = points.at(-1)!;
  if (end === 'pom') item.add(furBall([x, y - 0.02, z], [0.034, 0.034, 0.034], { color: trim ?? '#f4efe6', length: 0.016 }));
  if (end === 'bell') item.add(ball([x, y - 0.012, z], 0.017, goldMetal()));
  return item;
}

/** Борода й вуса. drop: до якої висоти сягає. */
export function beard(color: string, drop = 1.36) {
  const item = new Group();
  const strand = { color, length: 0.022, repeat: [5, 4] as [number, number], droop: 0.7 };
  item.add(
    fur(
      44,
      34,
      (u, v) => {
        const across = (u - 0.5) * 2;
        // На щоках борода тонка й широка, нижче підборіддя збирається в округлий клин.
        const wide = 0.079 * (1 - v ** 3.2) ** 0.7 * (1 + 0.16 * Math.sin(v * Math.PI));
        const y = 1.63 + 0.055 * Math.abs(across) ** 2.5 * (1 - v) + (drop - 1.63) * v;
        const bulge = 0.106 + 0.034 * Math.sin(Math.min(1, v * 1.15) * Math.PI) ** 0.8 + 0.028 * v;
        return [across * wide, y, bulge - (0.085 - 0.03 * v) * Math.abs(across) ** 2.2];
      },
      strand,
    ),
  );
  for (const side of [1, -1])
    item.add(
      fur(
        20,
        18,
        (u, v) => {
          const angle = u * TURN;
          const thick = 0.0125 * Math.sin(Math.min(1, 0.18 + v * 0.82) * Math.PI) ** 0.7;
          return [
            side * (0.004 + v * 0.062) + Math.sin(angle) * 0.002,
            1.641 - 0.03 * v ** 1.6 + Math.cos(angle * side) * thick,
            0.128 - 0.05 * v ** 1.8 - Math.sin(angle * side) * thick,
          ];
        },
        { ...strand, length: 0.012, repeat: [2, 2] },
      ),
    );
  return item;
}

/** Хустка на голові, як у пастухів: спадає на плечі, зверху шнур. */
export function headscarf(material: Material, band: Material) {
  const item = new Group();
  const at = (angle: number, y: number, grow = 0): Vec => {
    if (y > 1.6) return hoodAt(angle, y, grow - 0.014 + 0.05 * Math.max(0, 1.7 - y));
    const down = (1.6 - y) / 0.2;
    const [x, , z] = hoodAt(angle, 1.6, grow - 0.009);
    const fold = 0.007 * down * Math.sin(angle * 9);
    return [
      x * (1 + 0.75 * down ** 1.3) + Math.sin(angle) * fold,
      y,
      z * (1 + 0.1 * down) - 0.035 * down + Math.cos(angle) * fold,
    ];
  };
  item.add(
    solid(
      surface(140, 70, (u, v) => {
        const y = v < 0.4 ? MIDDLE + TOP * 0.96 * Math.cos((v / 0.4) * (Math.PI / 2)) : MIDDLE - ((v - 0.4) / 0.6) * 0.27;
        const open = 1.02 * Math.min(1, Math.max(0, (1.748 - y) / 0.05)) ** 0.5;
        return at(open + u * (TURN - open * 2), y);
      }),
      material,
    ),
    cord(
      ring(60, (angle) => at(angle, 1.752 + 0.006 * Math.cos(angle + Math.PI), 0.003)),
      0.0075,
      band,
      true,
    ),
  );
  return item;
}

/** Плаский листок, пелюстка або перо з центральною жилкою. */
export const blade = (length: number, wide: number, bend: number, tip = 0.35) =>
  surface(8, 14, (u, v) => {
    const across = (u - 0.5) * 2;
    const shape = Math.sin(Math.min(1, Math.max(0, 0.08 + v * 0.92)) * Math.PI) ** 0.6 * (1 - tip * v);
    return [across * wide * shape, -v * length, bend * length * v * v - 0.3 * wide * across ** 2 * shape];
  });

/** Крила янгола: три ряди пер на дузі від лопаток. */
export function wings(material: Material) {
  const item = new Group();
  const rows = [
    { count: 12, length: 0.5, wide: 0.034, lift: 0, near: 0 },
    { count: 12, length: 0.32, wide: 0.032, lift: 0.01, near: 0.012 },
    { count: 13, length: 0.17, wide: 0.029, lift: 0.02, near: 0.024 },
  ];
  for (const side of [1, -1]) {
    const arc = new CatmullRomCurve3(
      (
        [
          [0.05, 1.33, -0.16],
          [0.12, 1.5, -0.2],
          [0.27, 1.64, -0.24],
          [0.42, 1.66, -0.25],
          [0.52, 1.57, -0.24],
        ] as Vec[]
      ).map(([x, y, z]) => new Vector3(side * x, y, z)),
    );
    item.add(
      tube(
        arc.getPoints(14).map(({ x, y, z }): Vec => [x, y, z]),
        (_, v) => 0.021 - 0.011 * v,
        material,
        24,
      ),
    );
    for (const { count, length, wide, lift, near } of rows)
      for (let index = 0; index < count; index += 1) {
        const t = index / (count - 1);
        const feather = solid(blade(length * (0.62 + 0.5 * Math.sin(0.35 + t * 1.9)), wide, 0.08), material);
        const { x, y, z } = arc.getPointAt(0.04 + t * 0.96);
        feather.position.set(x, y + lift, z + near - 0.004 * (index % 2));
        feather.rotation.set(-0.05, -side * 0.25, side * (0.02 + 0.62 * t ** 1.5));
        item.add(feather);
      }
  }
  return item;
}

/** Золоте коло над головою на тонкому дроті. */
export function halo() {
  const item = new Group();
  const gold = goldMetal();
  gold.emissive.set('#a86a10');
  gold.emissiveIntensity = 0.6;
  item.add(
    cord(
      ring(48, (angle): Vec => [Math.sin(angle) * 0.108, 1.87 - 0.02 * Math.cos(angle), Math.cos(angle) * 0.108 - 0.01]),
      0.0068,
      gold,
      true,
    ),
    cord(
      ring(48, (angle) => skull(angle, 1.742 + 0.008 * (1 - Math.cos(angle)), 0.003)),
      0.0028,
      gold,
      true,
    ),
    cord(
      [
        [0, 1.758, -0.075],
        [0, 1.83, -0.125],
        [0, 1.89, -0.118],
      ],
      0.0025,
      gold,
    ),
  );
  return item;
}

/** Гранована зірка з опуклою серединою. Лицем до глядача. */
export function star(size: number, material: Material | Material[], points = 5, sharp = 0.42) {
  const position: number[] = [];
  const corner = (index: number): Vec => {
    const angle = (index / (points * 2)) * TURN;
    const reach = index % 2 ? size * sharp : size;
    return [Math.sin(angle) * reach, Math.cos(angle) * reach, 0];
  };
  const geometry = new BufferGeometry();
  for (const face of [1, -1])
    for (let index = 0; index < points * 2; index += 1) {
      const [a, b] = [corner(index), corner(index + 1)];
      const middle: Vec = [0, 0, face * size * 0.2];
      position.push(...middle, ...(face > 0 ? [...b, ...a] : [...a, ...b]));
      if (Array.isArray(material)) geometry.addGroup(position.length / 3 - 3, 3, Math.floor((index + 1) / 2) % material.length);
    }
  geometry.setAttribute('position', new BufferAttribute(Float32Array.from(position), 3));
  geometry.setAttribute('uv', new BufferAttribute(new Float32Array((position.length / 3) * 2), 2));
  geometry.computeVertexNormals();
  return solid(geometry, material as Material);
}

/** Дерев'яна палиця в піднятій руці. */
export const pole = (material: Material, top: number, bottom = 0.015) =>
  solid(
    surface(20, 90, (u, v) => {
      const angle = u * TURN;
      const y = top + (bottom - top) * v;
      const reach = 0.0125 + 0.0014 * Math.sin(y * 34) + 0.001 * Math.sin(angle * 3 + y * 30);
      return [-0.425 + 0.004 * Math.sin(y * 7) + Math.sin(angle) * reach, y, 0.235 + Math.cos(angle) * reach];
    }),
    material,
  );
/** Пастуша ґирлиґа. */
export function crook(material: Material) {
  const item = new Group();
  const bend: Vec[] = Array.from({ length: 13 }, (_, index) => {
    const angle = (index / 12) * Math.PI * 1.25;
    return [-0.425 + 0.062 * (1 - Math.cos(angle)), 1.72 + 0.075 * Math.sin(angle), 0.235];
  });
  item.add(pole(material, 1.7), cord([[-0.425, 1.62, 0.235], [-0.425, 1.67, 0.235], ...bend], 0.0125, material));
  return item;
}

/** Кошик у лівій руці. inside складає щось усередину. */
export function basket(inside: (at: Vec) => Group, reach = 0) {
  const item = new Group();
  const wicker = printed(
    64,
    64,
    (context) => {
      context.fillStyle = '#5b3414';
      context.fillRect(0, 0, 64, 64);
      for (let row = 0; row < 4; row += 1)
        for (let column = 0; column < 4; column += 1) {
          context.fillStyle = (row + column) % 2 ? '#b98544' : '#96652f';
          context.fillRect(column * 16 + 1, row * 16 + 1, 15, 13);
        }
    },
    [8, 2.5],
  );
  const [x, y, z] = [0.315 + reach, 0.6, 0.09];
  const wide = (v: number) => 0.088 + 0.03 * v;
  item.add(
    solid(
      surface(48, 14, (u, v) => {
        const angle = u * TURN;
        const up = 1 - v;
        return [x + Math.sin(angle) * wide(up), y + up * 0.095, z + Math.cos(angle) * wide(up) * 1.2];
      }),
      wicker,
    ),
    solid(
      surface(40, 6, (u, v) => [x + Math.sin(u * TURN) * 0.115 * v, y + 0.074, z + Math.cos(u * TURN) * 0.138 * v]),
      felt('#e9dcc3'),
    ),
    cord(
      ring(40, (angle): Vec => [x + Math.sin(angle) * 0.119, y + 0.097, z + Math.cos(angle) * 0.143]),
      0.0085,
      wicker,
      true,
    ),
    cord(
      Array.from({ length: 17 }, (_, index): Vec => {
        const angle = (index / 16) * Math.PI;
        return [x - 0.012 * Math.sin(angle), y + 0.09 + 0.165 * Math.sin(angle), z + Math.cos(angle) * 0.135];
      }),
      0.0075,
      wicker,
    ),
    inside([x, y + 0.085, z]),
  );
  return item;
}

/** Квітка: пелюстки навколо серединки, лицем уперед. */
export function flower(size: number, petal: Material, heart: Material, petals = 6) {
  const item = new Group();
  ring(petals, (angle) => {
    const leaf = solid(blade(size, size * 0.42, 0.25, 0), petal);
    leaf.rotation.z = angle;
    item.add(leaf);
  });
  item.add(ball([0, 0, size * 0.08], [size * 0.27, size * 0.27, size * 0.18], heart));
  return item;
}

/** Бант: дві петлі, вузол і кінці. */
export function bow(material: Material, size: number) {
  const item = new Group();
  for (const side of [1, -1]) {
    item.add(
      solid(
        surface(36, 26, (u, v) => {
          const angle = u * TURN;
          const tall = 0.16 + 0.42 * Math.sin(Math.min(1, v * 1.1) * (Math.PI / 2)) ** 1.3;
          const thick = 0.05 + 0.24 * Math.sin(v * Math.PI);
          const closed = v > 0.9 ? Math.sqrt(Math.max(0, 1 - ((v - 0.9) / 0.1) ** 2)) : 1;
          return [
            side * v * size,
            (Math.cos(angle) * tall + 0.03 * Math.sin(angle * 5) * (1 - v)) * size * closed + 0.12 * size * v,
            -Math.sin(angle) * side * thick * size * closed,
          ];
        }),
        material,
      ),
      solid(
        surface(10, 20, (u, v) => [
          side * (0.06 + v * 0.42 + (u - 0.5) * 0.26 * (0.5 + v)) * size,
          (-v * 1.05 + 0.05 * Math.abs(u - 0.5) * v) * size,
          (0.05 + 0.08 * Math.sin(v * 5)) * size,
        ]),
        material,
      ),
    );
  }
  item.add(ball([0, 0, size * 0.06], [size * 0.15, size * 0.18, size * 0.14], material));
  return item;
}

/** Вишита планка на грудях сорочки. */
export function embroidery(body: Shell, thread = '#a3121c') {
  const material = printed(
    96,
    96,
    (context) => {
      context.fillStyle = '#efe6d6';
      context.fillRect(0, 0, 96, 96);
      const cross = (x: number, y: number) => context.fillRect(x * 8 + 1, y * 8 + 1, 7, 7);
      for (let y = 0; y < 12; y += 1)
        for (let x = 0; x < 12; x += 1) {
          const far = Math.abs(x - 5.5) + Math.abs(y - 5.5);
          context.fillStyle = far < 2.5 ? '#17110f' : thread;
          if (far < 2.5 || (far > 3.5 && far < 5.5) || x === 0 || x === 11) cross(x, y);
        }
    },
    [1, 5],
  );
  return solid(
    surface(20, 40, (u, v) => body((u - 0.5) * 0.52, 1.45 - v * 0.33, 0.0045)),
    material,
  );
}
