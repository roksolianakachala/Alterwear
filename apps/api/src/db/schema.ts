import { AUDIENCES, EXCEPTION_KINDS, PAYMENT_KINDS, PAYMENT_METHODS, SIZES, SLOT_NAMES, TAILORING_STATUSES, type Check, type Measurements, type TailoringPart } from '@alterwear/shared';
import { sql } from 'drizzle-orm';
import {
  bigint,
  boolean,
  check,
  customType,
  date,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  primaryKey,
  text,
  timestamp,
  unique,
  uniqueIndex,
  uuid,
  type AnyPgColumn,
} from 'drizzle-orm/pg-core';

/*
 * Каталог описує, що здається в прокат (costumes, kit_requirements).
 * Інвентар зберігає конкретні речі на вішалці (inventory_items).
 * Бронюються саме речі, тому зайнятість записана в inventory_allocations.
 *
 * Гроші: цілі копійки. Час: timestamptz.
 * RLS увімкнено без політик: через публічний API Supabase таблиці недоступні,
 * працює з ними лише наш сервер.
 */

const id = () => bigint({ mode: 'number' }).primaryKey().generatedAlwaysAsIdentity();
const createdAt = () => timestamp({ withTimezone: true }).notNull().defaultNow();

const bytea = customType<{ data: Buffer }>({ dataType: () => 'bytea' });
/** Діапазон часу PostgreSQL; у Drizzle такого типу немає. */
const tstzrange = customType<{ data: string }>({ dataType: () => 'tstzrange' });

export const userRole = pgEnum('user_role', ['client', 'manager', 'admin']);
export const mediaKind = pgEnum('media_kind', ['photo', 'model']);
export const itemCondition = pgEnum('item_condition', ['available', 'cleaning', 'repair', 'retired', 'sewing']);
export const bookingStatus = pgEnum('booking_status', [
  'hold',
  'pending',
  'confirmed',
  'issued',
  'returned',
  'cancelled',
  'rejected',
  'expired',
]);

export const replacementStatus = pgEnum('replacement_status', ['pending', 'accepted', 'declined', 'cancelled']);
export const returnState = pgEnum('return_state', ['ok', 'damaged', 'lost']);
export const requestKind = pgEnum('request_kind', ['extension', 'replacement']);
export const reviewStatus = pgEnum('review_status', ['pending', 'published', 'rejected']);

export const audience = pgEnum('audience', AUDIENCES);
export const tailoringStatus = pgEnum('tailoring_status', TAILORING_STATUSES);
export const exceptionKind = pgEnum('exception_kind', EXCEPTION_KINDS);

/** Розміри для обмежень бази: дорослі й дитячі. */
const sizeList = sql.raw(SIZES.map((size) => `'${size}'`).join(', '));

// Користувачі

/** id збігається з id користувача в Supabase Auth. Паролів тут немає. */
export const profiles = pgTable('profiles', {
  id: uuid().primaryKey(),
  email: text().notNull(),
  fullName: text(),
  phone: text(),
  role: userRole().notNull().default('client'),
  wantsEmails: boolean().notNull().default(true),
  createdAt: createdAt(),
  /** Клієнт видалив свої дані. Рядок лишається, бо на нього посилаються старі броні. */
  deletedAt: timestamp({ withTimezone: true }),
}).enableRLS();

export const measurements = pgTable(
  'measurements',
  {
    profileId: uuid()
      .notNull()
      .references(() => profiles.id, { onDelete: 'cascade' }),
    /** Свої мірки й мірки дитини зберігаємо окремо. */
    audience: audience().notNull().default('adult'),
    height: integer().notNull(),
    chest: integer().notNull(),
    waist: integer().notNull(),
    hips: integer().notNull(),
    updatedAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    primaryKey({ columns: [t.profileId, t.audience] }),
    check('measurements_positive', sql`${t.height} > 0 and ${t.chest} > 0 and ${t.waist} > 0 and ${t.hips} > 0`),
  ],
).enableRLS();

// Каталог

export const themes = pgTable('themes', {
  id: id(),
  slug: text().notNull().unique(),
  name: text().notNull(),
  description: text().notNull(),
}).enableRLS();

export const costumes = pgTable(
  'costumes',
  {
    id: id(),
    title: text().notNull().unique(),
    audience: audience().notNull().default('adult'),
    /** Для дитячої версії: дорослий костюм, з якого її зроблено. */
    adultId: bigint({ mode: 'number' })
      .unique()
      .references((): AnyPgColumn => costumes.id, { onDelete: 'set null' }),
    description: text().notNull(),
    rentalTerms: text().notNull(),
    dailyPrice: integer().notNull(),
    deposit: integer().notNull(),
    isPublished: boolean().notNull().default(true),
    createdAt: createdAt(),
  },
  (t) => [
    check('costumes_money', sql`${t.dailyPrice} > 0 and ${t.deposit} >= 0`),
    index('costumes_title_trgm').using('gin', t.title.op('gin_trgm_ops')),
    index('costumes_daily_price').on(t.dailyPrice),
  ],
).enableRLS();

export const costumeThemes = pgTable(
  'costume_themes',
  {
    costumeId: bigint({ mode: 'number' })
      .notNull()
      .references(() => costumes.id, { onDelete: 'cascade' }),
    themeId: bigint({ mode: 'number' })
      .notNull()
      .references(() => themes.id),
  },
  (t) => [primaryKey({ columns: [t.costumeId, t.themeId] }), index('costume_themes_theme').on(t.themeId)],
).enableRLS();

/** Фото костюмів і приклади до заявок на пошиття. Окремого сховища файлів у проєкту немає, а фото невеликі. */
export const uploadedImages = pgTable('uploaded_images', {
  id: uuid().primaryKey().defaultRandom(),
  mimeType: text().notNull(),
  content: bytea().notNull(),
  /** Хто завантажив: клієнт може додати до заявки лише власні фото. */
  ownerId: uuid().references(() => profiles.id),
  createdAt: createdAt(),
}).enableRLS();

/** url веде на файл сайту або на /api/v1/files для завантажених фото. */
export const mediaAssets = pgTable(
  'media_assets',
  {
    id: id(),
    costumeId: bigint({ mode: 'number' })
      .notNull()
      .references(() => costumes.id, { onDelete: 'cascade' }),
    kind: mediaKind().notNull().default('photo'),
    url: text().notNull(),
    alt: text().notNull(),
    position: integer().notNull().default(0),
  },
  (t) => [index('media_assets_costume').on(t.costumeId, t.position)],
).enableRLS();

// Комплектація та інвентар

export const componentSlot = pgEnum('component_slot', SLOT_NAMES);

export const componentTypes = pgTable('component_types', {
  id: id(),
  slug: text().notNull().unique(),
  name: text().notNull(),
  /** Місце на людині: за ним конструктор знає, що можна вдягнути разом. Порожньо: у конструкторі такої речі немає. */
  slot: componentSlot(),
}).enableRLS();

export const kitRequirements = pgTable(
  'kit_requirements',
  {
    costumeId: bigint({ mode: 'number' })
      .notNull()
      .references(() => costumes.id, { onDelete: 'cascade' }),
    componentTypeId: bigint({ mode: 'number' })
      .notNull()
      .references(() => componentTypes.id),
    isRequired: boolean().notNull().default(true),
  },
  (t) => [primaryKey({ columns: [t.costumeId, t.componentTypeId] })],
).enableRLS();

export const inventoryItems = pgTable(
  'inventory_items',
  {
    id: id(),
    code: text().notNull().unique(),
    componentTypeId: bigint({ mode: 'number' })
      .notNull()
      .references(() => componentTypes.id),
    name: text().notNull(),
    size: text().notNull(),
    color: text().notNull(),
    dailyPrice: integer().notNull(),
    /** Застава, коли річ беруть у власний образ. Готовий костюм має спільну заставу. */
    deposit: integer().notNull().default(0),
    condition: itemCondition().notNull().default('available'),
    createdAt: createdAt(),
  },
  (t) => [
    check('inventory_items_size', sql`${t.size} in (${sizeList}, 'ONE')`),
    check('inventory_items_price', sql`${t.dailyPrice} >= 0 and ${t.deposit} >= 0`),
    index('inventory_items_type_size').on(t.componentTypeId, t.size),
  ],
).enableRLS();

/** Які мірки, у сантиметрах, відповідають розміру. */
export const sizeCharts = pgTable(
  'size_charts',
  {
    size: text().primaryKey(),
    chestMin: integer().notNull(),
    chestMax: integer().notNull(),
    waistMin: integer().notNull(),
    waistMax: integer().notNull(),
    hipsMin: integer().notNull(),
    hipsMax: integer().notNull(),
    heightMin: integer().notNull(),
    heightMax: integer().notNull(),
  },
  (t) => [
    check(
      'size_charts_ranges',
      sql`${t.chestMin} < ${t.chestMax} and ${t.waistMin} < ${t.waistMax} and ${t.hipsMin} < ${t.hipsMax} and ${t.heightMin} < ${t.heightMax}`,
    ),
  ],
).enableRLS();

/** Які речі не поєднуються: наприклад, срібна корона із золотою маскою. */
export const compatibilityRules = pgTable(
  'compatibility_rules',
  {
    id: id(),
    firstTypeId: bigint({ mode: 'number' })
      .notNull()
      .references(() => componentTypes.id),
    firstColor: text().notNull(),
    secondTypeId: bigint({ mode: 'number' })
      .notNull()
      .references(() => componentTypes.id),
    secondColor: text().notNull(),
    reason: text().notNull(),
  },
  (t) => [
    check('compatibility_rules_types', sql`${t.firstTypeId} <> ${t.secondTypeId}`),
    unique('compatibility_rules_pair').on(t.firstTypeId, t.firstColor, t.secondTypeId, t.secondColor),
  ],
).enableRLS();

/** Знижка за довгу оренду. Діє та, що відповідає найбільшій кількості діб. */
export const discounts = pgTable(
  'discounts',
  { fromDays: integer().primaryKey(), percent: integer().notNull() },
  (t) => [check('discounts_values', sql`${t.fromDays} > 1 and ${t.percent} between 1 and 90`)],
).enableRLS();

/** Правила прокату, які змінив адміністратор. Для решти діють значення з rentalRulesSchema. */
export const businessRules = pgTable('business_rules', {
  key: text().primaryKey(),
  value: jsonb().notNull(),
  updatedAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  updatedBy: uuid().references(() => profiles.id),
}).enableRLS();

// Бронювання

/** Сімейні теми: які дорослі й дитячі костюми пасують одне до одного. */
export const familySets = pgTable('family_sets', {
  id: id(),
  slug: text().notNull().unique(),
  title: text().notNull(),
  description: text().notNull(),
}).enableRLS();

export const familySetCostumes = pgTable(
  'family_set_costumes',
  {
    setId: bigint({ mode: 'number' })
      .notNull()
      .references(() => familySets.id, { onDelete: 'cascade' }),
    costumeId: bigint({ mode: 'number' })
      .notNull()
      .references(() => costumes.id, { onDelete: 'cascade' }),
    /** Перші костюми пропонуємо мамі, татові й дітям одразу. */
    position: integer().notNull(),
  },
  (t) => [primaryKey({ columns: [t.setId, t.costumeId] })],
).enableRLS();

/** Сімейне замовлення об'єднує броні, які резервують і підтверджують разом. */
export const familyBookings = pgTable('family_bookings', {
  id: id(),
  customerId: uuid()
    .notNull()
    .references(() => profiles.id),
  title: text().notNull(),
  createdAt: createdAt(),
}).enableRLS();

export const bookings = pgTable(
  'bookings',
  {
    id: id(),
    customerId: uuid()
      .notNull()
      .references(() => profiles.id),
    /** Порожньо, якщо клієнт склав власний образ із речей різних костюмів. */
    costumeId: bigint({ mode: 'number' }).references(() => costumes.id),
    /** Назва власного образу. */
    lookName: text(),
    /** Сімейне замовлення, частиною якого є бронь. */
    familyId: bigint({ mode: 'number' }).references(() => familyBookings.id),
    startDate: date().notNull(),
    endDate: date().notNull(),
    /** Порожньо, якщо речі комплекту підібрані за мірками й мають різні розміри. */
    size: text(),
    status: bookingStatus().notNull().default('hold'),
    /** Ціна копіюється сюди, щоб новий тариф не змінив старих замовлень. */
    totalPrice: integer().notNull(),
    deposit: integer().notNull(),
    /** Доплата за пошиття, входить у total_price. Щойно пошиття почалося, її не повертають. */
    sewingFee: integer().notNull().default(0),
    holdExpiresAt: timestamp({ withTimezone: true }),
    /** Умови скасування, з якими погодився клієнт. Порожні в броней, створених до появи цих правил. */
    freeCancelDays: integer(),
    lateCancelPercent: integer(),
    /** Плата за пізнє скасування. */
    cancelFee: integer().notNull().default(0),
    createdAt: createdAt(),
  },
  (t) => [
    check('bookings_subject', sql`(${t.costumeId} is null) <> (${t.lookName} is null)`),
    check('bookings_size', sql`${t.size} in (${sizeList})`),
    check('bookings_dates', sql`${t.endDate} >= ${t.startDate}`),
    check('bookings_money', sql`${t.totalPrice} >= 0 and ${t.deposit} >= 0 and ${t.cancelFee} >= 0 and ${t.sewingFee} between 0 and ${t.totalPrice}`),
    check('bookings_hold_expiry', sql`${t.status} <> 'hold' or ${t.holdExpiresAt} is not null`),
    index('bookings_customer').on(t.customerId, t.createdAt),
    index('bookings_family').on(t.familyId),
  ],
).enableRLS();

/** Обмеження prevent_double_booking додає окрема SQL-міграція: у Drizzle немає EXCLUDE. */
export const inventoryAllocations = pgTable(
  'inventory_allocations',
  {
    id: id(),
    bookingId: bigint({ mode: 'number' })
      .notNull()
      .references(() => bookings.id),
    inventoryItemId: bigint({ mode: 'number' })
      .notNull()
      .references(() => inventoryItems.id),
    occupiedPeriod: tstzrange().notNull(),
    /** Ціна за добу й застава речі у власному образі, з якими погодився клієнт. */
    dailyPrice: integer(),
    deposit: integer(),
    releasedAt: timestamp({ withTimezone: true }),
  },
  (t) => [
    check('inventory_allocations_period', sql`not isempty(${t.occupiedPeriod})`),
    index('inventory_allocations_booking').on(t.bookingId),
  ],
).enableRLS();

export const bookingStatusHistory = pgTable(
  'booking_status_history',
  {
    id: id(),
    bookingId: bigint({ mode: 'number' })
      .notNull()
      .references(() => bookings.id),
    status: bookingStatus().notNull(),
    /** Порожньо, якщо статус змінила система, наприклад після завершення резерву. */
    changedBy: uuid().references(() => profiles.id),
    changedAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
    /** Пояснення для клієнта й журналу. */
    reason: text(),
  },
  (t) => [index('booking_status_history_booking').on(t.bookingId, t.changedAt)],
).enableRLS();

// Прокат

/**
 * Система або працівник пропонує іншу річ того самого виду, рішення приймає клієнт.
 * Після згоди змінюється запис в inventory_allocations, а тут лишається історія.
 */
export const replacementRequests = pgTable(
  'replacement_requests',
  {
    id: id(),
    bookingId: bigint({ mode: 'number' })
      .notNull()
      .references(() => bookings.id),
    oldItemId: bigint({ mode: 'number' })
      .notNull()
      .references(() => inventoryItems.id),
    newItemId: bigint({ mode: 'number' })
      .notNull()
      .references(() => inventoryItems.id),
    reason: text().notNull(),
    status: replacementStatus().notNull().default('pending'),
    /** Наскільки зміниться ціна броні після згоди. */
    priceDiff: integer().notNull().default(0),
    /** Порожньо, якщо заміну підібрала система. */
    createdBy: uuid().references(() => profiles.id),
    createdAt: createdAt(),
    decidedAt: timestamp({ withTimezone: true }),
  },
  (t) => [
    check('replacement_requests_items', sql`${t.oldItemId} <> ${t.newItemId}`),
    index('replacement_requests_booking').on(t.bookingId),
    uniqueIndex('replacement_requests_one_pending')
      .on(t.bookingId, t.oldItemId)
      .where(sql`${t.status} = 'pending'`),
  ],
).enableRLS();

/** Прохання клієнта: продовжити оренду або замінити річ. */
export const clientRequests = pgTable(
  'client_requests',
  {
    id: id(),
    bookingId: bigint({ mode: 'number' })
      .notNull()
      .references(() => bookings.id),
    kind: requestKind().notNull(),
    itemId: bigint({ mode: 'number' }).references(() => inventoryItems.id),
    endDate: date(),
    /** Доплата, яку бачив клієнт. Саме її й додамо до броні. */
    extraPrice: integer(),
    comment: text().notNull().default(''),
    status: replacementStatus().notNull().default('pending'),
    answer: text(),
    createdAt: createdAt(),
    decidedAt: timestamp({ withTimezone: true }),
    decidedBy: uuid().references(() => profiles.id),
  },
  (t) => [
    check(
      'client_requests_kind',
      sql`case ${t.kind} when 'extension' then ${t.endDate} is not null and ${t.extraPrice} >= 0 else ${t.itemId} is not null end`,
    ),
    index('client_requests_booking').on(t.bookingId),
    uniqueIndex('client_requests_one_pending')
      .on(t.bookingId, t.kind)
      .where(sql`${t.status} = 'pending'`),
  ],
).enableRLS();

/** Повернення костюма. Запізнення рахується від останнього дня оренди. */
export const bookingReturns = pgTable(
  'booking_returns',
  {
    bookingId: bigint({ mode: 'number' })
      .primaryKey()
      .references(() => bookings.id),
    lateDays: integer().notNull(),
    lateFee: integer().notNull(),
    acceptedBy: uuid()
      .notNull()
      .references(() => profiles.id),
    returnedAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [check('booking_returns_values', sql`${t.lateDays} >= 0 and ${t.lateFee} >= 0`)],
).enableRLS();

/** Стан кожної речі після повернення та скільки за неї утримано із застави. */
export const conditionReports = pgTable(
  'condition_reports',
  {
    bookingId: bigint({ mode: 'number' })
      .notNull()
      .references(() => bookingReturns.bookingId),
    inventoryItemId: bigint({ mode: 'number' })
      .notNull()
      .references(() => inventoryItems.id),
    state: returnState().notNull(),
    note: text().notNull().default(''),
    charge: integer().notNull().default(0),
  },
  (t) => [
    primaryKey({ columns: [t.bookingId, t.inventoryItemId] }),
    check('condition_reports_charge', sql`${t.charge} >= 0 and (${t.state} <> 'ok' or ${t.charge} = 0)`),
  ],
).enableRLS();

export const paymentKind = pgEnum('payment_kind', PAYMENT_KINDS);
export const paymentMethod = pgEnum('payment_method', PAYMENT_METHODS);

/** Рух грошей за бронню. Записи не змінюють: повернення це новий рядок із від'ємною сумою. */
export const payments = pgTable(
  'payments',
  {
    id: id(),
    bookingId: bigint({ mode: 'number' })
      .notNull()
      .references(() => bookings.id),
    kind: paymentKind().notNull(),
    method: paymentMethod().notNull(),
    amount: integer().notNull(),
    recordedBy: uuid().references(() => profiles.id),
    createdAt: createdAt(),
  },
  (t) => [
    check('payments_amount', sql`${t.amount} <> 0`),
    index('payments_booking').on(t.bookingId),
    index('payments_created').on(t.createdAt),
  ],
).enableRLS();

// Пошиття

/**
 * Костюм на замовлення. Коли заявку прийнято, з неї створюються прихований костюм,
 * його речі та бронь клієнта, а після першої оренди костюм з'являється в каталозі.
 */
export const tailoringOrders = pgTable(
  'tailoring_orders',
  {
    id: id(),
    customerId: uuid()
      .notNull()
      .references(() => profiles.id),
    status: tailoringStatus().notNull().default('review'),
    title: text().notNull(),
    audience: audience().notNull().default('adult'),
    description: text().notNull(),
    wishes: text().notNull().default(''),
    themeId: bigint({ mode: 'number' }).references(() => themes.id, { onDelete: 'set null' }),
    parts: jsonb().$type<TailoringPart[]>().notNull(),
    measurements: jsonb().$type<Measurements>(),
    size: text().notNull(),
    photos: jsonb().$type<string[]>().notNull().default([]),
    startDate: date().notNull(),
    endDate: date().notNull(),
    sewingFee: integer().notNull(),
    rent: integer().notNull(),
    dailyPrice: integer().notNull(),
    deposit: integer().notNull(),
    /** Пояснення майстра: чому інша ціна чи дата або чому відмовили. */
    note: text(),
    costumeId: bigint({ mode: 'number' })
      .unique()
      .references(() => costumes.id),
    bookingId: bigint({ mode: 'number' })
      .unique()
      .references(() => bookings.id),
    /** Коли система показала костюм у каталозі. Удруге вона цього не робить: далі вирішує адміністратор. */
    publishedAt: timestamp({ withTimezone: true }),
    statusChangedAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
    createdAt: createdAt(),
  },
  (t) => [
    check('tailoring_orders_dates', sql`${t.endDate} >= ${t.startDate}`),
    check('tailoring_orders_money', sql`${t.sewingFee} >= 0 and ${t.rent} >= 0 and ${t.dailyPrice} > 0 and ${t.deposit} >= 0`),
    index('tailoring_orders_customer').on(t.customerId, t.createdAt),
    index('tailoring_orders_status').on(t.status),
  ],
).enableRLS();

// Обране, образи, відгуки

export const favorites = pgTable(
  'favorites',
  {
    profileId: uuid()
      .notNull()
      .references(() => profiles.id, { onDelete: 'cascade' }),
    costumeId: bigint({ mode: 'number' })
      .notNull()
      .references(() => costumes.id, { onDelete: 'cascade' }),
    createdAt: createdAt(),
  },
  (t) => [primaryKey({ columns: [t.profileId, t.costumeId] }), index('favorites_costume').on(t.costumeId)],
).enableRLS();

/** Образ пам'ятає вид і колір речей, а не самі речі: на інші дати вільними будуть інші екземпляри. */
export const savedLooks = pgTable(
  'saved_looks',
  {
    id: id(),
    profileId: uuid()
      .notNull()
      .references(() => profiles.id, { onDelete: 'cascade' }),
    /** Порожньо, якщо образ складено з речей різних костюмів: тоді розмір має кожна річ. */
    costumeId: bigint({ mode: 'number' }).references(() => costumes.id, { onDelete: 'cascade' }),
    name: text().notNull(),
    size: text(),
    choices: jsonb().$type<{ componentId: number; color: string; size?: string }[]>().notNull(),
    createdAt: createdAt(),
  },
  (t) => [
    check('saved_looks_size', sql`${t.size} in (${sizeList})`),
    check('saved_looks_subject', sql`(${t.costumeId} is null) = (${t.size} is null)`),
    index('saved_looks_profile').on(t.profileId, t.createdAt),
  ],
).enableRLS();

/** Один відгук на одну завершену оренду. На сайті з'являється після перевірки. */
export const reviews = pgTable(
  'reviews',
  {
    id: id(),
    bookingId: bigint({ mode: 'number' })
      .notNull()
      .unique()
      .references(() => bookings.id),
    rating: integer().notNull(),
    text: text().notNull().default(''),
    status: reviewStatus().notNull().default('pending'),
    createdAt: createdAt(),
    moderatedBy: uuid().references(() => profiles.id),
  },
  (t) => [check('reviews_rating', sql`${t.rating} between 1 and 5`), index('reviews_status').on(t.status, t.createdAt)],
).enableRLS();

// Системні

/** Рішення системи та дії працівників. Зміни статусів броней мають ще й власну історію. */
export const auditLog = pgTable(
  'audit_log',
  {
    id: id(),
    /** Порожньо, якщо рішення ухвалила система. */
    actorId: uuid().references(() => profiles.id),
    text: text().notNull(),
    link: text(),
    bookingId: bigint({ mode: 'number' }).references(() => bookings.id),
    /** Перевірки, на яких ґрунтується рішення. */
    details: jsonb().$type<Check[]>().notNull().default([]),
    createdAt: createdAt(),
  },
  (t) => [index('audit_log_created').on(t.createdAt), index('audit_log_booking').on(t.bookingId)],
).enableRLS();

/** Випадки, які система не змогла вирішити сама. Один відкритий запис на одну причину. */
export const exceptions = pgTable(
  'exceptions',
  {
    id: id(),
    kind: exceptionKind().notNull(),
    bookingId: bigint({ mode: 'number' })
      .notNull()
      .references(() => bookings.id),
    itemId: bigint({ mode: 'number' }).references(() => inventoryItems.id),
    text: text().notNull(),
    details: jsonb().$type<Check[]>().notNull().default([]),
    createdAt: createdAt(),
    resolvedAt: timestamp({ withTimezone: true }),
    /** Порожньо, якщо випадок закрила система. */
    resolvedBy: uuid().references(() => profiles.id),
    resolution: text(),
  },
  (t) => [
    uniqueIndex('exceptions_one_open')
      .on(t.kind, t.bookingId, sql`coalesce(${t.itemId}, 0)`)
      .where(sql`${t.resolvedAt} is null`),
    index('exceptions_booking').on(t.bookingId),
  ],
).enableRLS();

export const notifications = pgTable(
  'notifications',
  {
    id: id(),
    profileId: uuid()
      .notNull()
      .references(() => profiles.id, { onDelete: 'cascade' }),
    /** Одна подія дає людині одне сповіщення, навіть якщо обробник повторить роботу. */
    dedupeKey: text().notNull(),
    title: text().notNull(),
    body: text().notNull(),
    link: text(),
    createdAt: createdAt(),
    readAt: timestamp({ withTimezone: true }),
    /** Лист із тим самим текстом. Невдалий повторюємо, щоразу рідше. */
    emailedAt: timestamp({ withTimezone: true }),
    emailAttempts: integer().notNull().default(0),
    emailNextAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
    emailError: text(),
  },
  (t) => [
    uniqueIndex('notifications_once').on(t.profileId, t.dedupeKey),
    index('notifications_to_email').on(t.createdAt).where(sql`${t.emailedAt} is null`),
    index('notifications_unread').on(t.profileId).where(sql`${t.readAt} is null`),
  ],
).enableRLS();

/** Повторний запит із тим самим ключем отримує вже створену бронь. */
export const idempotencyKeys = pgTable(
  'idempotency_keys',
  {
    customerId: uuid()
      .notNull()
      .references(() => profiles.id),
    key: uuid().notNull(),
    requestHash: text().notNull(),
    bookingId: bigint({ mode: 'number' })
      .notNull()
      .references(() => bookings.id),
    createdAt: createdAt(),
  },
  (t) => [primaryKey({ columns: [t.customerId, t.key] })],
).enableRLS();

/** Подія записується разом із бронню. Сповіщення за нею створює NotificationsJob. */
export const outboxEvents = pgTable(
  'outbox_events',
  {
    id: id(),
    type: text().notNull(),
    payload: jsonb().$type<Record<string, unknown>>().notNull(),
    createdAt: createdAt(),
    processedAt: timestamp({ withTimezone: true }),
    /** Невдалу обробку повторюємо, щоразу рідше. */
    attempts: integer().notNull().default(0),
    nextAttemptAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
    lastError: text(),
  },
  (t) => [index('outbox_events_unprocessed').on(t.id).where(sql`${t.processedAt} is null`)],
).enableRLS();
