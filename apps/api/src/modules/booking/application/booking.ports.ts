import type { Audience, Booking, BookingRequest, BookingStatus, Check, Discount, Price, RentalRules, Size, Slot } from '@alterwear/shared';
import type { ReplacementOutcome } from '../../compatibility/replacements.js';
import type { InventoryReservationPort } from '../../inventory/application/inventory-reservation.port.js';

export type BookingState = {
  id: number;
  customerId: string;
  status: BookingStatus;
  startDate: string;
  endDate: string;
  /** Скільки коштує скасувати бронь зараз. */
  cancelFee: number;
};

/** Стан комплекту в мить підтвердження. */
export type KitState = {
  totalPrice: number;
  missingParts: string[];
  items: { id: number; name: string; problem: string | null }[];
  conflicts: string[];
};

export type StatusChange = {
  /** null: статус змінила система. */
  changedBy: string | null;
  /** Пояснення для клієнта й журналу. */
  reason?: string;
  cancelFee?: number;
};

/** Річ, яку клієнт бере у власний образ. */
export type MixItem = { id: number; name: string; slot: Slot | null; audiences: Audience[] };

export type Tariff = {
  dailyPrice: number;
  deposit: number;
  discounts: Discount[];
  requiredTypes: number[];
  optionalTypes: number[];
};

/** Дії, що виконуються разом: або всі, або жодна. */
export interface BookingTransaction {
  inventory: InventoryReservationPort;
  rules(): Promise<RentalRules>;
  /** Запити одного клієнта виконуються по черзі, тому подвійне натискання безпечне. */
  lockCustomer(customerId: string): Promise<void>;
  findByKey(customerId: string, key: string): Promise<{ bookingId: number; requestHash: string } | null>;
  countActiveHolds(customerId: string): Promise<number>;
  createHold(input: {
    customerId: string;
    request: BookingRequest;
    /** null, якщо розміри речей різні. */
    size: Size | null;
    price: Price;
    rules: RentalRules;
    key: string;
    requestHash: string;
  }): Promise<number>;
  /** Прострочений резерв повертається зі статусом expired. */
  lockBooking(id: number): Promise<BookingState | null>;
  changeStatus(id: number, status: BookingStatus, change: StatusChange): Promise<void>;
  /** Блокує речі броні до кінця транзакції й перевіряє кожну. */
  lockKitState(id: number): Promise<KitState>;
  /** Шукає заміну речі, яку не можна видати. */
  replaceItem(id: number, item: { id: number; name: string }, problem: string, rules: RentalRules): Promise<ReplacementOutcome>;
  /** Записує рішення системи в журнал. */
  recordDecision(id: number, text: string, checks: Check[]): Promise<void>;
  /** Передає нестандартний випадок працівнику. */
  requestReview(id: number, text: string, checks: Check[]): Promise<void>;
}

export interface BookingStore {
  transaction<T>(work: (tx: BookingTransaction) => Promise<T>): Promise<T>;
  /** Те саме, що в транзакції, але лише для читання. */
  inventory: InventoryReservationPort;
  rules(): Promise<RentalRules>;
  findTariff(costumeId: number): Promise<Tariff | null>;
  /** Види речей із цими id. Неіснуючих речей у відповіді не буде. */
  findItemTypes(itemIds: number[]): Promise<number[]>;
  findMixItems(itemIds: number[]): Promise<MixItem[]>;
  findDiscounts(): Promise<Discount[]>;
  /** customerId обмежує пошук власними бронями клієнта. */
  find(filter: { id?: number; customerId?: string }): Promise<Booking[]>;
  findExpiredHolds(): Promise<number[]>;
  findPending(): Promise<number[]>;
}

export const BOOKING_STORE = Symbol('BOOKING_STORE');
