import type { Size } from '@alterwear/shared';

export const themes = [
  { slug: 'masquerade', name: 'Маскарад', description: 'Бали, маски й вечори, де ніхто не впізнає вас одразу.' },
  { slug: 'history', name: 'Історія', description: 'Королівські двори, лицарі та козацька старшина.' },
  { slug: 'fantasy', name: 'Фентезі', description: 'Ельфи, чарівники й герої улюблених світів.' },
  { slug: 'halloween', name: 'Гелловін', description: 'Вампіри, відьми та інші гості опівночі.' },
  { slug: 'retro', name: 'Ретро', description: 'Джаз, смокінги й блиск двадцятих.' },
  { slug: 'adventure', name: 'Пригоди', description: 'Море, космос і все, що далі за обрій.' },
] as const;

type ThemeSlug = (typeof themes)[number]['slug'];

/** Річ без списку розмірів підходить усім. */
type ComponentSeed = {
  name: string;
  code: string;
  price: number;
  colors: string[];
  sizes?: Size[];
};

export const components = {
  'gown-royal': { name: 'Королівська сукня', code: 'D', price: 45000, colors: ['бордовий'], sizes: ['XS', 'S', 'M', 'L'] },
  crown: { name: 'Корона', code: 'C', price: 12000, colors: ['золотий', 'срібний'] },
  'velvet-cloak': { name: 'Оксамитовий плащ', code: 'P', price: 15000, colors: ['чорний', 'бордовий'] },
  'venetian-mask': { name: 'Венеційська маска', code: 'M', price: 8000, colors: ['золотий', 'чорний', 'білий'] },
  'domino-robe': { name: 'Плащ доміно', code: 'DR', price: 22000, colors: ['чорний'], sizes: ['S', 'M', 'L', 'XL'] },
  'pirate-coat': { name: 'Піратський камзол', code: 'PC', price: 32000, colors: ['синій'], sizes: ['S', 'M', 'L', 'XL'] },
  tricorn: { name: 'Трикутний капелюх', code: 'T', price: 7000, colors: ['чорний', 'коричневий'] },
  sabre: { name: 'Бутафорська шабля', code: 'SB', price: 6000, colors: ['срібний'] },
  'knight-tunic': { name: 'Лицарська туніка', code: 'KT', price: 30000, colors: ['сірий'], sizes: ['M', 'L', 'XL'] },
  'mail-hood': { name: 'Кольчужний капюшон', code: 'MH', price: 14000, colors: ['срібний', 'сірий'] },
  'elf-dress': { name: 'Ельфійська сукня', code: 'E', price: 34000, colors: ['зелений'], sizes: ['XS', 'S', 'M'] },
  diadem: { name: 'Лісова діадема', code: 'DM', price: 9000, colors: ['срібний', 'золотий'] },
  'wizard-robe': { name: 'Мантія чарівника', code: 'W', price: 26000, colors: ['синій'], sizes: ['S', 'M', 'L', 'XL'] },
  'pointed-hat': { name: 'Гостроверхий капелюх', code: 'PH', price: 7000, colors: ['синій', 'чорний'] },
  staff: { name: 'Посох', code: 'ST', price: 5000, colors: ['коричневий'] },
  'flapper-dress': { name: 'Сукня з бахромою', code: 'F', price: 31000, colors: ['золотий'], sizes: ['XS', 'S', 'M', 'L'] },
  headband: { name: 'Пов’язка з пір’ям', code: 'HB', price: 5000, colors: ['золотий', 'чорний'] },
  tuxedo: { name: 'Смокінг', code: 'TX', price: 38000, colors: ['чорний'], sizes: ['S', 'M', 'L', 'XL'] },
  'witch-dress': { name: 'Сукня відьми', code: 'WD', price: 24000, colors: ['фіолетовий'], sizes: ['XS', 'S', 'M', 'L', 'XL'] },
  spacesuit: { name: 'Скафандр', code: 'SS', price: 42000, colors: ['білий'], sizes: ['S', 'M', 'L'] },
  helmet: { name: 'Шолом скафандра', code: 'SH', price: 16000, colors: ['білий'] },
  zhupan: { name: 'Жупан', code: 'Z', price: 36000, colors: ['червоний'], sizes: ['M', 'L', 'XL'] },
  sharovary: { name: 'Шаровари', code: 'SV', price: 14000, colors: ['синій'], sizes: ['M', 'L', 'XL'] },
} satisfies Record<string, ComponentSeed>;

export type ComponentSlug = keyof typeof components;

type CostumeSeed = {
  image: string;
  title: string;
  description: string;
  dailyPrice: number;
  deposit: number;
  themes: ThemeSlug[];
  required: ComponentSlug[];
  optional?: ComponentSlug[];
};

export const rentalTerms =
  'Мінімальний строк оренди: одна доба. Заставу повертаємо після огляду речей. ' +
  'Прати й чистити костюм не потрібно, це робимо ми.';

export const costumes: CostumeSeed[] = [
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
