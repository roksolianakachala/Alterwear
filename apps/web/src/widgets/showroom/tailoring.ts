import { CatmullRomCurve3, DoubleSide, Group, MeshPhysicalMaterial, SphereGeometry, Vector3, type Material } from 'three';
import type { Vec } from './cloth';
import { givenPose, posed, sleeve } from './mannequin';
import { cord, profile, solid, surface } from './shapes';

const TURN = Math.PI * 2;

export type Shell = (angle: number, y: number, grow?: number) => Vec;

/** Тіло одягу за обхватами: висота, півширина, півглибина, зсув уперед. Кут 0 дивиться на глядача. */
export function shell(stops: number[][]): Shell {
  const at = profile(stops);
  return (angle, y, grow = 0) => {
    const [width = 0, depth = 0, shift = 0] = at(y);
    return [Math.sin(angle) * (width + grow), y, Math.cos(angle) * (depth + grow) + shift];
  };
}

/** Крій піджака: висота, півширина, півглибина, зсув уперед. Метри. */
const jacketCut = [
  [0.78, 0.2, 0.154, 0],
  [0.9, 0.19, 0.146, 0],
  [1.0, 0.174, 0.122, 0.002],
  [1.09, 0.164, 0.114, 0.004],
  [1.2, 0.175, 0.122, 0.004],
  [1.3, 0.198, 0.123, 0],
  [1.365, 0.212, 0.106, -0.006],
  [1.402, 0.197, 0.09, -0.012],
  [1.43, 0.15, 0.08, -0.014],
  [1.455, 0.096, 0.072, -0.012],
  [1.475, 0.074, 0.068, -0.008],
];
const cut = profile(jacketCut);
const BUTTON = 1.07;
const HEM = 0.79;
const TOP = 1.472;

export const jacket = shell(jacketCut);

/** Де на висоті y проходить край поли: вище ґудзика викот, нижче округлений розріз. */
function edge(y: number) {
  if (y > BUTTON) return 0.012 + 0.06 * Math.sin(Math.min(1, (y - BUTTON) / 0.36) * (Math.PI / 2)) ** 0.9;
  return 0.012 + 0.11 * ((BUTTON - y) / (BUTTON - HEM)) ** 2.4;
}
const angleAt = (x: number, y: number) => Math.asin(Math.min(1, x / cut(y)[0]!));

/** Рукав піджака ширший у плечі, ніж рука манекена. */
export const jacketArm = (side: number) =>
  posed(
    side,
    new CatmullRomCurve3([
      new Vector3(side * 0.14, 1.345, -0.012),
      new Vector3(side * 0.2, 1.31, -0.012),
      new Vector3(side * 0.235, 1.2, -0.016),
      new Vector3(side * 0.262, 1.08, 0.004),
      new Vector3(side * 0.282, 0.93, 0.06),
    ]),
  );

/** Стиснута долоня навколо посоха. */
export function fist(side: number, material: Material): Group {
  if (givenPose()?.isRaised === false) return hand(side, material);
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

export function hand(side: number, material: Material): Group {
  const pose = givenPose();
  if (pose?.isRaised && side < 0) return fist(side, material);
  const group = new Group();
  const palm = solid(new SphereGeometry(1, 28, 20), material);
  palm.scale.set(0.019, 0.052, 0.034);
  const fingers = solid(new SphereGeometry(1, 28, 20), material);
  fingers.scale.set(0.015, 0.05, 0.028);
  fingers.position.set(-side * 0.006, -0.055, 0.004);
  fingers.rotation.z = -side * 0.16;
  const thumb = solid(new SphereGeometry(1, 20, 14), material);
  thumb.scale.set(0.01, 0.036, 0.011);
  thumb.position.set(-side * 0.01, -0.02, 0.032);
  thumb.rotation.x = -0.35;
  group.add(palm, fingers, thumb);
  group.position.set(side * (0.288 + ((side > 0 ? pose?.left : pose?.right) ?? 0)), 0.892, 0.076);
  group.rotation.set(-0.3, 0, side * 0.1);
  return group;
}

/** Переріз холоші: центр по x і z та половини ширини й глибини для кута й висоти. */
type Leg = (angle: number, y: number) => { x: number; z: number; wide: number; deep: number };

/** Пряма холоша зі стрілкою спереду й ззаду. */
const straight =
  (hem: number): Leg =>
  (angle, y) => {
    const v = Math.min(1, Math.max(0, (0.94 - y) / (0.94 - hem)));
    const wide = 0.062 + 0.036 * (1 - v) ** 1.5;
    const crease = 0.009 * Math.abs(Math.cos(angle)) ** 14;
    // Над черевиком тканина лягає невеликим заломом.
    const pleat = 0.004 * Math.sin(v * 46) * Math.max(0, v - 0.84) * 6;
    return { x: 0.078 + 0.034 * v, z: 0.01 * v, wide: wide + pleat, deep: wide * 1.12 + crease + pleat };
  };

/** Шаровари: широкі, зібрані над халявою. */
export const baggy: Leg = (angle, y) => {
  const v = Math.max(0, (0.98 - y) / 0.71);
  const full = Math.sin(Math.min(1, 0.22 + v * 0.8) * Math.PI) ** 0.7;
  const reach = 0.062 + 0.07 * full + 0.006 * full * Math.sin(angle * 11 + Math.sin(v * 5));
  return { x: 0.09 + 0.022 * v + 0.012 * full, z: 0, wide: reach, deep: reach * 1.05 };
};

/** Штани: від пояса одна форма, від кроку вона плавно розходиться на дві холоші. */
export function trousers(
  material: Material,
  hem = 0.065,
  waist: Shell = (angle, y, grow = 0) => jacket(angle, y, grow - 0.014),
  leg: Leg = straight(hem),
) {
  const group = new Group();
  // Донизу стегна заходять усередину холош, тому краю не видно.
  group.add(
    solid(
      surface(96, 24, (u, v) => waist(u * TURN, 1.09 - v * 0.19, 0.003 - 0.014 * v ** 3)),
      material,
    ),
  );
  for (const side of [1, -1]) {
    group.add(
      solid(
        surface(96, 90, (u, v) => {
          // Обхід у різні боки, щоб обидві холоші дивилися лицем назовні.
          const angle = side * u * TURN;
          const y = 1.08 - v * (1.08 - hem);
          const { x, z, wide, deep } = leg(angle, y);
          const part = Math.min(1, Math.max(0, (0.9 - y) / 0.15));
          const split = part * part * (3 - 2 * part);
          const hip = waist(angle, y);
          const outer = Math.max(0, hip[0]);
          return [
            side * Math.max(0, outer + (x + Math.sin(angle) * wide - outer) * split),
            y,
            hip[2] + (z + Math.cos(angle) * deep - hip[2]) * split,
          ];
        }),
        material,
      ),
    );
  }
  return group;
}

/** Черевики: носок нижчий за підйом, знизу плоска підошва. */
export function shoes(material: Material) {
  const group = new Group();
  for (const side of [1, -1]) {
    const shoe = solid(
      surface(48, 48, (u, v) => {
        const angle = u * TURN;
        const along = Math.cos(v * Math.PI);
        const cap = Math.sqrt(Math.max(0, 1 - Math.abs(along) ** 3.2));
        const height = 0.03 + 0.062 / (1 + Math.exp((-along - 0.05) * 7));
        const wide = 0.041 + 0.008 * Math.sin(v * 5 + 0.6);
        const up = Math.cos(angle);
        return [Math.sin(angle) * wide * cap, up > 0 ? 0.012 + up * height * cap : 0.012 * (1 + up), 0.062 - along * 0.148];
      }),
      material,
    );
    shoe.position.x = side * 0.115;
    shoe.rotation.y = side * 0.14;
    group.add(shoe);
  }
  return group;
}

function bowTie(material: Material) {
  const group = new Group();
  for (const side of [1, -1]) {
    group.add(
      solid(
        surface(40, 32, (u, v) => {
          const angle = u * TURN;
          const tall = 0.009 + 0.024 * Math.sin(Math.min(1, Math.max(0, v * 1.15)) * (Math.PI / 2)) ** 1.4;
          const thick = 0.004 + 0.012 * Math.abs(Math.sin(v * Math.PI)) ** 0.7;
          const fold = 0.0022 * Math.sin(angle * 5) * (1 - v);
          const closed = v > 0.94 ? Math.sqrt(Math.max(0, 1 - ((v - 0.94) / 0.06) ** 2)) : 1;
          return [
            side * (0.004 + v * 0.062),
            Math.cos(angle) * (tall + fold) * closed,
            Math.sin(angle) * side * (thick + fold) * closed,
          ];
        }),
        material,
      ),
    );
  }
  const knot = solid(new SphereGeometry(1, 24, 16), material);
  knot.scale.set(0.011, 0.014, 0.012);
  group.add(knot);
  group.position.set(0, 1.462, 0.079);
  group.rotation.x = -0.12;
  return group;
}

export type SuitMaterials = {
  wool: Material;
  satin: Material;
  shirt: Material;
  waistcoat: Material;
  tie: Material;
  stud: Material;
};

/** Вечірній костюм: піджак з атласними лацканами, сорочка, жилет, метелик, штани й черевики. */
export function createSuit({ wool, satin, shirt, waistcoat, tie, stud }: SuitMaterials) {
  const suit = new Group();

  // Поли й спина це одна поверхня з розрізом спереду.
  suit.add(
    solid(
      surface(180, 110, (u, v) => {
        const y = TOP - v * (TOP - HEM);
        const open = angleAt(edge(y), y);
        const angle = open + u * (TURN - open * 2);
        const drape = 0.0022 * Math.sin(angle * 7 + y * 9) * Math.min(1, v * 2);
        return jacket(angle, y, drape);
      }),
      wool,
    ),
  );

  // Лацкани з комірцем: стрічка від ґудзика через шию до ґудзика.
  const reach = 0.42;
  const collarAt = (u: number, across: number): Vec => {
    const side = u < 0.5 ? -1 : 1;
    const t = Math.max(0, 1 - Math.abs(2 * u - 1));
    if (t < reach) {
      const s = t / reach;
      const y = BUTTON + s * (TOP - 0.03 - BUTTON);
      const x = edge(y) - 0.002;
      const isLapel = s < 0.72;
      const wide = isLapel ? 0.012 + 0.092 * (s / 0.72) ** 1.15 : 0.05 - 0.012 * ((s - 0.72) / 0.28);
      const lift = isLapel ? 0.022 * across * (s / 0.72) ** 2 : 0.008 * across;
      const at = Math.min(TOP - 0.012, y + lift);
      const roll = 0.006 + 0.009 * Math.sin(Math.min(1, across * 1.1) * Math.PI);
      return jacket(side * angleAt(x + across * wide, at), at, roll);
    }
    const s = (t - reach) / (1 - reach);
    const from = angleAt(edge(TOP - 0.03), TOP - 0.03);
    const angle = side * (from + s * (Math.PI - from));
    const y = TOP - 0.03 + 0.042 * Math.min(1, s * 2.4) ** 0.8 - across * (0.01 + 0.03 * Math.min(1, s * 2));
    return jacket(angle, y, 0.007 + across * 0.012 + 0.004 * Math.sin(across * Math.PI));
  };
  suit.add(solid(surface(420, 14, collarAt), satin));

  // Манишка зі складками, а нижче жилет.
  suit.add(
    solid(
      surface(120, 60, (u, v) => {
        const y = TOP - 0.004 - v * 0.35;
        const angle = (u - 0.5) * 1.7;
        const pleat = Math.abs(angle) > 0.09 ? 0.0012 * Math.sin(angle * 60) : 0.002;
        return jacket(angle, y, -0.011 + pleat);
      }),
      shirt,
    ),
  );
  suit.add(
    solid(
      surface(80, 40, (u, v) => {
        const angle = (u - 0.5) * 2;
        const top = 1.2 + 0.24 * Math.min(1, Math.abs(angle) * 1.15) ** 1.1;
        const bottom = 1.0 - 0.035 * Math.exp(-(((Math.abs(angle) - 0.16) / 0.12) ** 2));
        return jacket(angle, top + (bottom - top) * v, -0.0045);
      }),
      waistcoat,
    ),
  );
  for (const [y, grow, material] of [
    [1.41, -0.007, stud],
    [1.345, -0.007, stud],
    [1.28, -0.007, stud],
    [1.165, -0.002, satin],
    [1.115, -0.002, satin],
  ] as const) {
    const button = solid(new SphereGeometry(0.0062, 18, 12), material);
    button.position.set(...jacket(0, y, grow));
    button.scale.z = 0.55;
    suit.add(button);
  }
  const front = solid(new SphereGeometry(0.0105, 24, 14), satin);
  front.position.set(...jacket(0.09, BUTTON - 0.006, 0.004));
  front.scale.z = 0.4;
  suit.add(front);

  // Комірець сорочки з відігнутими кутиками.
  suit.add(
    solid(
      surface(120, 16, (u, v) => {
        const angle = 0.01 + u * (TURN - 0.02);
        const y = 1.51 - 0.012 * Math.max(0, Math.cos(angle)) - v * 0.048;
        return [Math.sin(angle) * (0.0615 + v * 0.007), y, Math.cos(angle) * (0.0615 + v * 0.009) - 0.004];
      }),
      shirt,
    ),
  );
  for (const side of [1, -1]) {
    suit.add(
      solid(
        surface(16, 12, (u, v) => {
          const angle = side * (0.08 + (side > 0 ? u : 1 - u) * 0.62 * (1 - v));
          return [Math.sin(angle) * (0.065 + v * 0.006), 1.5 - v * 0.034, Math.cos(angle) * (0.066 + v * 0.011) - 0.004];
        }),
        shirt,
      ),
    );
  }
  const bow = bowTie(tie);
  // Тінь від складок метелика на сорочці виглядає брудом.
  bow.traverse((part) => (part.castShadow = false));
  suit.add(bow);

  // Хустинка в нагрудній кишені: на боці серця.
  const pocket = [0.62, 0.7, 0.8, 0.9, 0.98].map((angle, index) => jacket(angle, 1.275 + index * 0.003, 0.003));
  suit.add(cord(pocket, 0.0042, wool));
  suit.add(
    solid(
      surface(24, 8, (u, v) => {
        const peak = 0.012 + 0.022 * Math.abs(Math.sin(u * Math.PI * 2)) * Math.abs(Math.sin(u * Math.PI)) ** 0.4;
        return jacket(0.66 + u * 0.28, 1.278 + (1 - v) * peak, 0.0035);
      }),
      shirt,
    ),
  );

  for (const side of [1, -1]) {
    const arm = jacketArm(side);
    suit.add(
      solid(
        sleeve(
          side,
          0,
          0.955,
          (angle, v) => {
            const shoulder = 0.063 * Math.min(1, 0.62 + v * 3) ** 0.7;
            const elbow = 0.0024 * Math.sin(v * 60 + Math.sin(angle) * 2) * Math.exp(-(((v - 0.55) / 0.14) ** 2));
            return shoulder - 0.02 * v + elbow;
          },
          arm,
        ),
        wool,
      ),
    );
    suit.add(
      solid(
        sleeve(side, 0.93, 1, () => 0.0375, arm),
        shirt,
      ),
    );
    suit.add(hand(side, stud));
  }
  suit.add(trousers(wool), shoes(stud));
  return suit;
}

/** Чорна вовна, атлас, білий бавовняний перкаль і лак. */
export function suitMaterials(): SuitMaterials {
  const satin = new MeshPhysicalMaterial({
    color: '#0d0c10',
    roughness: 0.26,
    sheen: 0.25,
    sheenRoughness: 0.3,
    sheenColor: '#6f6875',
    envMapIntensity: 2.4,
    side: DoubleSide,
  });
  return {
    wool: new MeshPhysicalMaterial({
      color: '#0c0b0f',
      roughness: 0.82,
      sheen: 0.14,
      sheenRoughness: 0.45,
      sheenColor: '#5c5866',
      envMapIntensity: 0.35,
      side: DoubleSide,
    }),
    satin,
    tie: satin,
    waistcoat: satin,
    shirt: new MeshPhysicalMaterial({ color: '#e9e2d6', roughness: 0.75, sheen: 0.2, envMapIntensity: 0.5, side: DoubleSide }),
    stud: new MeshPhysicalMaterial({
      color: '#0b0a0c',
      roughness: 0.22,
      clearcoat: 1,
      clearcoatRoughness: 0.15,
      envMapIntensity: 1.3,
    }),
  };
}
