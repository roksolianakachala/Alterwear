import { BoxGeometry, DoubleSide, Group, MeshPhysicalMaterial, MeshStandardMaterial, SphereGeometry } from 'three';
import { Cloth, type Ellipsoid, type Vec } from '../cloth';
import { CLOAKS, CROWNS, GOWNS, MASKS, type CloakColor, type CrownColor, type GownColor, type MaskColor } from '../looks';
import { createMannequin, sleeve, torso } from '../mannequin';
import { createBrocade, createLace, createVelvet, GOLD } from '../materials';
import { tagged, type Outfit } from '../outfit';
import { cord, ring, solid, surface } from '../shapes';
import { createMask } from './hooded-cloak';

const TURN = Math.PI * 2;
const WAIST = 1.075;

/** Кринолін під спідницею. */
const hoop: Ellipsoid = { center: [0, -0.25, -0.02], radius: [0.5, 1.34, 0.48] };
const waistline: Ellipsoid = { center: [0, 1.08, 0], radius: [0.112, 0.12, 0.088] };

/** Верхня спідниця: розходиться спереду й відкриває нижню. */
function createOverskirt() {
  const inner = 0.13;
  const length = 1.13;
  const fan = 4.2;
  const gap = 0.4;
  return new Cloth({
    columns: 78,
    rows: 26,
    body: [hoop, waistline],
    bendStiffness: 0.35,
    puff: (u, v) => 0.03 + 0.1 * Math.min(1, v * 3) * (0.5 + 0.5 * Math.sin(u * TURN * 13 + Math.sin(u * 19) * 0.9)),
    pattern: (u, v) => [Math.cos(u * fan) * (inner + v * length), Math.sin(u * fan) * (inner + v * length)],
    start: (u, v) => {
      const angle = gap + u * (TURN - gap * 2);
      const [x, , z] = torso(angle, WAIST, 0.012);
      const spread = 1 + 4.2 * Math.sin((v * Math.PI) / 2);
      return [x * spread, WAIST - v * length * 0.93, z * spread];
    },
    isPinned: (_, row) => row === 0,
  });
}

/** Плащ лежить на плечах і спадає позаду шлейфом. */
function createTrain() {
  const columns = 52;
  const spread = 2.05;
  return new Cloth({
    columns,
    rows: 26,
    body: [
      { center: [0, 1.31, -0.012], radius: [0.215, 0.14, 0.125] },
      { center: [0, 1.12, 0], radius: [0.2, 0.36, 0.13] },
      { center: [0, -0.25, -0.02], radius: [0.66, 1.42, 0.64] },
    ],
    bendStiffness: 0.3,
    puff: (u, v) => 0.12 * Math.min(1, v * 4) * (0.5 + 0.5 * Math.sin(u * TURN * 9 + Math.sin(u * 13))),
    pattern: (u, v) => [Math.cos(u * 2.7) * (0.17 + v * 1.45), Math.sin(u * 2.7) * (0.17 + v * 1.45)],
    start: (u, v) => {
      const [x, y, z] = shoulders(Math.PI - spread + u * spread * 2);
      const wide = 1 + v * 3;
      return [x * wide, y - v * 1.3, z * wide - v * 0.12];
    },
    isPinned: (_, row) => row === 0,
  });
}
function shoulders(angle: number): Vec {
  const back = (1 - Math.cos(angle)) / 2;
  const [x, , z] = torso(angle, 1.405, 0.012);
  return [x, 1.4 + back * 0.016, z];
}

/** Верх корсета: виріз серцем спереду, рівний край ззаду. */
function neckline(angle: number) {
  const front = Math.cos(angle);
  const heart = 0.034 * Math.exp(-((Math.sin(angle) / 0.2) ** 2)) * (front > 0 ? 1 : 0);
  return 1.338 - heart - 0.012 * Math.abs(Math.sin(angle));
}
/** Низ корсета сходиться спереду мисом. */
function pointOf(angle: number) {
  const front = Math.max(0, Math.cos(angle));
  return WAIST - 0.018 - 0.13 * front ** 14;
}
export function corset(angle: number, v: number, grow = 0.007, bustSize = 1): Vec {
  const top = neckline(angle);
  const y = top + (pointOf(angle) - top) * v;
  const [x, , z] = torso(angle, Math.max(y, 1.06), grow, bustSize);
  // Нижче талії мис лежить поверх спідниці.
  const below = Math.max(0, 1.06 - y);
  return [x, y, z + below * 0.5];
}

export function createCrown() {
  const crown = new Group();
  const metal = new MeshStandardMaterial({ metalness: 1, roughness: 0.22, envMapIntensity: 1.8 });
  const jewel = new MeshPhysicalMaterial({ color: '#a30f2d', roughness: 0.05, clearcoat: 1, envMapIntensity: 2.2 });
  const pearl = new MeshPhysicalMaterial({ color: '#f3e8d8', roughness: 0.25, clearcoat: 0.6 });
  const width = 0.088;
  const depth = 0.1;
  const spikes = 8;
  const at = (angle: number, y: number, flare = 1): Vec => [Math.sin(angle) * width * flare, y, Math.cos(angle) * depth * flare];
  // Зубці це одна поверхня з хвилястим верхом, трохи розхилена назовні.
  const wall = surface(192, 14, (u, v) => {
    const angle = u * TURN;
    const wave = Math.abs(Math.cos((angle * spikes) / 2)) ** 2.6;
    const top = 0.034 + wave * 0.062;
    const y = top * (1 - v);
    return at(angle, y, 1 + y * 1.5);
  });
  const band = metal.clone();
  metal.side = DoubleSide;
  crown.add(solid(wall, metal));
  for (const [y, size] of [
    [0.003, 0.0052],
    [0.03, 0.0036],
  ] as const) {
    crown.add(
      cord(
        ring(40, (angle) => at(angle, y, 1.03 + y * 1.5)),
        size,
        metal,
        true,
      ),
    );
  }
  ring(spikes, (angle, index) => {
    const tip = solid(new SphereGeometry(0.0085, 20, 14), index % 2 ? pearl : metal);
    tip.position.set(...at(angle, 0.102, 1.155));
    const stone = solid(new SphereGeometry(0.0095, 24, 16), jewel);
    stone.scale.set(0.9, 1.25, 0.5);
    stone.position.set(...at(angle, 0.052, 1.1));
    stone.rotation.y = angle;
    const small = solid(new SphereGeometry(0.0055, 16, 12), pearl);
    small.position.set(...at(angle + Math.PI / spikes, 0.0165, 1.05));
    const plate = solid(new BoxGeometry(0.017, 0.013, 0.005), jewel);
    plate.position.set(...at(angle, 0.0165, 1.05));
    plate.rotation.y = angle;
    crown.add(tip, stone, small, plate);
  });
  crown.position.set(0, 1.712, 0.004);
  crown.rotation.x = -0.1;
  const paint = (color: string) => {
    metal.color.set(color);
    band.color.set(color);
  };
  return { crown, paint };
}

export type RoyalLook = { gown: GownColor; crown: CrownColor; cloak: CloakColor; mask: MaskColor | 'немає' };

export function createRoyalGown(): Outfit<RoyalLook> {
  const skirtVelvet = createVelvet(true);
  const bodyVelvet = createVelvet(false);
  const cloakVelvet = createVelvet(true);
  const underskirt = createBrocade(12, 5.5);
  const panel = createBrocade(8, 2.6);
  const gold = new MeshStandardMaterial({ color: GOLD, metalness: 1, roughness: 0.3, envMapIntensity: 1.3 });
  const wearer = createMannequin();

  // Нижня спідниця тримає форму криноліна з м'якими складками.
  wearer.add(
    solid(
      surface(220, 50, (u, v) => {
        const angle = u * TURN;
        const y = WAIST + 0.01 - v * (WAIST - 0.02);
        const level = (y - hoop.center[1]) / hoop.radius[1];
        const reach = Math.sqrt(Math.max(0.01, 1 - level * level)) * (0.965 + 0.022 * v * Math.sin(angle * 26));
        return [Math.sin(angle) * hoop.radius[0] * reach, y, Math.cos(angle) * hoop.radius[2] * reach + hoop.center[2]];
      }),
      underskirt.material,
    ),
  );

  const bodice = surface(128, 48, (u, v) => corset(u * TURN - Math.PI, v));
  wearer.add(solid(bodice, bodyVelvet.outside));
  // Вставка спереду: парча, а поверх неї шнурівка.
  const half = (v: number) => 0.5 - v * 0.3;
  const insert = surface(32, 40, (u, v) => corset((u - 0.5) * 2 * half(v), v, 0.011));
  panel.material.map?.repeat.set(1.4, 1.6);
  panel.material.roughnessMap?.repeat.set(1.4, 1.6);
  wearer.add(solid(insert, panel.material));
  const steps = Array.from({ length: 16 }, (_, index) => index / 15);
  for (const side of [1, -1]) {
    wearer.add(
      cord(
        steps.map((v) => corset(side * half(v), v, 0.012)),
        0.0035,
        gold,
      ),
    );
  }
  const holes = 7;
  for (let index = 0; index < holes; index += 1) {
    const v = 0.1 + (index / holes) * 0.8;
    const next = v + 0.8 / holes;
    for (const side of [1, -1]) {
      const from = side * half(v) * 0.86;
      const to = -side * half(next) * 0.86;
      if (index < holes - 1) {
        const lace = [0, 0.25, 0.5, 0.75, 1].map((t) =>
          corset(from + (to - from) * t, v + (next - v) * t, 0.0155 + (side > 0 ? 0.002 : 0)),
        );
        wearer.add(cord(lace, 0.0021, gold));
      }
      const eyelet = solid(new SphereGeometry(0.0052, 14, 10), gold);
      eyelet.position.set(...corset(from, v, 0.014));
      wearer.add(eyelet);
    }
  }
  wearer.add(
    cord(
      ring(72, (angle) => corset(angle, 0, 0.009)),
      0.0042,
      gold,
      true,
    ),
  );
  wearer.add(
    cord(
      ring(96, (angle) => corset(angle, 1, 0.012)),
      0.0055,
      gold,
      true,
    ),
  );

  const collarLace = createLace(16);
  wearer.add(
    solid(
      surface(320, 8, (u, v) => {
        const angle = u * TURN;
        const [x, y, z] = corset(angle, 0, 0.012 + v * (0.018 + 0.007 * Math.sin(angle * 44)));
        return [x, y + 0.006 - v * 0.036, z];
      }),
      collarLace,
    ),
  );

  const cuffLace = createLace(9);
  for (const side of [1, -1]) {
    // Буф: тканина зібрана вгорі та внизу, посередині пишна.
    const puffed = sleeve(side, 0.02, 0.4, (angle, v) => {
      const full = Math.sin(Math.min(1, v * 1.02) * Math.PI) ** 0.6;
      return 0.05 + 0.047 * full + 0.0055 * full * Math.sin(angle * 15 + Math.sin(v * 5) * 0.6);
    });
    const fitted = sleeve(side, 0.4, 0.93, (angle, v) => 0.047 - v * 0.012 + 0.0016 * Math.sin(v * 38 + Math.sin(angle) * 2));
    wearer.add(solid(puffed, bodyVelvet.outside), solid(fitted, bodyVelvet.outside));
    for (const [at, radius, size] of [
      [0.4, 0.052, 0.0062],
      [0.92, 0.037, 0.005],
    ] as const) {
      wearer.add(
        solid(
          sleeve(side, at - 0.012, at + 0.012, (_, v) => radius + size * Math.sin(v * Math.PI)),
          gold,
        ),
      );
    }
    for (const [from, to, wide] of [
      [0.9, 1, 0.034],
      [0.86, 0.95, 0.03],
    ] as const) {
      wearer.add(
        solid(
          sleeve(side, from, to, (angle, v) => 0.036 + v * (wide + 0.011 * Math.sin(angle * 13)), undefined, 128),
          cuffLace,
        ),
      );
    }
  }

  // Плащ тримають дві застібки на плечах і ланцюжок.
  const fastening = tagged('shoulders');
  wearer.add(fastening);
  const chain: Vec[] = [];
  const spread = 2.05;
  for (const side of [1, -1]) {
    const clasp = solid(new SphereGeometry(0.017, 24, 16), gold);
    const [x, y, z] = shoulders(side * (Math.PI - spread));
    clasp.position.set(x, y, z + 0.006);
    clasp.scale.z = 0.6;
    fastening.add(clasp);
  }
  for (let index = 0; index <= 12; index += 1) {
    const t = index / 12;
    const angle = (t - 0.5) * 2 * (Math.PI - spread);
    chain.push(torso(angle, 1.402 - 0.03 * Math.sin(t * Math.PI), 0.008));
  }
  fastening.add(cord(chain, 0.0035, gold));
  const collar = Array.from({ length: 40 }, (_, index) => shoulders(Math.PI - spread + (index / 39) * spread * 2));
  fastening.add(cord(collar, 0.012, cloakVelvet.outside));

  const { crown, paint: paintCrown } = createCrown();
  const { mask, paint: paintMask } = createMask();
  wearer.add(tagged('head', crown), tagged('face', mask));

  return {
    fabrics: [
      { cloth: createOverskirt(), materials: [skirtVelvet.outside, skirtVelvet.lining], wind: 0.45 },
      { slot: 'shoulders', cloth: createTrain(), materials: [cloakVelvet.outside, cloakVelvet.lining], wind: 0.7 },
    ],
    wearer,
    paint: (look) => {
      const gown = GOWNS[look.gown];
      skirtVelvet.paint(gown);
      bodyVelvet.paint(gown);
      underskirt.paint(gown.brocade);
      panel.paint(gown.brocade);
      cloakVelvet.paint(CLOAKS[look.cloak]);
      mask.visible = look.mask !== 'немає';
      if (look.mask !== 'немає') paintMask(MASKS[look.mask]);
      paintCrown(CROWNS[look.crown].metal);
    },
  };
}
