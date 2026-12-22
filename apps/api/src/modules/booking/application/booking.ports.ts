import type { Booking, BookingRequest, BookingStatus, Discount, Price, Size } from '@alterwear/shared';
import type { InventoryReservationPort } from '../../inventory/application/inventory-reservation.port.js';

export type BookingState = { id: number; customerId: string; status: BookingStatus; startDate: string };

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
    key: string;
    requestHash: string;
  }): Promise<number>;
  /** Прострочений резерв повертається зі статусом expired. */
  lockBooking(id: number): Promise<BookingState | null>;
  changeStatus(id: number, status: BookingStatus, changedBy: string | null): Promise<void>;
}

export interface BookingStore {
  transaction<T>(work: (tx: BookingTransaction) => Promise<T>): Promise<T>;
  /** Те саме, що в транзакції, але лише для читання. */
  inventory: InventoryReservationPort;
  findTariff(costumeId: number): Promise<Tariff | null>;
  /** Види речей із цими id. Неіснуючих речей у відповіді не буде. */
  findItemTypes(itemIds: number[]): Promise<number[]>;
  /** customerId обмежує пошук власними бронями клієнта. */
  find(filter: { id?: number; customerId?: string }): Promise<Booking[]>;
  findExpiredHolds(): Promise<number[]>;
}

export const BOOKING_STORE = Symbol('BOOKING_STORE');
