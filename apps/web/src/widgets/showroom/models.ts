import { fileUrl, type ModelName } from '@/entities/costume/models';
import { CLOAKS, CLOTHS, CROWNS, FELTS, GOWNS, MASKS } from './looks';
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
};

/** Річ за бажанням можна зняти. */
const NONE = 'немає';
const optional = (options: Part['options']): Part['options'] => ({
  ...options,
  [NONE]: { swatch: 'linear-gradient(135deg, transparent 47%, var(--color-ink) 47% 53%, transparent 53%)' },
});
const pick = <T extends object, K extends keyof T>(options: T, ...names: K[]) =>
  Object.fromEntries(names.map((name) => [name, options[name]])) as Pick<T, K>;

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
};

/** Готова модель із сайту або файл, який завантажив адміністратор. */
export async function loadModel(source: string): Promise<Model> {
  if (source in modelLoaders) return modelLoaders[source as ModelName]();
  const { loadUploadedModel } = await import('./uploaded-model');
  return { create: await loadUploadedModel(fileUrl(source)), look: {}, parts: {} };
}

/** Вигляд для кольорів, вибраних у конструкторі. Речі, якої там немає, немає й на моделі. */
export function withColors({ look, parts }: Model, colors: ReadonlyMap<string, string>): Look {
  return Object.fromEntries(
    Object.entries(parts).map(([part, { item, options }]) => {
      const chosen = colors.get(item) ?? colors.get(CHILD_ITEMS[item] ?? '');
      if (chosen && chosen in options) return [part, chosen];
      return [part, NONE in options ? NONE : look[part]!];
    }),
  );
}
