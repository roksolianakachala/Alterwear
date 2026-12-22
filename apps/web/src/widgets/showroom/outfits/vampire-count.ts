import { DoubleSide, MeshPhysicalMaterial, MeshStandardMaterial, SphereGeometry } from 'three';
import type { Vec } from '../cloth';
import { CAPE_SPREAD as SPREAD, capeLine, createCape } from '../garments';
import { CLOAKS, type CloakColor } from '../looks';
import { createMannequin } from '../mannequin';
import { createVelvet, GOLD } from '../materials';
import type { Outfit } from '../outfit';
import { cord, solid, surface } from '../shapes';
import { createSuit, jacket, suitMaterials } from '../tailoring';

/** Високий комір: ззаду стоїть до потилиці, кутики спереду гострі й відхилені. */
function collar(u: number, v: number, grow = 0): Vec {
  const angle = Math.PI - SPREAD + u * SPREAD * 2;
  const [x, y, z] = capeLine(angle, 0.004);
  const front = Math.abs(2 * u - 1);
  const height = 0.2 + 0.05 * front ** 3;
  const lean = 0.055 * v ** 1.6 + 0.05 * front ** 2 * v;
  return [
    x * (1 - 0.16 * Math.sin(v * Math.PI)) + Math.sin(angle) * (lean + grow),
    y + height * v,
    z * (1 - 0.12 * Math.sin(v * Math.PI)) + Math.cos(angle) * (lean * 0.75 + grow),
  ];
}

export function createVampireCount(): Outfit<{ cloak: CloakColor }> {
  const velvet = createVelvet(true);
  const plain = createVelvet(false);
  const wearer = createMannequin(0);
  const crimson = new MeshPhysicalMaterial({
    color: '#6d0a1b',
    roughness: 0.42,
    sheen: 0.7,
    sheenRoughness: 0.35,
    sheenColor: '#d0485c',
    envMapIntensity: 0.9,
    side: DoubleSide,
  });
  wearer.add(createSuit({ ...suitMaterials(), waistcoat: crimson, tie: crimson }));

  const gold = new MeshStandardMaterial({ color: GOLD, metalness: 1, roughness: 0.3, envMapIntensity: 1.3 });
  wearer.add(
    solid(
      surface(120, 24, (u, v) => collar(u, 1 - v, 0.004)),
      plain.outside,
    ),
  );
  wearer.add(
    solid(
      surface(120, 24, (u, v) => collar(u, v)),
      crimson,
    ),
  );
  const steps = Array.from({ length: 40 }, (_, index) => index / 39);
  for (const edge of [
    (t: number) => collar(t, 1, 0.002),
    (t: number) => collar(0, t, 0.002),
    (t: number) => collar(1, t, 0.002),
  ]) {
    wearer.add(cord(steps.map(edge), 0.0032, gold));
  }

  // Дві застібки й ланцюжок на грудях.
  const from = Math.PI - SPREAD;
  for (const side of [1, -1]) {
    const clasp = solid(new SphereGeometry(0.016, 24, 16), gold);
    clasp.position.set(...capeLine(side * from, 0.018));
    clasp.scale.z = 0.6;
    wearer.add(clasp);
  }
  wearer.add(
    cord(
      Array.from({ length: 13 }, (_, index) => {
        const t = index / 12;
        const angle = (t - 0.5) * 2 * from;
        return jacket(angle, 1.424 - 0.05 * Math.sin(t * Math.PI), 0.016);
      }),
      0.0032,
      gold,
    ),
  );

  return {
    fabrics: [{ cloth: createCape(), materials: [velvet.outside, velvet.lining], wind: 0.8 }],
    wearer,
    paint: ({ cloak }) => {
      const look = { ...CLOAKS[cloak], lining: '#6d0a1b' };
      velvet.paint(look);
      plain.paint(look);
    },
  };
}
