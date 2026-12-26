import { CatmullRomCurve3, Group, MeshPhysicalMaterial, MeshStandardMaterial, Vector3 } from 'three';
import type { Audience } from '@alterwear/shared';
import type { Vec } from './cloth';
import { profile, solid, surface } from './shapes';

/** Обхвати тіла: висота, півширина, півглибина, зсув уперед. Метри. */
const trunk = profile([
  [0.86, 0.165, 0.12, 0],
  [0.95, 0.158, 0.113, 0],
  [1.02, 0.13, 0.094, 0],
  [1.09, 0.108, 0.083, 0.003],
  [1.17, 0.118, 0.09, 0.004],
  [1.26, 0.138, 0.1, 0.002],
  [1.34, 0.15, 0.094, -0.004],
  [1.395, 0.152, 0.074, -0.01],
  [1.43, 0.118, 0.06, -0.014],
  [1.455, 0.068, 0.054, -0.014],
  [1.49, 0.056, 0.055, -0.008],
  [1.56, 0.053, 0.053, 0.003],
  [1.62, 0.045, 0.047, 0.006],
]);

/** На кого зараз кроять. Дитячий тулуб рівний: без грудей і вузької талії. */
let cutFor: Audience = 'adult';

/** Створює вбрання за дорослою або дитячою фігурою. */
export function cutting<T>(audience: Audience, create: () => T): T {
  cutFor = audience;
  try {
    return create();
  } finally {
    cutFor = 'adult';
  }
}

/** Поза образу з речей різних костюмів: руки мають узяти те, чого костюм не передбачав. */
export type Arms = { isRaised: boolean; left: number; right: number };
let arms: Arms | undefined;

export function posing<T>(next: Arms, create: () => T): T {
  arms = next;
  try {
    return create();
  } finally {
    arms = undefined;
  }
}
/** Поза, яку задав конструктор. Порожньо, коли костюм стоїть у власній. */
export const givenPose = () => arms;

/** Рука, відведена вбік, щоб тримати посох. */
export const raisedArm = (side: number): CatmullRomCurve3 =>
  arms && !arms.isRaised
    ? armPath(side)
    : new CatmullRomCurve3([
        new Vector3(side * 0.13, 1.35, -0.012),
        new Vector3(side * 0.2, 1.31, -0.01),
        new Vector3(side * 0.275, 1.21, 0.0),
        new Vector3(side * 0.345, 1.13, 0.08),
        new Vector3(side * 0.405, 1.12, 0.19),
      ]);

/** Опущена рука в заданій позі: піднята або трохи відведена від широкого вбрання. */
export function posed(side: number, arm: CatmullRomCurve3): CatmullRomCurve3 {
  if (!arms) return arm;
  if (side < 0 && arms.isRaised) return raisedArm(side);
  const reach = side > 0 ? arms.left : arms.right;
  arm.points.forEach((point, index) => (point.x += (side * reach * Math.max(0, index - 1)) / 3));
  return arm;
}

/** Точка на тілі. Кут 0 дивиться на глядача. grow відсуває точку від тіла, у метрах. */
export function torso(angle: number, y: number, grow = 0, bustSize = 1): Vec {
  const [adultWidth = 0, adultDepth = 0, shift = 0] = trunk(y);
  const isChild = cutFor === 'child';
  const middle = isChild ? Math.exp(-(((y - 1.1) / 0.09) ** 2)) : 0;
  const width = adultWidth + 0.02 * middle;
  const depth = adultDepth + 0.018 * middle;
  const sin = Math.sin(angle);
  const cos = Math.cos(angle);
  const bust =
    0.036 *
    (isChild ? 0 : bustSize) *
    Math.exp(-(((Math.abs(sin) - 0.46) / 0.3) ** 2)) *
    Math.exp(-(((y - 1.275) / 0.062) ** 2)) *
    (cos > 0 ? cos : 0);
  return [sin * (width + grow), y, cos * (depth + grow) + shift + bust];
}

const HEAD_TOP = 1.79;
const CHIN = 1.545;

/** Точка на голові: ширша в скронях, вужча до підборіддя, з ледь позначеним обличчям. */
export function skull(angle: number, y: number, grow = 0): Vec {
  const t = Math.min(1, Math.max(0, (y - CHIN) / (HEAD_TOP - CHIN)));
  const reach = Math.sqrt(Math.max(0, 1 - Math.abs(2 * t - 1) ** 2.3));
  const jaw = 0.72 + 0.28 * Math.min(1, t * 1.9);
  const front = Math.max(0, Math.cos(angle));
  const nose = 0.012 * front ** 40 * Math.exp(-(((t - 0.42) / 0.09) ** 2));
  const brow = -0.004 * front ** 6 * Math.exp(-(((t - 0.52) / 0.05) ** 2));
  // Потилиця піднята, підборіддя висунуте вперед.
  const chin = (1 - t) ** 2 * 0.022;
  return [
    Math.sin(angle) * (0.076 * reach * jaw + grow),
    y,
    Math.cos(angle) * (0.096 * reach * (0.8 + 0.2 * jaw) + grow) + 0.008 + chin * reach + nose + brow,
  ];
}

/** Рука від плеча до зап'ястка. side 1 це правий бік кадру. */
export const armPath = (side: number, wrist: Vec = [0.31, 0.97, 0.11]): CatmullRomCurve3 =>
  posed(
    side,
    new CatmullRomCurve3([
      new Vector3(side * 0.13, 1.375, -0.012),
      new Vector3(side * 0.185, 1.32, -0.012),
      new Vector3(side * 0.225, 1.2, -0.012),
      new Vector3(side * 0.262, 1.1, 0.012),
      new Vector3(side * wrist[0], wrist[1], wrist[2]),
    ]),
  );

/** Трубка вздовж руки. radius залежить від кута й відстані від плеча. */
export function sleeve(
  side: number,
  from: number,
  to: number,
  radius: (angle: number, v: number) => number,
  path = armPath(side),
  detail = 64,
) {
  // Точки одного ряду мають спільну вісь, тому рахуємо її один раз.
  const frames = new Map<number, [center: Vector3, right: Vector3, front: Vector3]>();
  const frameAt = (at: number) => {
    const known = frames.get(at);
    if (known) return known;
    const along = path.getTangentAt(at);
    const right = new Vector3(0, 0, 1).cross(along).normalize();
    const frame: [Vector3, Vector3, Vector3] = [path.getPointAt(at), right, along.cross(right).normalize()];
    frames.set(at, frame);
    return frame;
  };
  return surface(detail, detail, (u, v) => {
    const at = Math.min(1, Math.max(0, from + (to - from) * v));
    const [axis, right, front] = frameAt(at);
    const center = axis.clone();
    const angle = -u * Math.PI * 2;
    const reach = radius(angle, v);
    center.addScaledVector(right, Math.cos(angle) * reach).addScaledVector(front, Math.sin(angle) * reach);
    return [center.x, center.y, center.z];
  });
}

const blouse = () => new MeshStandardMaterial({ color: '#efe6d8', roughness: 0.9 });

/** Рукави дитячої блузи під річ, яка на дорослому відкриває руки. */
export const blouseSleeve = (side: number, arm: CatmullRomCurve3) =>
  cutFor === 'child'
    ? [
        solid(
          sleeve(side, 0, 0.88, (_, v) => 0.049 - 0.0155 * v + 0.0015 * Math.sin(v * 40), arm),
          blouse(),
        ),
      ]
    : [];

/** Чорний лакований манекен: тулуб, шия й голова без обличчя. */
export function createMannequin(bustSize = 1) {
  const lacquer = new MeshPhysicalMaterial({
    color: '#0c0a0a',
    roughness: 0.42,
    clearcoat: 0.5,
    clearcoatRoughness: 0.35,
    envMapIntensity: 0.9,
  });
  const mannequin = new Group();
  mannequin.add(
    solid(
      surface(72, 90, (u, v) => torso(u * Math.PI * 2, 1.62 - v * 0.76, 0, bustSize)),
      lacquer,
    ),
  );
  // Під дитячим костюмом завжди закрита блуза, хоч який у нього виріз.
  if (cutFor === 'child') {
    mannequin.add(
      solid(
        surface(72, 60, (u, v) => torso(u * Math.PI * 2, 1.478 - v * 0.42, 0.0045)),
        blouse(),
      ),
    );
  }
  mannequin.add(
    solid(
      surface(72, 60, (u, v) => {
        const y = HEAD_TOP - (1 - Math.cos(v * Math.PI)) * 0.5 * (HEAD_TOP - CHIN);
        return skull(u * Math.PI * 2, y);
      }),
      lacquer,
    ),
  );
  return mannequin;
}
