import { colorHex } from '@alterwear/shared';
import { fileUrl, type ModelName } from '@/entities/costume/models';
import { CLOAKS, CLOTHS, CROWNS, FELTS, GOWNS, MASKS, WINTER_METALS } from './looks';
import type { Outfit } from './outfit';

export type Look = Record<string, string>;
/** item: назва речі на складі, з якою пов'язана ця частина моделі. */
type Part = { label: string; item: string; options: Record<string, { swatch: string }> };
export type Model = { create: () => Outfit<Look>; parts: Record<string, Part>; look: Look };

/** Ті самі речі дитячого складу. */
const CHILD_ITEMS: Record<string, string> = {
  'Королівська сукня': 'Дитяча королівська сукня',
  Корона: 'Дитяча корона',
  'Оксамитовий плащ': 'Дитячий оксамитовий плащ',
  'Венеційська маска': 'Дитяча карнавальна маска',
  'Піратський камзол': 'Дитячий піратський камзол',
  'Трикутний капелюх': 'Дитячий трикутний капелюх',
  'Бутафорська шабля': 'М’яка шабля',
  'Кольчужний капюшон': 'М’який капюшон лицаря',
  'Лісова діадема': 'Дитяча лісова діадема',
  'Гостроверхий капелюх': 'Дитячий гостроверхий капелюх',
  Посох: 'Легкий посох',
  'Сукня з бахромою': 'Дитяча сукня з бахромою',
  'Пов’язка з пір’ям': 'Дитяча пов’язка з пір’ям',
  'Сукня-зірка з обручем': 'Дитяча сукня-зірка',
  'Біла борода': 'Дитяча біла борода',
  'Костюм ельфа Санти': 'Дитячий костюм ельфа Санти',
  'Ковпак ельфа з дзвіночком': 'Дитячий ковпак ельфа',
  'Зірка на верхівку': 'Дитяча зірка на верхівку',
  'Мантія з горностаєм': 'Дитяча мантія царя',
  'Святкові шаровари': 'Дитячі святкові шаровари',
  'Жилетка з метеликом': 'Дитяча жилетка з метеликом',
  'Костюм писанки': 'Дитячий костюм писанки',
  'Лялькова сукня з панталонами': 'Дитяча лялькова сукня',
  'Золотий ключик': 'Легкий золотий ключик',
  'Кошик із пиріжками': 'Дитячий кошик із пиріжками',
  'Бальна сукня Попелюшки': 'Дитяча бальна сукня',
  'Мушкетерський плащ': 'Дитячий мушкетерський плащ',
  'Капелюх із пером': 'Дитячий капелюх із пером',
};

/** Річ за бажанням можна зняти. */
export const NONE = 'немає';
const optional = (options: Part['options']): Part['options'] => ({
  ...options,
  [NONE]: { swatch: 'linear-gradient(135deg, transparent 47%, var(--color-ink) 47% 53%, transparent 53%)' },
});
const pick = <T extends object, K extends keyof T>(options: T, ...names: K[]) =>
  Object.fromEntries(names.map((name) => [name, options[name]])) as Pick<T, K>;

/** Кружечки за назвами кольорів. */
const named = (...names: string[]) => Object.fromEntries(names.map((name) => [name, { swatch: colorHex(name) }]));

/** Назви кольорів у списках і в моделі однакові, тому тип вигляду тут можна послабити. */
const model = <T extends object>(create: () => Outfit<T>, look: T & Look, parts: { [K in keyof T]: Part }): Model => ({
  create: create as unknown as () => Outfit<Look>,
  look,
  parts: parts as Record<string, Part>,
});

const cloak = { label: 'Плащ', item: 'Оксамитовий плащ', options: CLOAKS };
const mask = { label: 'Маска', item: 'Венеційська маска', options: MASKS };
const sabre = { label: 'Шабля', item: 'Бутафорська шабля', options: optional({ срібний: CROWNS.срібний }) };
const staff = { label: 'Посох', item: 'Посох', options: optional({ коричневий: FELTS.коричневий }) };
const pointedHat = { label: 'Капелюх', item: 'Гостроверхий капелюх', options: pick(FELTS, 'синій', 'чорний') };
const tricorn = { label: 'Капелюх', item: 'Трикутний капелюх', options: pick(FELTS, 'чорний', 'коричневий') };

/** Кожна модель завантажується окремо, коли її відкрили. */
const modelLoaders: Record<ModelName, () => Promise<Model>> = {
  'royal-gown': async () =>
    model(
      (await import('./outfits/royal-gown')).createRoyalGown,
      { gown: 'бордовий', crown: 'золотий', cloak: 'чорний', mask: NONE },
      {
        gown: { label: 'Сукня', item: 'Королівська сукня', options: GOWNS },
        crown: { label: 'Корона', item: 'Корона', options: CROWNS },
        cloak,
        mask: { ...mask, options: optional(MASKS) },
      },
    ),
  'pirate-captain': async () =>
    model(
      (await import('./outfits/pirate-captain')).createPirateCaptain,
      { coat: 'синій', hat: 'чорний', sabre: 'срібний' },
      { coat: { label: 'Камзол', item: 'Піратський камзол', options: pick(CLOTHS, 'синій', 'червоний') }, hat: tricorn, sabre },
    ),
  'venetian-domino': async () =>
    model(
      (await import('./outfits/venetian-domino')).createVenetianDomino,
      { mask: 'золотий', hat: NONE },
      { mask, hat: { ...tricorn, options: optional(tricorn.options) } },
    ),
  knight: async () =>
    model(
      (await import('./outfits/knight')).createKnight,
      { hood: 'срібний', cloak: NONE, sabre: NONE },
      {
        hood: { label: 'Капюшон', item: 'Кольчужний капюшон', options: { срібний: CROWNS.срібний, сірий: CLOTHS.сірий } },
        cloak: { ...cloak, options: optional(CLOAKS) },
        sabre,
      },
    ),
  'forest-elf': async () =>
    model(
      (await import('./outfits/forest-elf')).createForestElf,
      { diadem: 'золотий', cloak: NONE },
      {
        diadem: { label: 'Діадема', item: 'Лісова діадема', options: CROWNS },
        cloak: { ...cloak, options: optional(CLOAKS) },
      },
    ),
  wizard: async () =>
    model((await import('./outfits/wizard')).createWizard, { hat: 'синій', staff: 'коричневий' }, { hat: pointedHat, staff }),
  flapper: async () =>
    model(
      (await import('./outfits/flapper')).createFlapper,
      { dress: 'золотий', band: 'золотий' },
      {
        dress: { label: 'Сукня', item: 'Сукня з бахромою', options: CROWNS },
        band: { label: 'Пов’язка', item: 'Пов’язка з пір’ям', options: pick(MASKS, 'золотий', 'чорний') },
      },
    ),
  tuxedo: async () =>
    model((await import('./outfits/tuxedo')).createTuxedo, { mask: NONE }, { mask: { ...mask, options: optional(MASKS) } }),
  'vampire-count': async () =>
    model((await import('./outfits/vampire-count')).createVampireCount, { cloak: 'чорний' }, { cloak }),
  'midnight-witch': async () =>
    model(
      (await import('./outfits/midnight-witch')).createMidnightWitch,
      { hat: 'чорний', staff: 'коричневий' },
      { hat: pointedHat, staff },
    ),
  'space-explorer': async () => model((await import('./outfits/space-explorer')).createSpaceExplorer, {}, {}),
  cossack: async () => model((await import('./outfits/cossack')).createCossack, { sabre: 'срібний' }, { sabre }),
  'fox-boy': async () => model((await import('./outfits/animals')).createAnimal('fox', false), {}, {}),
  'fox-girl': async () => model((await import('./outfits/animals')).createAnimal('fox', true), {}, {}),
  'wolf-boy': async () => model((await import('./outfits/animals')).createAnimal('wolf', false), {}, {}),
  'wolf-girl': async () => model((await import('./outfits/animals')).createAnimal('wolf', true), {}, {}),
  'hare-boy': async () => model((await import('./outfits/animals')).createAnimal('hare', false), {}, {}),
  'hare-girl': async () => model((await import('./outfits/animals')).createAnimal('hare', true), {}, {}),
  'bear-boy': async () => model((await import('./outfits/animals')).createAnimal('bear', false), {}, {}),
  'bear-girl': async () => model((await import('./outfits/animals')).createAnimal('bear', true), {}, {}),
  'cat-boy': async () => model((await import('./outfits/animals')).createAnimal('cat', false), {}, {}),
  'cat-girl': async () => model((await import('./outfits/animals')).createAnimal('cat', true), {}, {}),
  'lion-boy': async () => model((await import('./outfits/animals')).createAnimal('lion', false), {}, {}),
  'lion-girl': async () => model((await import('./outfits/animals')).createAnimal('lion', true), {}, {}),

  starlet: async () =>
    model(
      (await import('./outfits/winter')).createStarlet,
      { dress: 'золотий' },
      { dress: { label: 'Сукня', item: 'Сукня-зірка з обручем', options: WINTER_METALS } },
    ),
  angel: async () => model((await import('./outfits/winter')).createAngel, {}, {}),
  santa: async () =>
    model(
      (await import('./outfits/winter')).createSanta,
      { beard: 'білий' },
      { beard: { label: 'Борода', item: 'Біла борода', options: optional(named('білий')) } },
    ),
  helper: async () =>
    model(
      (await import('./outfits/winter')).createHelper,
      { suit: 'зелений', hat: 'червоний' },
      {
        suit: { label: 'Жакет', item: 'Костюм ельфа Санти', options: named('зелений', 'червоний') },
        hat: { label: 'Ковпак', item: 'Ковпак ельфа з дзвіночком', options: named('зелений', 'червоний') },
      },
    ),
  'fir-tree': async () =>
    model(
      (await import('./outfits/winter')).createFirTree,
      { star: 'золотий' },
      { star: { label: 'Зірка', item: 'Зірка на верхівку', options: WINTER_METALS } },
    ),
  mary: async () => model((await import('./outfits/nativity')).createMary, {}, {}),
  joseph: async () => model((await import('./outfits/nativity')).createJoseph, {}, {}),
  magus: async () =>
    model(
      (await import('./outfits/nativity')).createMagus,
      { cloak: 'бордовий' },
      { cloak: { label: 'Мантія', item: 'Мантія з горностаєм', options: named('бордовий', 'синій') } },
    ),
  shepherd: async () => model((await import('./outfits/nativity')).createShepherd, {}, {}),
  'star-bearer': async () =>
    model(
      (await import('./outfits/nativity')).createStarBearer,
      { sharovary: 'синій' },
      { sharovary: { label: 'Шаровари', item: 'Святкові шаровари', options: named('синій', 'червоний') } },
    ),
  'easter-bunny': async () =>
    model(
      (await import('./outfits/easter')).createEasterBunny,
      { vest: 'блакитний' },
      { vest: { label: 'Жилетка', item: 'Жилетка з метеликом', options: named('блакитний', 'рожевий') } },
    ),
  chick: async () => model((await import('./outfits/easter')).createChick, {}, {}),
  'easter-egg': async () =>
    model(
      (await import('./outfits/easter')).createEasterEgg,
      { egg: 'червоний' },
      { egg: { label: 'Писанка', item: 'Костюм писанки', options: named('червоний', 'синій') } },
    ),
  malvina: async () =>
    model(
      (await import('./outfits/tales')).createMalvina,
      { dress: 'рожевий' },
      { dress: { label: 'Сукня', item: 'Лялькова сукня з панталонами', options: named('рожевий', 'білий') } },
    ),
  buratino: async () =>
    model(
      (await import('./outfits/tales')).createBuratino,
      { key: 'золотий' },
      { key: { label: 'Ключик', item: 'Золотий ключик', options: optional(named('золотий')) } },
    ),
  'red-hood': async () =>
    model(
      (await import('./outfits/tales')).createRedHood,
      { basket: 'коричневий' },
      { basket: { label: 'Кошик', item: 'Кошик із пиріжками', options: optional(named('коричневий')) } },
    ),
  cinderella: async () =>
    model(
      (await import('./outfits/tales')).createCinderella,
      { gown: 'блакитний' },
      { gown: { label: 'Сукня', item: 'Бальна сукня Попелюшки', options: named('блакитний', 'рожевий') } },
    ),
  'puss-in-boots': async () =>
    model(
      (await import('./outfits/tales')).createPussInBoots,
      { cloak: 'червоний', hat: 'коричневий', sabre: 'срібний' },
      {
        cloak: { label: 'Плащ', item: 'Мушкетерський плащ', options: named('червоний', 'чорний') },
        hat: { label: 'Капелюх', item: 'Капелюх із пером', options: named('коричневий', 'чорний') },
        sabre,
      },
    ),
};

/** Готова модель із сайту або файл, який завантажив адміністратор. */
export async function loadModel(source: string): Promise<Model> {
  if (source in modelLoaders) return modelLoaders[source as ModelName]();
  const { loadUploadedModel } = await import('./uploaded-model');
  return { create: await loadUploadedModel(fileUrl(source)), look: {}, parts: {} };
}

/** Назва речі на складі, яку показує частина моделі: доросла або дитяча. */
export const itemNames = ({ item }: Part) => [item, CHILD_ITEMS[item] ?? item];

/**
 * Вигляд для вибраних кольорів. Речі, якої немає в списку, немає й на моделі,
 * а порожній колір означає, що його ще не визначено: тоді видно базовий.
 */
export function withColors({ look, parts }: Model, colors: ReadonlyMap<string, string>): Look {
  return Object.fromEntries(
    Object.entries(parts).map(([part, { item, options }]) => {
      const chosen = colors.get(item) ?? colors.get(CHILD_ITEMS[item] ?? '');
      if (chosen === '') return [part, look[part]!];
      if (chosen && chosen in options) return [part, chosen];
      return [part, NONE in options ? NONE : look[part]!];
    }),
  );
}
