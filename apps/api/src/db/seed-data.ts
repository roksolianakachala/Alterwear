import type { Size, Slot } from '@alterwear/shared';

export const themes = [
  { slug: 'masquerade', name: 'Маскарад', description: 'Бали, маски й вечори, де ніхто не впізнає вас одразу.' },
  { slug: 'history', name: 'Історія', description: 'Королівські двори, лицарі та козацька старшина.' },
  { slug: 'fantasy', name: 'Фентезі', description: 'Ельфи, чарівники й герої улюблених світів.' },
  { slug: 'halloween', name: 'Гелловін', description: 'Вампіри, відьми та інші гості опівночі.' },
  { slug: 'retro', name: 'Ретро', description: 'Джаз, смокінги й блиск двадцятих.' },
  { slug: 'adventure', name: 'Пригоди', description: 'Море, космос і все, що далі за обрій.' },
] as const;

export type ThemeSeed = { slug: string; name: string; description: string };

/** Річ без списку розмірів підходить усім. */
export type ComponentSeed = {
  name: string;
  code: string;
  /** Колір і ціна за добу. Нові кольори додавайте в кінець, щоб коди наявних речей не змінилися. */
  colors: Record<string, number>;
  sizes?: Size[];
  /** Скільки однакових одиниць кожного кольору й розміру. */
  count?: number;
};
export type WardrobeSeed = ComponentSeed & { childName: string };

export const components = {
  'gown-royal': { name: 'Королівська сукня', code: 'D', colors: { бордовий: 45000, смарагдовий: 52000 }, sizes: ['XS', 'S', 'M', 'L'] },
  crown: { name: 'Корона', code: 'C', colors: { золотий: 14000, срібний: 12000 } },
  'velvet-cloak': { name: 'Оксамитовий плащ', code: 'P', colors: { чорний: 15000, бордовий: 17000 } },
  'venetian-mask': { name: 'Венеційська маска', code: 'M', colors: { золотий: 10000, чорний: 8000, білий: 8000 } },
  'domino-robe': { name: 'Плащ доміно', code: 'DR', colors: { чорний: 22000 }, sizes: ['S', 'M', 'L', 'XL'] },
  'pirate-coat': { name: 'Піратський камзол', code: 'PC', colors: { синій: 32000, червоний: 35000 }, sizes: ['S', 'M', 'L', 'XL'] },
  tricorn: { name: 'Трикутний капелюх', code: 'T', colors: { чорний: 7000, коричневий: 7000 } },
  sabre: { name: 'Бутафорська шабля', code: 'SB', colors: { срібний: 6000 } },
  'knight-tunic': { name: 'Лицарська туніка', code: 'KT', colors: { сірий: 30000 }, sizes: ['M', 'L', 'XL'] },
  'mail-hood': { name: 'Кольчужний капюшон', code: 'MH', colors: { срібний: 14000, сірий: 14000 } },
  'elf-dress': { name: 'Ельфійська сукня', code: 'E', colors: { зелений: 34000 }, sizes: ['XS', 'S', 'M'] },
  diadem: { name: 'Лісова діадема', code: 'DM', colors: { срібний: 9000, золотий: 11000 } },
  'wizard-robe': { name: 'Мантія чарівника', code: 'W', colors: { синій: 26000 }, sizes: ['S', 'M', 'L', 'XL'] },
  'pointed-hat': { name: 'Гостроверхий капелюх', code: 'PH', colors: { синій: 7000, чорний: 7000 } },
  staff: { name: 'Посох', code: 'ST', colors: { коричневий: 5000 } },
  'flapper-dress': { name: 'Сукня з бахромою', code: 'F', colors: { золотий: 31000, срібний: 33000 }, sizes: ['XS', 'S', 'M', 'L'] },
  headband: { name: 'Пов’язка з пір’ям', code: 'HB', colors: { золотий: 5000, чорний: 5000 } },
  tuxedo: { name: 'Смокінг', code: 'TX', colors: { чорний: 38000 }, sizes: ['S', 'M', 'L', 'XL'] },
  'witch-dress': { name: 'Сукня відьми', code: 'WD', colors: { фіолетовий: 24000 }, sizes: ['XS', 'S', 'M', 'L', 'XL'] },
  spacesuit: { name: 'Скафандр', code: 'SS', colors: { білий: 42000 }, sizes: ['S', 'M', 'L'] },
  helmet: { name: 'Шолом скафандра', code: 'SH', colors: { білий: 16000 } },
  zhupan: { name: 'Жупан', code: 'Z', colors: { червоний: 36000 }, sizes: ['M', 'L', 'XL'] },
  sharovary: { name: 'Шаровари', code: 'SV', colors: { синій: 14000 }, sizes: ['M', 'L', 'XL'] },
} satisfies Record<string, ComponentSeed>;

export type ComponentSlug = keyof typeof components;

/** Місце речі на людині. Дитяча версія займає те саме. */
const SLUGS_BY_SLOT: Record<Slot, string[]> = {
  body: [
    'gown-royal', 'knight-tunic', 'elf-dress', 'wizard-robe', 'flapper-dress', 'tuxedo', 'witch-dress', 'spacesuit',
    'fox-suit', 'fox-dress', 'wolf-suit', 'wolf-dress', 'hare-suit', 'hare-dress', 'bear-suit', 'bear-dress', 'cat-suit',
    'cat-dress', 'lion-suit', 'lion-dress', 'star-dress', 'angel-robe', 'santa-suit', 'helper-suit', 'fir-dress',
    'mary-robe', 'joseph-robe', 'magus-robe', 'shepherd-suit', 'bunny-suit', 'chick-suit', 'egg-suit', 'malvina-dress',
    'buratino-suit', 'village-dress', 'ball-gown', 'puss-suit',
  ],
  top: ['pirate-coat', 'zhupan', 'bearer-shirt'],
  bottom: ['sharovary', 'bearer-sharovary'],
  vest: ['shepherd-vest', 'bunny-vest'],
  shoulders: [
    'velvet-cloak', 'domino-robe', 'angel-wings', 'magus-cloak', 'red-cloak', 'puss-cloak',
  ],
  head: [
    'crown', 'tricorn', 'mail-hood', 'diadem', 'pointed-hat', 'headband', 'helmet', 'fox-hat', 'wolf-hat', 'hare-hat',
    'bear-hat', 'cat-hat', 'lion-hat', 'halo', 'santa-hat', 'helper-hat', 'fir-star', 'mary-veil', 'joseph-scarf',
    'magus-crown', 'shepherd-hat', 'lamb-hat', 'flower-wreath', 'malvina-wig', 'striped-cap', 'ball-set', 'plumed-hat',
  ],
  face: ['venetian-mask', 'santa-beard'],
  hand: [
    'staff', 'walking-staff', 'gift-chest', 'shepherd-crook', 'carol-star', 'egg-basket', 'gold-key', 'pie-basket',
  ],
  belt: ['sabre'],
};
const slotBySlug = new Map(Object.entries(SLUGS_BY_SLOT).flatMap(([slot, slugs]) => slugs.map((slug) => [slug, slot as Slot])));
export const slotOf = (slug: string): Slot | null => slotBySlug.get(slug.replace(/^child-/, '')) ?? null;

/** Застава за окрему річ у власному образі: у стільки ж разів більша за ціну доби, як у готових костюмів. */
export const itemDeposit = (dailyPrice: number) => Math.round((dailyPrice * 3.5) / 1000) * 1000;

export type CostumeSeed = {
  image: string;
  title: string;
  description: string;
  childDescription: string;
  dailyPrice: number;
  deposit: number;
  themes: string[];
  required: string[];
  optional?: string[];
};

export const rentalTerms =
  'Мінімальний строк оренди: одна доба. Заставу повертаємо після огляду речей. ' +
  'Прати й чистити костюм не потрібно, це робимо ми.';

export const costumes: Omit<CostumeSeed, 'childDescription'>[] = [
  {
    image: 'royal-gown',
    title: 'Королівська маскарадна сукня',
    description: 'Бордова сукня з корсетом і широкою спідницею, корона та оксамитовий плащ. Для балу, де вас мають запам’ятати.',
    dailyPrice: 65000, deposit: 250000,
    themes: ['masquerade', 'history'],
    required: ['gown-royal', 'crown', 'velvet-cloak'], optional: ['venetian-mask'],
  },
  {
    image: 'pirate-captain',
    title: 'Капітан піратів',
    description: 'Синій камзол із великими ґудзиками та трикутний капелюх. Шаблю можна додати, вона бутафорська й безпечна.',
    dailyPrice: 38000, deposit: 150000,
    themes: ['adventure'],
    required: ['pirate-coat', 'tricorn'], optional: ['sabre'],
  },
  {
    image: 'venetian-domino',
    title: 'Венеційське доміно',
    description: 'Довгий чорний плащ і розписана маска. Найпростіший спосіб лишитися невпізнаним на карнавалі.',
    dailyPrice: 29000, deposit: 100000,
    themes: ['masquerade'],
    required: ['domino-robe', 'venetian-mask'], optional: ['tricorn'],
  },
  {
    image: 'knight',
    title: 'Лицар Круглого столу',
    description: 'Туніка з гербом і кольчужний капюшон. Легший за справжній обладунок, тож у ньому можна танцювати.',
    dailyPrice: 42000, deposit: 180000,
    themes: ['history', 'fantasy'],
    required: ['knight-tunic', 'mail-hood'], optional: ['velvet-cloak', 'sabre'],
  },
  {
    image: 'forest-elf',
    title: 'Лісова ельфійка',
    description: 'Зелена сукня з довгими рукавами та тонка діадема. Добре виглядає і на фотосесії в лісі, і на фестивалі.',
    dailyPrice: 41000, deposit: 160000,
    themes: ['fantasy'],
    required: ['elf-dress', 'diadem'], optional: ['velvet-cloak'],
  },
  {
    image: 'wizard',
    title: 'Чарівник Північної вежі',
    description: 'Синя мантія із зорями та гостроверхий капелюх. Посох додається за бажанням.',
    dailyPrice: 31000, deposit: 120000,
    themes: ['fantasy', 'halloween'],
    required: ['wizard-robe', 'pointed-hat'], optional: ['staff'],
  },
  {
    image: 'flapper',
    title: 'Леді двадцятих',
    description: 'Золотиста сукня з бахромою та пов’язка з пір’ям. Створена для чарльстону.',
    dailyPrice: 34000, deposit: 130000,
    themes: ['retro'],
    required: ['flapper-dress', 'headband'],
  },
  {
    image: 'tuxedo',
    title: 'Джентльмен у смокінгу',
    description: 'Класичний чорний смокінг із сорочкою та метеликом. З маскою перетворюється на вбрання для маскараду.',
    dailyPrice: 40000, deposit: 200000,
    themes: ['retro', 'masquerade'],
    required: ['tuxedo'], optional: ['venetian-mask'],
  },
  {
    image: 'vampire-count',
    title: 'Граф вампірів',
    description: 'Смокінг і оксамитовий плащ із високим коміром. Ікла не входять у комплект.',
    dailyPrice: 47000, deposit: 220000,
    themes: ['halloween'],
    required: ['tuxedo', 'velvet-cloak'],
  },
  {
    image: 'midnight-witch',
    title: 'Відьма опівночі',
    description: 'Фіолетова сукня з нерівним подолом і гостроверхий капелюх. Є всі розміри від XS до XL.',
    dailyPrice: 28000, deposit: 90000,
    themes: ['halloween', 'fantasy'],
    required: ['witch-dress', 'pointed-hat'], optional: ['staff'],
  },
  {
    image: 'space-explorer',
    title: 'Космічна дослідниця',
    description: 'Білий скафандр із нашивками та шолом із відкидним склом. Усередині є вентиляція.',
    dailyPrice: 55000, deposit: 280000,
    themes: ['adventure'],
    required: ['spacesuit', 'helmet'],
  },
  {
    image: 'cossack',
    title: 'Козацький старшина',
    description: 'Червоний жупан і сині шаровари за зразками XVII століття. Шаблю можна додати окремо.',
    dailyPrice: 44000, deposit: 190000,
    themes: ['history', 'adventure'],
    required: ['zhupan', 'sharovary'], optional: ['sabre'],
  },
];

/** Поєднання кольорів, яких підбір не пропонує. */
export const compatibilityRules: { first: [ComponentSlug, string]; second: [ComponentSlug, string]; reason: string }[] = [
  { first: ['crown', 'срібний'], second: ['venetian-mask', 'золотий'], reason: 'Срібло й золото в одному образі сперечаються' },
  { first: ['gown-royal', 'смарагдовий'], second: ['velvet-cloak', 'бордовий'], reason: 'Смарагдова сукня губиться поруч із бордовим' },
  { first: ['elf-dress', 'зелений'], second: ['velvet-cloak', 'бордовий'], reason: 'Лісовому образу не пасує королівський бордовий' },
];

/**
 * Дитячі версії. Речі мають власні одиниці на складі, тому дитячі й дорослі броні одна одній не заважають.
 * Кольори ті самі, що в дорослих, а ціна й застава менші.
 */
export const CHILD_PRICE = 0.6;
export const childNames: Record<ComponentSlug, string> = {
  'gown-royal': 'Дитяча королівська сукня',
  crown: 'Дитяча корона',
  'velvet-cloak': 'Дитячий оксамитовий плащ',
  'venetian-mask': 'Дитяча карнавальна маска',
  'domino-robe': 'Дитячий плащ доміно',
  'pirate-coat': 'Дитячий піратський камзол',
  tricorn: 'Дитячий трикутний капелюх',
  sabre: 'М’яка шабля',
  'knight-tunic': 'Дитяча лицарська туніка',
  'mail-hood': 'М’який капюшон лицаря',
  'elf-dress': 'Дитяча ельфійська сукня',
  diadem: 'Дитяча лісова діадема',
  'wizard-robe': 'Дитяча мантія чарівника',
  'pointed-hat': 'Дитячий гостроверхий капелюх',
  staff: 'Легкий посох',
  'flapper-dress': 'Дитяча сукня з бахромою',
  headband: 'Дитяча пов’язка з пір’ям',
  tuxedo: 'Дитячий смокінг',
  'witch-dress': 'Дитяча сукня відьми',
  spacesuit: 'Дитячий скафандр',
  helmet: 'Легкий шолом скафандра',
  zhupan: 'Дитячий жупан',
  sharovary: 'Дитячі шаровари',
};
/** Плащ дитині потрібен за зростом, хоча дорослим підходить один. */
export const sizedForChildren: ComponentSlug[] = ['velvet-cloak'];
export const childDescriptions: Record<string, string> = {
  'royal-gown': 'Бордова сукня із закритим верхом і пишною спідницею, легка корона та плащ. Для маленьких королев на балу чи ранку.',
  'pirate-captain': 'Синій камзол із великими ґудзиками та трикутний капелюх. М’яку шаблю можна додати, нею не вколешся.',
  'venetian-domino': 'Довгий чорний плащ і маска з широкими прорізами для очей. Вдягається за хвилину.',
  knight: 'Туніка з гербом і м’який капюшон, схожий на кольчугу. Нічого важкого, тож можна бігати.',
  'forest-elf': 'Зелена сукня з довгими рукавами та м’яка діадема. Для казкових свят і фото в лісі.',
  wizard: 'Синя мантія із зорями та гостроверхий капелюх. Легкий посох додається за бажанням.',
  flapper: 'Золотиста сукня з бахромою поверх закритої блузи та пов’язка з пір’ям. У ній усе блищить під час танцю.',
  tuxedo: 'Чорний смокінг із сорочкою та метеликом на гумці. Для свят, виступів і весіль.',
  'vampire-count': 'Смокінг і плащ із високим коміром. Страшно рівно настільки, щоб було весело.',
  'midnight-witch': 'Фіолетова сукня з нерівним подолом і гостроверхий капелюх. Для Гелловіну й шкільних вистав.',
  'space-explorer': 'Білий скафандр із нашивками та легкий шолом із відкидним склом. Усередині не спекотно.',
  cossack: 'Червоний жупан і сині шаровари за зразками XVII століття. М’яку шаблю можна додати окремо.',
};
export const childRentalTerms =
  'Мінімальний строк оренди: одна доба. Заставу повертаємо після огляду речей. ' +
  'Прати й чистити костюм не потрібно, це робимо ми. ' +
  'У костюмі є дрібні деталі, тому дітей до трьох років не лишайте в ньому без нагляду.';
