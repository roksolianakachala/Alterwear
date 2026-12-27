import { Group, type Material, type Object3D } from 'three';
import type { ModelName } from '@/entities/costume/models';
import type { Ellipsoid, Vec } from '../cloth';
import { capeLine } from '../garments';
import { posing, torso } from '../mannequin';
import { withColors, type Look, type Model } from '../models';
import type { Fabric, Outfit, Tag } from '../outfit';
import { cord, ring } from '../shapes';
import { jacket, type Shell } from '../tailoring';
import { createCustom } from './custom';
import { drape, hoodSeam, raiseHood } from './drape';
import { elfLine } from './forest-elf';

type Place = 'body' | 'top' | 'bottom' | Exclude<Tag, 'fur-head' | 'mantle'>;

/** З якої моделі взяти річ і де вона на людині. Дитячі речі ті самі, лише з приставкою child-. */
const SOURCES: Record<string, [model: ModelName, place: Place]> = {
  'gown-royal': ['royal-gown', 'body'],
  'knight-tunic': ['knight', 'body'],
  'elf-dress': ['forest-elf', 'body'],
  'wizard-robe': ['wizard', 'body'],
  'flapper-dress': ['flapper', 'body'],
  tuxedo: ['tuxedo', 'body'],
  'witch-dress': ['midnight-witch', 'body'],
  spacesuit: ['space-explorer', 'body'],
  'fox-suit': ['fox-boy', 'body'],
  'fox-dress': ['fox-girl', 'body'],
  'wolf-suit': ['wolf-boy', 'body'],
  'wolf-dress': ['wolf-girl', 'body'],
  'hare-suit': ['hare-boy', 'body'],
  'hare-dress': ['hare-girl', 'body'],
  'bear-suit': ['bear-boy', 'body'],
  'bear-dress': ['bear-girl', 'body'],
  'cat-suit': ['cat-boy', 'body'],
  'cat-dress': ['cat-girl', 'body'],
  'lion-suit': ['lion-boy', 'body'],
  'lion-dress': ['lion-girl', 'body'],
  'star-dress': ['starlet', 'body'],
  'angel-robe': ['angel', 'body'],
  'santa-suit': ['santa', 'body'],
  'helper-suit': ['helper', 'body'],
  'fir-dress': ['fir-tree', 'body'],
  'mary-robe': ['mary', 'body'],
  'joseph-robe': ['joseph', 'body'],
  'magus-robe': ['magus', 'body'],
  'shepherd-suit': ['shepherd', 'body'],
  'bunny-suit': ['easter-bunny', 'body'],
  'chick-suit': ['chick', 'body'],
  'egg-suit': ['easter-egg', 'body'],
  'malvina-dress': ['malvina', 'body'],
  'buratino-suit': ['buratino', 'body'],
  'village-dress': ['red-hood', 'body'],
  'ball-gown': ['cinderella', 'body'],
  'puss-suit': ['puss-in-boots', 'body'],

  'pirate-coat': ['pirate-captain', 'top'],
  zhupan: ['cossack', 'top'],
  'bearer-shirt': ['star-bearer', 'top'],
  sharovary: ['cossack', 'bottom'],
  'bearer-sharovary': ['star-bearer', 'bottom'],
  'shepherd-vest': ['shepherd', 'vest'],
  'bunny-vest': ['easter-bunny', 'vest'],

  'velvet-cloak': ['forest-elf', 'shoulders'],
  'domino-robe': ['venetian-domino', 'shoulders'],
  'angel-wings': ['angel', 'shoulders'],
  'magus-cloak': ['magus', 'shoulders'],
  'red-cloak': ['red-hood', 'shoulders'],
  'puss-cloak': ['puss-in-boots', 'shoulders'],

  crown: ['royal-gown', 'head'],
  tricorn: ['pirate-captain', 'head'],
  'mail-hood': ['knight', 'head'],
  diadem: ['forest-elf', 'head'],
  'pointed-hat': ['wizard', 'head'],
  headband: ['flapper', 'head'],
  helmet: ['space-explorer', 'head'],
  'fox-hat': ['fox-boy', 'head'],
  'wolf-hat': ['wolf-boy', 'head'],
  'hare-hat': ['hare-boy', 'head'],
  'bear-hat': ['bear-boy', 'head'],
  'cat-hat': ['cat-boy', 'head'],
  'lion-hat': ['lion-boy', 'head'],
  halo: ['angel', 'head'],
  'santa-hat': ['santa', 'head'],
  'helper-hat': ['helper', 'head'],
  'fir-star': ['fir-tree', 'head'],
  'mary-veil': ['mary', 'head'],
  'joseph-scarf': ['joseph', 'head'],
  'magus-crown': ['magus', 'head'],
  'shepherd-hat': ['shepherd', 'head'],
  'lamb-hat': ['star-bearer', 'head'],
  'flower-wreath': ['easter-egg', 'head'],
  'malvina-wig': ['malvina', 'head'],
  'striped-cap': ['buratino', 'head'],
  'ball-set': ['cinderella', 'head'],
  'plumed-hat': ['puss-in-boots', 'head'],

  'venetian-mask': ['tuxedo', 'face'],
  'santa-beard': ['santa', 'face'],
  staff: ['wizard', 'hand'],
  'walking-staff': ['joseph', 'hand'],
  'gift-chest': ['magus', 'hand'],
  'shepherd-crook': ['shepherd', 'hand'],
  'carol-star': ['star-bearer', 'hand'],
  'gold-key': ['buratino', 'hand'],
  'egg-basket': ['easter-bunny', 'hand'],
  'pie-basket': ['red-hood', 'hand'],
  sabre: ['pirate-captain', 'belt'],
};
export const sourceOf = (slug: string) => SOURCES[slug.replace(/^child-/, '')];

/** Як сидять чужі речі на цьому костюмі. */
type Figure = {
  /** Вузькі плечі сукні замість камзола. */
  isFitted?: boolean;
  /** У скільки разів костюм ширший за звичайний одяг на грудях. */
  bulk?: number;
  /** Що під плащем. */
  under?: Ellipsoid;
  /** Наскільки широка спідниця відводить шаблю й кошик, у метрах. */
  wide?: number;
  /** Наскільки руки відведено від тіла. */
  reach?: number;
  /** Наскільки вище за звичайне кисть руки. */
  lift?: number;
  /** Ранець за спиною. */
  behind?: number;
};
const FULL: Figure = { isFitted: true, wide: 0.17, under: { center: [0, -0.25, -0.02], radius: [0.64, 1.42, 0.62] } };
const SHORT: Figure = { isFitted: true, wide: 0.1, under: { center: [0, 0.4, -0.04], radius: [0.5, 0.75, 0.44] } };
const LONG: Figure = { wide: 0.05, under: { center: [0, 0.05, -0.02], radius: [0.44, 1, 0.42] } };
const FIGURES: Partial<Record<ModelName, Figure>> = {
  'royal-gown': { ...FULL, lift: 0.06 },
  cinderella: FULL,
  'forest-elf': { ...LONG, isFitted: true },
  'midnight-witch': { ...LONG, isFitted: true },
  flapper: { isFitted: true },
  wizard: { ...LONG, bulk: 1.18 },
  angel: LONG,
  mary: LONG,
  joseph: LONG,
  magus: LONG,
  starlet: SHORT,
  malvina: SHORT,
  'red-hood': SHORT,
  'fox-girl': SHORT,
  'wolf-girl': SHORT,
  'hare-girl': SHORT,
  'bear-girl': SHORT,
  'cat-girl': SHORT,
  'lion-girl': SHORT,
  'space-explorer': { bulk: 1.2, behind: 0.2, under: { center: [0, 1.16, -0.2], radius: [0.28, 0.4, 0.24] } },
  'fir-tree': { bulk: 1.5, wide: 0.2, reach: 0.08, under: { center: [0, 0.62, 0], radius: [0.5, 0.95, 0.48] } },
  'easter-egg': { bulk: 1.62, wide: 0.1, reach: 0.12, under: { center: [0, 1.03, 0], radius: [0.35, 0.52, 0.3] } },
  chick: { bulk: 1.6, wide: 0.1, reach: 0.1, under: { center: [0, 1.08, 0], radius: [0.36, 0.48, 0.32] } },
};

/** Скільки відведено руку з кошиком у рідному костюмі. */
const BASKETS: Partial<Record<ModelName, number>> = { 'easter-bunny': 0, 'red-hood': 0.13 };

export type Worn = { slug: string; name: string };
type Donor = { outfit: Outfit<Look>; model: Model; source: ModelName };

const piecesOf = ({ outfit }: Donor, tag: Tag): Object3D[] => outfit.wearer.children.filter(({ name }) => name === tag);
const materialsOf = ({ outfit }: Donor, slot: Fabric['slot']): Material[] =>
  outfit.fabrics.find((fabric) => fabric.slot === slot)?.materials ?? [];

/**
 * Образ із речей різних костюмів. Кожну річ знімаємо з її рідної моделі, тому вона така сама,
 * як на сторінці костюма. Плащ розкладаємо наново: під ним може бути і смокінг, і криноліна.
 */
export function createMix(parts: Worn[], models: ReadonlyMap<ModelName, Model>): Outfit<string[]> {
  const places = parts.map(({ slug }) => sourceOf(slug));
  const indexOf = (place: Place) => places.findIndex((entry) => entry?.[1] === place);
  const slugAt = (place: Place) => parts[indexOf(place)]?.slug.replace(/^child-/, '');

  const bodyIndex = indexOf('body') < 0 ? indexOf('top') : indexOf('body');
  const base = places[bodyIndex]?.[0];
  const { isFitted = false, bulk = 1, under, wide = 0, reach = 0, lift = 0, behind = 0 } = (base && FIGURES[base]) || {};
  const held = places[indexOf('hand')]?.[0];
  const basketReach = held && BASKETS[held];
  const left = basketReach === undefined ? reach : Math.max(reach, wide * 1.2, 0.05);

  return posing({ isRaised: held !== undefined && basketReach === undefined, left, right: reach }, () => {
    const donors = places.map((place): Donor | undefined => {
      const model = place && models.get(place[0]);
      return model && { outfit: model.create(), model, source: place[0] };
    });
    const at = (place: Place) => donors[indexOf(place)];

    const wearer = new Group();
    const put = (items: Object3D[]) => items.length > 0 && wearer.add(...items);
    const fabrics: Fabric[] = [];
    const hasHat = indexOf('head') >= 0;
    // Лише капелюх кота зроблено на вуха, решту надягають замість пришитої голови.
    const isCatHat = slugAt('head') === 'plumed-hat' && base === 'puss-in-boots';
    const body = donors[bodyIndex];
    const plain = createCustom([{ garment: 'trousers', style: 'straight', fabric: 'cotton' }]);
    plain.paint(['чорний']);
    if (body) {
      const isTop = indexOf('body') < 0;
      const hasOwnBottom = !isTop || (base === 'pirate-captain' && indexOf('bottom') < 0);
      wearer.add(
        ...body.outfit.wearer.children.filter(
          ({ name }) => !name || (name === 'bottom' && hasOwnBottom) || (name === 'fur-head' && (!hasHat || isCatHat)),
        ),
      );
      fabrics.push(...body.outfit.fabrics.filter(({ slot }) => !slot));
      if (!hasOwnBottom && indexOf('bottom') < 0) put(plain.wearer.children.filter(({ name }) => name === 'bottom'));
    } else {
      const bare = createCustom([]);
      wearer.add(...bare.wearer.children.filter(({ name }) => name !== 'bottom' || indexOf('bottom') < 0));
    }
    const lower = at('bottom');
    if (lower && indexOf('body') < 0) put(piecesOf(lower, 'bottom'));

    const place = (slot: Place, change?: (item: Object3D) => void) => {
      const donor = at(slot);
      if (!donor || slot === 'body' || slot === 'top' || slot === 'bottom') return;
      for (const item of piecesOf(donor, slot)) {
        change?.(item);
        wearer.add(item);
      }
    };
    place('vest', (item) => item.scale.set(bulk * 1.01, 1, bulk * 1.01));
    place('face');
    place('hand', (item) => {
      if (basketReach !== undefined) item.position.set(left - basketReach, lift, 0);
    });
    place('belt', (item) => {
      item.position.x += wide;
      item.position.z += wide * 0.4;
    });
    place('head', (item) => {
      if (slugAt('head') === 'plumed-hat' && !isCatHat) item.position.y -= 0.082;
    });

    // Плащ, накидка або крила
    const shell: Shell = isFitted ? torso : (angle, y, grow = 0) => jacket(angle, y, grow + 0.009);
    const outer: Shell = (angle, y, grow) => {
      const [x, height, z] = shell(angle, y, grow);
      return [x * bulk, height, z * bulk];
    };
    const line = (angle: number): Vec => {
      const [x, y, z] = (isFitted ? elfLine : capeLine)(angle);
      const wider = 1 + (bulk - 1) * 0.6;
      return [x * wider, y + (bulk - 1) * 0.05, z * wider];
    };
    const cloak = at('shoulders');
    const isVeil = slugAt('head') === 'mary-veil';
    const veil = isVeil ? at('head') : undefined;
    const wrap = cloak ?? veil;
    if (cloak && slugAt('shoulders') === 'angel-wings') place('shoulders', (item) => (item.position.z -= behind));
    else if (wrap) {
      const hood = materialsOf(wrap, 'hood');
      const materials = materialsOf(wrap, 'shoulders');
      // Під капелюхом чи шапкою з вушками каптур скинуто на спину.
      const isCovered = wrap === cloak && (hasHat || body?.outfit.wearer.children.some(({ name }) => name === 'fur-head'));
      const cape = drape({ line, under, outer, materials, hood, isHooded: hood.length > 0 && !isCovered });
      fabrics.push(...cape.fabrics);
      wearer.add(cape.trim, ...piecesOf(wrap, 'mantle'));
      if (hood.length > 0 && isCovered) wearer.add(loweredHood(line, hood[0]!));
    }
    if (veil && cloak) {
      const hood = materialsOf(veil, 'hood');
      fabrics.push(raiseHood(hood));
      wearer.add(hoodSeam(hood[0]!));
    }

    return {
      fabrics,
      wearer,
      paint: (colors) =>
        donors.forEach((donor, index) =>
          donor?.outfit.paint(withColors(donor.model, new Map([[parts[index]!.name, colors[index] ?? '']]))),
        ),
    };
  });
}

/** Скинутий каптур: м'які складки за шиєю. */
function loweredHood(line: (angle: number) => Vec, material: Material) {
  const item = new Group();
  for (const [size, out, drop] of [
    [0.03, 0.012, 0.012],
    [0.024, 0.038, -0.018],
    [0.017, 0.05, -0.05],
  ] as const)
    item.add(
      cord(
        ring(41, (_, index): Vec => {
          const turn = (index / 40 - 0.5) * 2;
          const angle = Math.PI + turn * (1.9 - out * 9);
          const [x, y, z] = line(angle);
          const back = 1 - Math.abs(turn) ** 2;
          return [x * 0.82 + Math.sin(angle) * out * back, y + 0.02 + drop * back, z * 0.9 + Math.cos(angle) * out * back];
        }),
        size,
        material,
      ),
    );
  return item;
}
