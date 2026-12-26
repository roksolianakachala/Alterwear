import {
  Color,
  DoubleSide,
  Group,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  SphereGeometry,
  Vector2,
  type CatmullRomCurve3,
  type Material,
} from 'three';
import { styleOf, type Fabric as FabricName, type Garment, colorHex as sharedHex } from '@alterwear/shared';
import type { Ellipsoid, Vec } from '../cloth';
import {
  boots,
  button,
  CAPE_SPREAD,
  capeLine,
  createCape,
  createPointedHat,
  fist,
  goldMetal,
  leather,
  raisedArm,
  sabre,
  sash,
  sashEnd,
  skirt,
  staff,
} from '../garments';
import { armPath, blouseSleeve, createMannequin, sleeve, torso } from '../mannequin';
import { createBrocade, createLace, pileTexture } from '../materials';
import type { Fabric, Outfit } from '../outfit';
import { cord, ring, solid, surface } from '../shapes';
import { baggy, hand, jacket, jacketArm, shoes, trousers, type Shell } from '../tailoring';
import { createWig } from '../wig';
import { createDiadem, elfLine } from './forest-elf';
import { createHood, createMask } from './hooded-cloak';
import { createTricorn } from './pirate-captain';
import { corset, createCrown } from './royal-gown';

const TURN = Math.PI * 2;
/** Крім назв зі списку, готові костюми мають і власні відтінки. */
const colorHex = (color: string) => (color.startsWith('#') ? color : sharedHex(color));
const WAIST = 1.06;

/** Колір кожної речі, у тому самому порядку, що й самі речі. */
export type CustomLook = string[];

const METALS: Record<string, string> = { золотий: '#e0a035', срібний: '#cfd2d6' };
/** На сцені яскраве світло, тому тканина має бути темніша за кружечок у списку. */
const deep = (color: string) => new Color(colorHex(color)).multiplyScalar(color === 'білий' ? 0.8 : 0.42);
const pale = (color: string) => new Color(colorHex(color)).lerp(new Color('#ffffff'), 0.25);

type Dye = { material: Material; paint: (color: string) => void };

const FINISH: Record<
  Exclude<FabricName, 'brocade'>,
  { roughness: number; sheen: number; sheenRoughness: number; env: number; bump: number }
> = {
  cotton: { roughness: 0.9, sheen: 0.2, sheenRoughness: 0.6, env: 0.4, bump: 0.5 },
  linen: { roughness: 1, sheen: 0.1, sheenRoughness: 0.8, env: 0.3, bump: 2.2 },
  satin: { roughness: 0.3, sheen: 0.5, sheenRoughness: 0.3, env: 1.3, bump: 0 },
  velvet: { roughness: 0.95, sheen: 1, sheenRoughness: 0.32, env: 0.25, bump: 0.6 },
};

/** Тканина, яку видно з обох боків. */
function dyed(fabric: FabricName, repeat: [x: number, y: number] = [3, 2]): Dye {
  if (fabric === 'brocade') {
    const { material, paint } = createBrocade(...repeat);
    return { material, paint: (color) => paint(`#${deep(color).getHexString()}`) };
  }
  const { roughness, sheen, sheenRoughness, env, bump } = FINISH[fabric];
  const material = new MeshPhysicalMaterial({ roughness, sheen, sheenRoughness, envMapIntensity: env, side: DoubleSide });
  if (bump > 0) {
    material.bumpMap = pileTexture();
    material.bumpMap.repeat = new Vector2(repeat[0] * 5, repeat[1] * 5);
    material.bumpScale = bump;
  }
  return {
    material,
    paint: (color) => {
      material.color.copy(deep(color));
      material.sheenColor.copy(pale(color)).multiplyScalar(0.5);
    },
  };
}

const metalColor = (color: string) => METALS[color] ?? `#${new Color(colorHex(color)).multiplyScalar(0.8).getHexString()}`;

/** Гладка фарбована поверхня: шкіра, намистини, піхви. Золото й срібло блищать як метал. */
function polished(material: MeshPhysicalMaterial): Dye {
  return {
    material,
    paint: (color) => {
      material.color.set(color in METALS ? METALS[color]! : deep(color));
      material.metalness = color in METALS ? 0.9 : 0;
    },
  };
}

const HOOP: Ellipsoid[] = [
  { center: [0, -0.25, -0.02], radius: [0.5, 1.34, 0.48] },
  { center: [0, 1.08, 0], radius: [0.112, 0.12, 0.088] },
];
const HIPS: Ellipsoid = { center: [0, 0.9, 0], radius: [0.178, 0.2, 0.14] };
const SKIRTS: Record<string, { length: number; fan: number; flare: number; folds: number; depth: number; body: Ellipsoid[] }> = {
  full: { length: 1.12, fan: 4.6, flare: 3.6, folds: 14, depth: 0.1, body: HOOP },
  slim: {
    length: 1.02,
    fan: 2.3,
    flare: 1,
    folds: 9,
    depth: 0.08,
    body: [HIPS, { center: [0, 0.1, 0], radius: [0.27, 0.95, 0.24] }],
  },
  short: {
    length: 0.5,
    fan: 5.4,
    flare: 2.6,
    folds: 17,
    depth: 0.12,
    body: [HIPS, { center: [0, 0.62, 0], radius: [0.36, 0.42, 0.33] }],
  },
};

/** Виріз сукні: плечі прикрито, спереду м'який V. */
const neckline = (angle: number) => 1.405 - 0.08 * Math.max(0, Math.cos(angle)) ** 5 - 0.02 * Math.max(0, -Math.cos(angle)) ** 3;

/** Річ на манекені. Готові костюми мають кілька фасонів, яких немає у «Своєму костюмі»: smooth, tunic, robe, breeches, mittens. */
export type Wear = { garment: Garment; style?: string; fabric: FabricName };
export type CustomOptions = {
  /** Колготи: чим обтягнуто ноги манекена. */
  legs?: Material;
  /** Рукави плюшевого костюма під коротким рукавом сукні. */
  arms?: Material;
  /** Наскільки руки відведено від тіла, у метрах. */
  reach?: number;
  /** Права рука піднята й щось тримає. */
  isHolding?: boolean;
};

/** Манекен, одягнений у вибрані речі. Те, чого під іншими речами не видно, не малюємо. */
export function createCustom(
  parts: Wear[],
  { legs, arms: plush, reach = 0, isHolding: holds = false }: CustomOptions = {},
): Outfit<CustomLook> {
  const wearer = new Group();
  const fabrics: Fabric[] = [];
  const paints: ((color: string) => void)[] = parts.map(() => () => {});

  const find = (garment: Garment) => {
    const index = parts.findIndex((part) => part.garment === garment);
    return index < 0 ? undefined : { index, style: styleOf(parts[index]!) as string, fabric: parts[index]!.fabric };
  };
  const accessory = (style: string) => {
    const index = parts.findIndex((part) => part.garment === 'accessory' && styleOf(part) === style);
    return index < 0 ? undefined : { index, fabric: parts[index]!.fabric };
  };
  /** Реєструє фарбування: зміна кольору не перешиває костюм. */
  const register = (index: number, dye: Dye) => {
    const before = paints[index]!;
    paints[index] = (color) => {
      before(color);
      dye.paint(color);
    };
    return dye.material;
  };

  const dress = find('dress');
  const coat = find('jacket');
  const bodice = find('corset');
  const shirt = dress ? undefined : find('shirt');
  const lower = dress ?? find('skirt');
  const legwear = find('trousers');
  const cloak = find('cloak');
  const headwear = find('headwear');
  const footwear = find('footwear');
  const mask = find('mask');
  const wig = find('wig');
  const rod = accessory('staff');
  const mittens = accessory('mittens');
  const gloves = accessory('gloves') ?? mittens;

  // Під каптаном і сорочкою прямий крій, у сукні, корсеті й спідниці видно талію.
  const isFitted = !coat && Boolean(dress || bodice || lower);
  const bust = isFitted ? 1 : 0;
  const figure: Shell = (angle, y, grow = 0) => torso(angle, y, grow, bust);
  const shirtBody: Shell =
    isFitted || bodice
      ? (angle, y, grow = 0) => figure(angle, y, grow + 0.007)
      : (angle, y, grow = 0) => jacket(angle, y, grow - 0.004);
  /** Найвищий шар на тулубі: по ньому лягають пояс і намисто. */
  const outer: Shell = coat ? (angle, y, grow = 0) => jacket(angle, y, grow + 0.009) : shirt ? shirtBody : figure;

  wearer.add(createMannequin(bust));
  const lacquer = leather('#0c0a0a');
  const skin = gloves ? register(gloves.index, polished(leather('#000000'))) : lacquer;
  const arms = new Map<number, CatmullRomCurve3>();
  for (const side of [1, -1]) {
    const isHolding = (holds || Boolean(rod)) && side < 0;
    const arm = isHolding
      ? raisedArm(side)
      : coat || (shirt && !isFitted)
        ? jacketArm(side)
        : armPath(side, [0.287, 0.925, 0.072]);
    if (reach && !isHolding) arm.points.forEach((point, index) => (point.x += side * reach * Math.max(0, index - 1) * (1 / 3)));
    const palm = isHolding ? fist(side, skin) : hand(side, skin);
    if (!isHolding) palm.position.x += side * reach;
    arms.set(side, arm);
    wearer.add(
      solid(
        sleeve(side, 0, 1, (_, v) => (plush ? 0.05 : 0.04) - 0.016 * v + 0.003 * Math.sin(v * TURN), arm),
        plush ?? lacquer,
      ),
      palm,
      ...(coat || shirt || plush || (dress && dress.style !== 'short') ? [] : blouseSleeve(side, arm)),
    );
    if (gloves && !mittens)
      wearer.add(
        solid(
          sleeve(side, 0.56, 1, (_, v) => 0.041 - 0.012 * v + 0.003 * Math.exp(-v * 30), arm),
          skin,
        ),
      );
  }

  // Ноги
  const isWide = legwear?.style === 'wide';
  const hasBoots = footwear !== undefined && footwear.style !== 'shoes';
  const isShort = legwear?.style === 'breeches';
  if (!legwear || isWide || isShort || hasBoots) {
    for (const side of [1, -1]) {
      wearer.add(
        solid(
          surface(56, 70, (u, v) => {
            const angle = u * TURN;
            const y = 0.95 - v * 0.89;
            const thigh = 0.034 + 0.056 * (1 - v) ** 1.4;
            const calf = 0.012 * Math.exp(-(((y - 0.32) / 0.1) ** 2));
            const reach = legwear ? Math.min(0.06, thigh + calf) : thigh + calf;
            return [side * (0.078 + 0.032 * v) + Math.sin(angle) * reach, y, Math.cos(angle) * reach + 0.012 * v - calf * 0.6];
          }),
          legs ?? lacquer,
        ),
      );
    }
  }
  if (legwear) {
    const cloth = register(legwear.index, dyed(legwear.fabric, [2, 3]));
    const top: Shell = isFitted
      ? (angle, y, grow = 0) => figure(angle, y, grow + 0.004)
      : (angle, y, grow = 0) => jacket(angle, y, grow - 0.014);
    wearer.add(isWide ? trousers(cloth, 0.27, top, baggy) : trousers(cloth, isShort ? 0.46 : hasBoots ? 0.4 : 0.065, top));
    if (!coat && !lower)
      wearer.add(
        solid(
          surface(90, 8, (u, v) => (shirt ? shirtBody : top)(u * TURN, 1.09 - v * 0.04, 0.006)),
          cloth,
        ),
      );
  }
  if (footwear) {
    const hide = register(footwear.index, polished(leather('#000000')));
    if (!hasBoots) wearer.add(shoes(hide));
    else if (footwear.style === 'curled') wearer.add(boots(hide, { top: 0.31, curl: 0.11 }));
    else wearer.add(boots(hide, { top: 0.45, hasCuff: true }));
  } else wearer.add(shoes(lacquer));

  // Спідниця окремо або низ сукні
  if (lower) {
    const { length, ...cut } = SKIRTS[lower.style] ?? SKIRTS.full!;
    const cloth = register(lower.index, dyed(lower.fabric, [7, 4]));
    const waist: Shell = (angle, y, grow = 0) => (shirt ? shirtBody : figure)(angle, y, grow + 0.004);
    fabrics.push({
      cloth: skirt({ waist, y: WAIST, length, ...cut }),
      materials: [cloth],
      wind: lower.style === 'full' ? 0.45 : 0.6,
    });
    // Пишну тримає нижня спідниця: вона ж ховає ноги, коли костюм різко повертають.
    if (lower.style === 'full') {
      const [{ center, radius }] = HOOP as [Ellipsoid];
      wearer.add(
        solid(
          surface(160, 40, (u, v) => {
            const angle = u * TURN;
            const y = WAIST - v * (WAIST - 0.03);
            const reach =
              Math.sqrt(Math.max(0.01, 1 - ((y - center[1]) / radius[1]) ** 2)) * (0.955 + 0.02 * v * Math.sin(angle * 22));
            return [Math.sin(angle) * radius[0] * reach, y, Math.cos(angle) * radius[2] * reach + center[2]];
          }),
          cloth,
        ),
      );
    }
    if (!dress)
      wearer.add(
        solid(
          surface(90, 10, (u, v) => waist(u * TURN, WAIST + 0.032 - v * 0.04, 0.008 + 0.004 * Math.sin(v * Math.PI))),
          cloth,
        ),
      );
  }
  if (dress) {
    const cloth = register(dress.index, dyed(dress.fabric, [3, 1.4]));
    const body = (angle: number, v: number, grow = 0.006) => {
      const top = neckline(angle);
      return figure(angle, top + (WAIST - 0.012 - top) * v, grow + 0.006 * v ** 6);
    };
    wearer.add(
      solid(
        surface(140, 60, (u, v) => body(u * TURN, v)),
        cloth,
      ),
      cord(
        ring(100, (angle) => body(angle, 0, 0.0075)),
        0.0045,
        cloth,
        true,
      ),
    );
    if (!coat)
      for (const side of [1, -1]) {
        const arm = arms.get(side)!;
        if (dress.style !== 'slim')
          wearer.add(
            solid(
              sleeve(
                side,
                0.02,
                dress.style === 'short' ? 0.3 : 0.4,
                (angle, v) => {
                  const full = Math.sin(Math.min(1, v * 1.02) * Math.PI) ** 0.6;
                  return 0.046 + 0.045 * full + 0.0055 * full * Math.sin(angle * 15 + Math.sin(v * 5) * 0.6);
                },
                arm,
              ),
              cloth,
            ),
          );
        if (dress.style !== 'short')
          wearer.add(
            solid(
              sleeve(
                side,
                dress.style === 'slim' ? 0 : 0.38,
                0.95,
                (angle, v) => 0.05 - 0.015 * v + 0.0015 * Math.sin(v * 40 + Math.sin(angle) * 2),
                arm,
              ),
              cloth,
            ),
          );
      }
  }

  if (shirt) {
    const cloth = register(shirt.index, dyed(shirt.fabric, [3, 1.4]));
    const hem = lower || legwear ? WAIST : 0.86;
    wearer.add(
      solid(
        surface(140, 60, (u, v) => {
          const angle = u * TURN;
          const y = 1.462 - v * (1.462 - hem);
          return shirtBody(angle, y, 0.0025 * Math.sin(angle * 9 + y * 6) * Math.min(1, v * 2));
        }),
        cloth,
      ),
      solid(
        surface(100, 12, (u, v) => {
          const angle = u * TURN;
          return [Math.sin(angle) * (0.0625 + v * 0.01), 1.508 - v * 0.052, Math.cos(angle) * (0.063 + v * 0.012) - 0.004];
        }),
        cloth,
      ),
    );
    if (!coat)
      for (const side of [1, -1])
        wearer.add(
          solid(
            sleeve(
              side,
              0,
              0.96,
              (angle, v) => {
                // Рукав широкий і зібраний у манжет.
                const cuff = Math.min(1, (1 - v) * 9) ** 0.5;
                const full = 0.052 + 0.02 * Math.sin(Math.min(1, v * 1.05) * Math.PI);
                return 0.034 + (full - 0.034 + 0.003 * Math.sin(angle * 11 + v * 6)) * cuff;
              },
              arms.get(side)!,
            ),
            cloth,
          ),
        );
    if (shirt.style === 'lace') {
      const lace = createLace(5);
      for (const [y, wide, drop] of [
        [1.36, 0.06, 0.085],
        [1.405, 0.053, 0.08],
        [1.45, 0.045, 0.075],
      ] as const)
        wearer.add(
          solid(
            surface(90, 10, (u, v) => {
              const across = (u - 0.5) * 2;
              const [, , z] = shirtBody(across * 0.3, Math.min(y, 1.42), 0);
              const wave = Math.sin(across * 14) * 0.011 * (0.3 + v);
              return [across * wide * (0.55 + v * 0.55), y - v * drop, z + 0.016 + v * 0.014 + wave];
            }),
            lace,
          ),
        );
    } else if (shirt.style !== 'smooth')
      for (let index = 0; index < 5; index += 1) wearer.add(button(shirtBody(0, 1.4 - index * 0.06, 0.003), 0.0055, goldMetal()));
  }

  if (bodice) {
    const cloth = register(bodice.index, dyed(bodice.fabric, [3, 1.4]));
    const gold = goldMetal();
    const at = (angle: number, v: number, grow = 0) => corset(angle, v, 0.014 + grow, bust);
    wearer.add(
      solid(
        surface(128, 48, (u, v) => at(u * TURN - Math.PI, v)),
        cloth,
      ),
    );
    for (const v of [0, 1])
      wearer.add(
        cord(
          ring(90, (angle) => at(angle, v, 0.002)),
          0.0042,
          cloth,
          true,
        ),
      );
    const holes = 7;
    for (let index = 0; index < holes; index += 1) {
      const v = 0.08 + (index / holes) * 0.8;
      const next = v + 0.8 / holes;
      for (const side of [1, -1]) {
        const from = side * (0.26 - v * 0.14);
        const to = -side * (0.26 - next * 0.14);
        const eyelet = solid(new SphereGeometry(0.0048, 14, 10), gold);
        eyelet.position.set(...at(from, v, 0.004));
        wearer.add(eyelet);
        if (index === holes - 1) continue;
        wearer.add(
          cord(
            [0, 0.25, 0.5, 0.75, 1].map((t) => at(from + (to - from) * t, v + (next - v) * t, 0.005 + (side > 0 ? 0.002 : 0))),
            0.0021,
            gold,
          ),
        );
      }
    }
  }

  if (coat) {
    const cloth = register(coat.index, dyed(coat.fabric, [4, 1.6]));
    const gold = goldMetal();
    const isRobe = coat.style === 'robe';
    const isPlain = isRobe || coat.style === 'tunic';
    const isClosed = isPlain || coat.style === 'closed';
    const hem = coat.style === 'short' ? 1.0 : coat.style === 'tunic' ? 0.86 : WAIST - 0.02;
    const open = (y: number) => (isPlain ? 0 : isClosed ? 0.012 : 0.3 + 0.16 * Math.max(0, (y - WAIST) / (1.468 - WAIST)) ** 1.4);
    const heights = Array.from({ length: 24 }, (_, index) => hem + (index / 23) * (1.468 - hem));
    wearer.add(
      solid(
        surface(160, 80, (u, v) => {
          const y = 1.468 - v * (1.468 - hem);
          const gap = open(y);
          return jacket(gap + u * (TURN - gap * 2), y, 0.008);
        }),
        cloth,
      ),
    );
    for (const side of isPlain ? [] : isClosed ? [1] : [1, -1]) {
      wearer.add(
        cord(
          heights.map((y) => jacket(side * open(y), y, 0.0095)),
          0.005,
          gold,
        ),
      );
      for (let index = 0; index < 6; index += 1) {
        const y = 1.12 + index * 0.054;
        wearer.add(button(jacket(isClosed ? 0 : side * (open(y) + 0.08), y, 0.013), 0.0095, gold));
      }
    }
    // Комір-стійка: у застебнутого високий, у відкритого лежить на плечах.
    const from = isClosed ? 0.05 : 0.5;
    wearer.add(
      solid(
        surface(100, 14, (u, v) => {
          const angle = from + u * (TURN - from * 2);
          const up = 1 - v;
          return [Math.sin(angle) * (0.073 + 0.005 * up), 1.462 + up * 0.05, Math.cos(angle) * (0.071 + 0.005 * up) - 0.006];
        }),
        cloth,
      ),
    );
    for (const side of [1, -1]) {
      const arm = arms.get(side)!;
      wearer.add(
        solid(
          sleeve(
            side,
            0,
            0.95,
            (angle, v) =>
              0.068 * Math.min(1, 0.62 + v * 3) ** 0.7 -
              0.021 * v +
              0.0024 * Math.sin(v * 48 + Math.sin(angle) * 2) * Math.exp(-(((v - 0.6) / 0.18) ** 2)),
            arm,
          ),
          cloth,
        ),
        solid(
          sleeve(side, 0.76, 0.95, (_, v) => 0.057 + 0.004 * Math.sin(v * Math.PI), arm),
          cloth,
        ),
      );
    }
    // Поли з живої тканини. Поверх спідниці їм немає де лягти.
    if (coat.style !== 'short' && coat.style !== 'tunic' && !lower)
      fabrics.push({
        cloth: skirt({
          waist: (angle, y, grow = 0) => jacket(angle, y, grow + 0.004),
          y: WAIST,
          length: isRobe ? 1.02 : 0.48,
          fan: isRobe ? 3 : 3.8,
          gap: isRobe ? 0 : isClosed ? 0.16 : 0.34,
          folds: 10,
          body: [
            { center: [0, 0.95, 0], radius: [0.205, 0.2, 0.17] },
            { center: [0, 0.55, 0], radius: [0.29, 0.62, 0.23] },
          ],
        }),
        materials: [cloth],
        wind: 0.6,
      });
  }

  const belt = accessory('belt');
  if (belt) {
    const cloth = register(belt.index, dyed(belt.fabric, [5, 1]));
    wearer.add(sash(outer, 1.1, 1.02, cloth, 0.016));
    const knot = outer(0.5, WAIST, 0.034);
    wearer.add(button(knot, 0.022, cloth, 0.7));
    if (lower?.style !== 'full' && lower?.style !== 'short')
      wearer.add(sashEnd(knot, 0.38, 0.02, cloth), sashEnd(knot, 0.31, -0.03, cloth));
  }

  const necklace = accessory('necklace');
  if (necklace) {
    const pearl = register(
      necklace.index,
      polished(new MeshPhysicalMaterial({ roughness: 0.22, clearcoat: 0.8, envMapIntensity: 1.2 })),
    );
    for (const [drop, wide, count] of [
      [0.2, 0.082, 60],
      [0.13, 0.074, 48],
    ] as const)
      ring(count, (angle) => {
        const down = (1 + Math.cos(angle)) / 2;
        const y = 1.452 - drop * down ** 0.75;
        const x = Math.sin(angle) * (0.064 + (wide - 0.064) * down);
        const turn = Math.asin(Math.max(-1, Math.min(1, x / outer(Math.PI / 2, y, 0.01)[0])));
        const bead = solid(new SphereGeometry(0.0062, 14, 10), pearl);
        bead.position.set(...outer(Math.cos(angle) < -0.2 ? Math.PI - turn : turn, y, 0.012));
        wearer.add(bead);
      });
  }

  const sword = accessory('sabre');
  if (sword) wearer.add(sabre(register(sword.index, polished(leather('#000000')))));
  if (rod) {
    const glow = { color: '#ffffff', emissive: '#ffffff' };
    const item = staff(-1, glow);
    wearer.add(item);
    item.traverse((piece) => {
      const material = 'material' in piece ? piece.material : undefined;
      if (material instanceof MeshStandardMaterial && material.emissiveIntensity !== 1)
        register(rod.index, {
          material,
          paint: (color) => {
            material.color.set(colorHex(color));
            material.emissive.set(colorHex(color));
          },
        });
    });
  }

  const isHooded = cloak?.style === 'hooded';
  if (cloak) {
    const cloth = register(cloak.index, dyed(cloak.fabric, [6, 4]));
    const isBroad = Boolean(coat || (shirt && !isFitted));
    const line = isBroad ? capeLine : elfLine;
    const under: Ellipsoid | undefined =
      lower?.style === 'full'
        ? { center: [0, -0.25, -0.02], radius: [0.64, 1.42, 0.62] }
        : lower?.style === 'short'
          ? { center: [0, 0.4, -0.04], radius: [0.5, 0.75, 0.44] }
          : coat?.style === 'robe'
            ? { center: [0, 0.05, -0.02], radius: [0.44, 1.0, 0.42] }
            : undefined;
    fabrics.push({ cloth: createCape(line, under, under ? 2.2 : 3.5), materials: [cloth], wind: 0.7 });
    const edge = (index: number) => Math.PI - CAPE_SPREAD + (index / 39) * CAPE_SPREAD * 2;
    wearer.add(
      cord(
        Array.from({ length: 40 }, (_, index) => line(edge(index))),
        0.011,
        cloth,
      ),
    );
    const gold = goldMetal();
    const from = Math.PI - CAPE_SPREAD;
    for (const side of [1, -1]) {
      const [x, y, z] = line(side * from);
      wearer.add(button([x, y, z + 0.008], 0.016, gold, 0.6));
    }
    wearer.add(
      cord(
        Array.from({ length: 13 }, (_, index): Vec => {
          const t = index / 12;
          const [x, y, z] = line((t - 0.5) * 2 * from);
          return outer(Math.atan2(x, z), y - 0.035 * Math.sin(t * Math.PI), 0.016);
        }),
        0.0032,
        gold,
      ),
    );
    if (isHooded) {
      fabrics.push({ cloth: createHood(), materials: [cloth], wind: 0.8 });
      const seam = Array.from({ length: 48 }, (_, index) => torso(0.42 + (index / 47) * (TURN - 0.84), 1.45, 0.02));
      wearer.add(cord(seam, 0.018, cloth));
    }
  }

  if (wig) {
    const { wig: hair, paint } = createWig(wig.style, {
      outer,
      hasHat: headwear?.style === 'tricorn' || headwear?.style === 'pointed',
      hasHood: isHooded,
      hasCloak: Boolean(cloak),
    });
    wearer.add(hair);
    // Світле волосся лишаємо світлим: темна тканина йому не заважає.
    paints[wig.index] = (color) => paint(new Color(colorHex(color)).multiplyScalar(0.62), pale(color));
  }
  if (headwear) {
    const { index, style } = headwear;
    if (style === 'crown' || style === 'diadem') {
      const { item, paint } =
        style === 'crown'
          ? (({ crown, paint: dye }) => ({ item: crown, paint: dye }))(createCrown())
          : (({ diadem, paint: dye }) => ({ item: diadem, paint: dye }))(createDiadem());
      paints[index] = (color) => paint(metalColor(color));
      wearer.add(item);
      if (isHooded && style === 'crown') overHood(item);
      else if (wig) overHair(item);
    } else {
      const { hat, paint } = style === 'pointed' ? createPointedHat() : createTricorn();
      paints[index] = (color) => paint({ felt: `#${deep(color).getHexString()}`, sheen: `#${pale(color).getHexString()}` });
      wearer.add(hat);
      if (isHooded) overHood(hat);
      else if (wig) overHair(hat);
    }
  }
  if (mask) {
    const { mask: face, paint } = createMask();
    wearer.add(face);
    paints[mask.index] = (color) =>
      paint({
        base: metalColor(color),
        line: color === 'золотий' ? '#7a4408' : '#d99a2b',
        metalness: color in METALS ? 1 : 0.1,
        roughness: 0.32,
        swatch: '',
      });
  }

  return {
    fabrics,
    wearer,
    paint: (colors) => colors.forEach((color, index) => paints[index]?.(color)),
  };
}

/** З перукою голова трохи більша, тож і убір сидить вільніше. */
function overHair(item: Group) {
  const { y } = item.position;
  item.scale.set(1.13, 1.06, 1.13);
  // Діадема намальована одразу на висоті голови, тому її місце зсуваємо назад.
  item.position.y = y === 0 ? -0.06 * 1.7 + 0.004 : y + 0.008;
}

/** Убір надягають поверх каптура, як у венеційському доміно. */
function overHood(item: Group) {
  item.scale.set(1.3, 1.15, 1.3);
  item.position.y += 0.058;
  item.position.z -= 0.016;
}
