import {
  CatmullRomCurve3,
  Color,
  DataTexture,
  DoubleSide,
  Group,
  LinearFilter,
  LinearMipmapLinearFilter,
  MeshPhysicalMaterial,
  RepeatWrapping,
  Vector3,
} from 'three';
import type { Vec } from './cloth';
import { sleeve } from './mannequin';
import { cord, solid, surface } from './shapes';
import type { Shell } from './tailoring';

const TURN = Math.PI * 2;
/** Найширше місце голови: вище волосся лягає куполом, нижче спадає. */
const MIDDLE = 1.678;
const HEIGHT = 0.114;
const HAIRLINE = 1.768;

export type WigSetting = {
  /** Верхній шар одягу: на нього лягають довгі пасма. */
  outer: Shell;
  /** Капелюх ховає маківку, тому зачіска під ним пласка. */
  hasHat: boolean;
  hasHood: boolean;
  /** Під плащем довге волосся переносимо наперед. */
  hasCloak: boolean;
};

const ease = (from: number, to: number, at: number) => {
  const t = Math.min(1, Math.max(0, (at - from) / (to - from)));
  return t * t * (3 - 2 * t);
};
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

/** М'які смужки вздовж пасма: темніші й світліші волосини. */
function strands(repeat: number) {
  const size = 512;
  const data = new Uint8Array(size * 4);
  const wave = (index: number, count: number, shift: number) => Math.sin((index / size) * TURN * count + shift);
  for (let index = 0; index < size; index += 1) {
    const mixed = wave(index, 23, 0) + wave(index, 41, 1.7) + 0.8 * wave(index, 67, 4) + 0.6 * wave(index, 7, 2.2);
    const shade = 205 + mixed * 15;
    data.set([shade, shade, shade, 255], index * 4);
  }
  const texture = new DataTexture(data, size, 1);
  texture.wrapS = texture.wrapT = RepeatWrapping;
  texture.magFilter = LinearFilter;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.anisotropy = 8;
  texture.repeat.set(repeat, 1);
  texture.needsUpdate = true;
  return texture;
}

export function createWig(style: string, { outer, hasHat, hasHood, hasCloak }: WigSetting) {
  const isTight = hasHat || hasHood;
  const wig = new Group();
  const hairOf = (repeat: number) => {
    return new MeshPhysicalMaterial({
      roughness: 0.48,
      sheen: 0.3,
      sheenRoughness: 0.35,
      envMapIntensity: 0.8,
      side: DoubleSide,
      map: strands(repeat),
    });
  };
  const hair = hairOf(2);
  const lockHair = hairOf(0.3);
  const add = (geometry: ReturnType<typeof surface>, material = lockHair) => wig.add(solid(geometry, material));

  /** Точка на грудях або спині на відстані x від середини. */
  const onBody = (x: number, y: number, side: 1 | -1, grow: number): Vec => {
    const wide = outer(Math.PI / 2, y, grow)[0];
    const turn = Math.asin(Math.max(-0.96, Math.min(0.96, x / wide)));
    return [x, y, outer(side > 0 ? turn : Math.PI - turn, y, grow)[2]];
  };

  const volume = isTight ? 0.009 : ({ long: 0.017, bob: 0.022, curls: 0.019, braids: 0.01, updo: 0.015 }[style] ?? 0.015);
  const isLong = style === 'long' && !hasCloak;
  const hem = isLong ? 1.2 : ({ long: 1.588, bob: 1.565, curls: 1.6, braids: 1.585, updo: 1.59 }[style] ?? 1.58);

  // Волосся від маківки: на чолі проділ, далі пасма розходяться навколо обличчя.
  add(
    surface(320, isLong ? 110 : 70, (u, v) => {
      const dome = isLong ? 0.3 : 0.55;
      const y =
        v < dome ? MIDDLE + (HEIGHT + volume) * Math.cos((v / dome) * (Math.PI / 2)) : mix(MIDDLE, hem, (v - dome) / (1 - dome));
      const face = 0.98 * Math.min(1, Math.max(0, (HAIRLINE + volume - y) / 0.075)) ** 0.55;
      const behind = isLong ? ease(1.62, 1.46, y) : 0;
      const open = mix(face, 1.72, behind);
      const angle = open + u * (TURN - open * 2);
      const up = Math.max(0, (y - MIDDLE) / (HEIGHT + volume));
      const reach = Math.sqrt(Math.max(0, 1 - up ** 2.3));
      const down = Math.max(0, MIDDLE - y);
      // Край пасма підгорнуто до голови, інакше видно, що це тонка плівка.
      const rim = Math.min(1, Math.min(u, 1 - u) / 0.035) ** 0.5;
      const lock =
        (0.0042 * Math.sin(u * 71 + 2.4 * Math.sin(u * 23)) + 0.0018 * Math.sin(u * 167 + Math.sin(u * 41) * 2)) *
        Math.min(1, v * 5);
      let grow = (volume + lock) * (0.25 + 0.75 * rim);
      if (style === 'bob') grow += 0.012 * ease(0, 0.07, down) - 0.03 * ease(0.085, 0.125, down);
      else if (style === 'braids' || style === 'updo' || (style === 'long' && hasCloak))
        grow -= (0.018 + volume) * ease(0.02, 0.095, down);
      const back = Math.max(0, -Math.cos(angle));
      if (!isLong) grow -= down * 0.12 * back;
      let x = Math.sin(angle) * (0.077 + grow) * reach;
      let z = Math.cos(angle) * (0.098 + grow) * reach + 0.009;
      if (behind > 0) {
        x *= 1 + 0.25 * behind;
        const wave = ease(1.6, 1.4, y);
        x += 0.007 * wave * Math.sin(y * 42 + Math.sin(u * 17) * 1.6);
        const tip = ease(1.34, 1.2, y);
        x *= 1 - 0.35 * tip;
        const lift =
          0.02 + 0.012 * back * (1 - tip) + lock * 1.4 + 0.004 * wave * Math.sin(y * 42 + 1.4 + Math.sin(u * 17) * 1.6);
        z = mix(z, onBody(x, Math.min(y, 1.44), -1, lift)[2], ease(1.53, 1.43, y));
      }
      const uneven = isLong ? 0.05 * v ** 6 * Math.sin(u * 37 + Math.sin(u * 90)) : 0;
      return [x, y + uneven, z];
    }),
    hair,
  );

  /** Окреме пасмо, що звужується донизу. */
  const lock = (points: Vec[], thick: number, twist = 0) => {
    const path = new CatmullRomCurve3(points.map((point) => new Vector3(...point)));
    add(
      sleeve(
        1,
        0,
        1,
        (angle, v) => {
          const taper = Math.min(1, 0.35 + v * 6) * (1 - 0.85 * v ** 5) * (twist ? 1 - 0.25 * v : 1);
          const groove = twist ? 0.3 * Math.sin(angle + v * twist) : 0.12 * Math.sin(angle * 3 + v * 4);
          return thick * taper * (1 + groove);
        },
        path,
        twist ? 56 : 30,
      ),
    );
  };

  // Під каптуром місця мало, тому пасма тримаються ближче до обличчя.
  const [tuck, spread] = hasHood ? [0.012, 0.003] : [0, 0.007];
  if (style === 'long')
    for (const side of [1, -1])
      for (let index = 0; index < (hasCloak ? 8 : 5); index += 1) {
        const x = side * (0.062 + index * (hasHood ? 0.006 : hasCloak ? 0.0095 : 0.011));
        const end = 1.24 + 0.022 * ((index * 3) % 4);
        const wave = (y: number) => 0.008 * Math.sin(y * 40 + index * 0.9);
        lock(
          [
            [side * (0.08 - tuck), 1.665, 0.035 - index * spread],
            [side * (0.087 - tuck), 1.6, 0.04 - index * spread],
            [side * (0.08 - tuck + index * 0.003 * (hasHood ? 0 : 1)), 1.52, 0.045 - index * spread * 0.6],
            ...[1.43, 1.38, 1.33, 1.29, end].map((y) => onBody(x + wave(y), y, 1, 0.014 + (index % 2) * 0.007)),
          ],
          0.0135,
        );
      }

  if (style === 'curls' || style === 'updo') {
    const ringlets =
      style === 'updo'
        ? [1.12, -1.12]
        : Array.from({ length: hasHood ? 0 : 15 }, (_, index) => 1.12 + (index / 14) * (TURN - 2.24));
    if (style === 'curls' && hasHood) ringlets.push(1.12, 1.3, -1.12, -1.3);
    ringlets.forEach((angle, index) => {
      const isFront = Math.cos(angle) > 0;
      const back = Math.max(0, -Math.cos(angle));
      const end = style === 'updo' ? 1.5 : 1.475 - 0.075 * back + 0.014 * (index % 2);
      const at = (y: number, grow: number): Vec => [
        Math.sin(angle) * (0.077 + grow),
        y,
        Math.cos(angle) * (0.098 + grow) + 0.009,
      ];
      const reach = hasHood ? 0.004 : style === 'updo' ? 0.008 : 0.017 + 0.009 * (index % 2);
      lock(
        [at(1.7, reach - 0.008), at(1.64, reach + 0.004), at(1.56, reach + 0.004), at(end, reach + (isFront ? 0 : 0.012))],
        style === 'updo' ? 0.0105 : 0.0195,
        style === 'updo' ? 34 : 27,
      );
    });
  }

  if (style === 'braids') {
    const tie = new MeshPhysicalMaterial({ color: '#8f1428', roughness: 0.5, sheen: 0.6 });
    for (const side of [1, -1]) {
      const path = new CatmullRomCurve3(
        (
          [
            [side * 0.072, 1.625, -0.012],
            [side * 0.09, 1.57, 0.004],
            [side * 0.092, 1.5, 0.036],
            onBody(side * 0.092, 1.42, 1, 0.024),
            onBody(side * 0.085, 1.34, 1, 0.022),
            onBody(side * 0.08, 1.2, 1, 0.022),
          ] as Vec[]
        ).map((point) => new Vector3(...point)),
      );
      for (let strand = 0; strand < 3; strand += 1)
        wig.add(
          cord(
            Array.from({ length: 64 }, (_, index): Vec => {
              const t = index / 63;
              const { x, y, z } = path.getPointAt(t * 0.88);
              const phase = t * TURN * 4.5 + (strand * TURN) / 3;
              const wide = 0.0125 * Math.min(1, 0.4 + t * 5) * (1 - 0.3 * t);
              return [x + Math.sin(phase) * wide, y, z + Math.sin(phase * 2) * wide * 0.5];
            }),
            0.0098,
            lockHair,
          ),
        );
      const knot = path.getPointAt(0.885);
      const end = path.getPointAt(1);
      wig.add(
        cord(
          Array.from({ length: 12 }, (_, index): Vec => [
            knot.x + Math.sin((index / 12) * TURN) * 0.0125,
            knot.y,
            knot.z + Math.cos((index / 12) * TURN) * 0.0125,
          ]),
          0.005,
          tie,
          true,
        ),
      );
      lock(
        [
          [knot.x, knot.y + 0.006, knot.z],
          [knot.x, (knot.y + end.y) / 2, knot.z + 0.003],
          [end.x, end.y - 0.02, end.z],
        ],
        0.0155,
      );
    }
  }

  if (style === 'bob' && !hasHat)
    add(
      surface(120, 26, (u, v) => {
        const angle = (u - 0.5) * 2.1;
        const y = mix(HAIRLINE + volume + 0.012, 1.716 - 0.012 * Math.abs(angle) + 0.003 * Math.sin(u * 60), v ** 0.8);
        const reach = Math.sqrt(Math.max(0, 1 - Math.max(0, (y - MIDDLE) / (HEIGHT + volume + 0.002)) ** 2.3));
        const grow = volume - 0.006 * v + 0.002 * Math.sin(u * 58 + Math.sin(u * 19));
        return [Math.sin(angle) * (0.077 + grow) * reach, y, Math.cos(angle) * (0.1 + grow) * reach + 0.009];
      }),
      hair,
    );

  if (style === 'updo' && !hasHood) {
    // Під капелюхом вузол переїжджає на потилицю.
    const [center, size]: [Vec, Vec] = hasHat
      ? [
          [0, 1.645, -0.115],
          [0.05, 0.045, 0.036],
        ]
      : [
          [0, 1.838, -0.018],
          [0.072, 0.06, 0.074],
        ];
    add(
      surface(160, 50, (u, v) => {
        const angle = u * TURN;
        const tilt = v * Math.PI;
        const swirl = 1 + 0.045 * Math.sin(angle * 9 + v * 9) * Math.sin(tilt);
        return [
          center[0] + Math.sin(angle) * Math.sin(tilt) * size[0] * swirl,
          center[1] + Math.cos(tilt) * size[1],
          center[2] + Math.cos(angle) * Math.sin(tilt) * size[2] * swirl,
        ];
      }),
      hair,
    );
  }

  return {
    wig,
    paint: (color: Color, shine: Color) => {
      for (const material of [hair, lockHair]) {
        material.color.copy(color);
        material.sheenColor.copy(shine).multiplyScalar(0.5);
      }
    },
  };
}
