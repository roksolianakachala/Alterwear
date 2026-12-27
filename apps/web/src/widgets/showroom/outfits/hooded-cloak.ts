import { MeshPhysicalMaterial, MeshStandardMaterial, PlaneGeometry, SphereGeometry } from 'three';
import { Cloth, type Ellipsoid, type Vec } from '../cloth';
import { CLOAKS, MASKS, type CloakColor, type MaskColor } from '../looks';
import { createMannequin, skull, torso } from '../mannequin';
import { createMaskMaterial, createVelvet, GOLD } from '../materials';
import type { Outfit } from '../outfit';
import { cord, solid, surface } from '../shapes';

const NECK_Y = 1.452;

const body: Ellipsoid[] = [
  { center: [0, 1.37, -0.01], radius: [0.225, 0.115, 0.13] },
  { center: [0, 1.12, 0], radius: [0.24, 0.36, 0.165] },
  { center: [0, 0.7, 0], radius: [0.23, 0.62, 0.21] },
  // Ширше донизу, щоб плащ розходився, а не висів стовпом.
  { center: [0, 0.1, 0], radius: [0.36, 0.7, 0.3] },
];
const head: Ellipsoid[] = [{ center: [0, 1.675, 0], radius: [0.108, 0.165, 0.128] }];

/** Точка на лінії шиї. Кут 0 дивиться на глядача. */
const neck = (angle: number, grow = 0.012): Vec => torso(angle, NECK_Y, grow);

function createCloak() {
  const columns = 78;
  const rows = 28;
  const inner = 0.17;
  const length = 1.36;
  const fan = 4.7;
  const gap = 0.24;
  return new Cloth({
    columns,
    rows,
    body,
    bendStiffness: 0.3,
    puff: (u, v) => 0.17 * Math.min(1, v * 5) * (0.5 + 0.5 * Math.sin(u * Math.PI * 2 * 15 + Math.sin(u * 17) * 1.4)),
    // Викрійка плаща це частина кільця, тому донизу тканини стає більше й вона лягає складками.
    pattern: (u, v) => {
      const radius = inner + v * length;
      return [Math.cos(u * fan) * radius, Math.sin(u * fan) * radius];
    },
    start: (u, v) => {
      const angle = gap + u * (Math.PI * 2 - gap * 2);
      const [x, y, z] = neck(angle);
      const spread = 1 + v * 3.4 + Math.sin(u * 47) * 0.12 * v;
      return [x * spread, y - v * length * 0.86, z * spread];
    },
    isPinned: (_, row) => row === 0,
  });
}

/** Край каптура навколо обличчя тримає форму, решта тканини вільно спадає назад. */
function hoodRim(u: number): Vec {
  const angle = (165 - u * 330) * (Math.PI / 180);
  const top = (1 + Math.cos(angle)) / 2;
  const wide = Math.sin(angle) * (0.092 + 0.018 * Math.min(1, top * 2.2));
  return [wide, 1.66 + Math.cos(angle) * 0.188, 0.08 + 0.05 * Math.sin(top * Math.PI * 0.62)];
}

export function createHood() {
  const columns = 36;
  const rows = 14;
  const seams: [number, number][] = [];
  for (let column = 0; column < columns / 2; column += 1) {
    seams.push([(rows - 1) * columns + column, (rows - 1) * columns + columns - 1 - column]);
  }
  return new Cloth({
    columns,
    rows,
    seams,
    body: [...head, ...body],
    bendStiffness: 0.5,
    // Ззаду викрійка вужча, інакше на потилиці збирається зайва тканина.
    // Посередині край коротший: шов починається плавно, без гострого кута на потилиці.
    pattern: (u, v) => [(u - 0.5) * (1.06 - 0.3 * v * v), v * (0.38 - 0.15 * v * (1 - Math.abs(2 * u - 1)) ** 1.5)],
    start: (u, v) => {
      const rim = hoodRim(u);
      if (v === 0) return rim;
      const side = u < 0.5 ? 1 : -1;
      const [x, y, z] = neck(0.42 + v * (Math.PI - 0.42));
      const free = Math.sin(u * Math.PI) ** 0.4;
      return [
        side * x * (1 - free) + rim[0] * (1 - v * 0.3) * free,
        y * (1 - free) + (rim[1] + 0.02) * free,
        z * (1 - free) + (rim[2] - v * 0.36) * free,
      ];
    },
    isPinned: (column, row) => row === 0 || column === 0 || column === columns - 1,
  });
}

/** Маска повторює форму голови й трохи відступає від неї, тому прилягає до обличчя з усіх боків. */
function createMaskGeometry() {
  const geometry = new PlaneGeometry(2, 2, 96, 60);
  const position = geometry.attributes.position!;
  for (let index = 0; index < position.count; index += 1) {
    const x = position.getX(index);
    const y = position.getY(index);
    const bump = (at: number, wide: number, middle: number, tall: number) =>
      Math.exp(-(((Math.abs(x) - at) / wide) ** 2)) * Math.exp(-(((y - middle) / tall) ** 2));
    const relief = bump(0, 0.16, -0.35, 0.5) * 0.009 + bump(0.42, 0.3, 0.5, 0.3) * 0.006 + bump(0.5, 0.25, -0.45, 0.3) * 0.006;
    position.setXYZ(index, ...skull(x * 1.22, 1.688 + y * 0.062, 0.006 + relief));
  }
  geometry.computeVertexNormals();
  return geometry;
}

export function createMask() {
  const { material, paint } = createMaskMaterial();
  return { mask: solid(createMaskGeometry(), material), paint };
}

/** Темний підрясник під плащем: у розріз видно тканину, а не порожнечу. */
const robe = () =>
  surface(140, 60, (u, v) => {
    const angle = u * Math.PI * 2;
    const y = 1.43 - v * 1.41;
    const flare = Math.max(0, 1.1 - y);
    const fold = 0.012 * Math.min(1, flare * 2.5) * Math.sin(angle * 12 + Math.sin(angle * 3));
    return torso(angle, y, 0.008 + flare * 0.1 + fold, 0);
  });

export function createHoodedCloak(): Outfit<{ cloak: CloakColor; mask: MaskColor }> {
  const cloakVelvet = createVelvet(true);
  const hoodVelvet = createVelvet(false);
  const wearer = createMannequin(0);
  const { mask, paint: paintMask } = createMask();
  wearer.add(mask);
  const satin = new MeshPhysicalMaterial({
    color: '#100d0e',
    roughness: 0.62,
    sheen: 0.25,
    sheenRoughness: 0.4,
    sheenColor: '#4a3b36',
    envMapIntensity: 0.5,
  });
  wearer.add(solid(robe(), satin));

  // Тасьма лежить на шві між плащем і каптуром, спереду її тримає застібка.
  const gold = new MeshStandardMaterial({ color: GOLD, metalness: 1, roughness: 0.3 });
  const seam = Array.from({ length: 48 }, (_, index) => neck(0.12 + (index / 47) * (Math.PI * 2 - 0.24), 0.016));
  wearer.add(cord(seam, 0.018, hoodVelvet.outside));
  wearer.add(
    cord(
      seam.map(([x, y, z]): Vec => [x * 1.17, y - 0.009, z * 1.22]),
      0.0045,
      gold,
    ),
  );
  const [, claspY, claspZ] = neck(0, 0.034);
  const clasp = solid(new SphereGeometry(0.02, 24, 16), gold);
  clasp.scale.z = 0.5;
  clasp.position.set(0, claspY - 0.004, claspZ);
  const gem = solid(
    new SphereGeometry(0.011, 20, 14),
    new MeshStandardMaterial({ color: '#7a0f20', roughness: 0.08, metalness: 0.2 }),
  );
  gem.position.set(0, claspY - 0.004, claspZ + 0.007);
  wearer.add(clasp, gem);

  return {
    fabrics: [
      { slot: 'shoulders', cloth: createCloak(), materials: [cloakVelvet.outside, cloakVelvet.lining], wind: 1 },
      { slot: 'hood', cloth: createHood(), materials: [hoodVelvet.outside, hoodVelvet.lining], wind: 1 },
    ],
    wearer,
    paint: ({ cloak, mask: maskColor }) => {
      cloakVelvet.paint(CLOAKS[cloak]);
      hoodVelvet.paint(CLOAKS[cloak]);
      paintMask(MASKS[maskColor]);
    },
  };
}
