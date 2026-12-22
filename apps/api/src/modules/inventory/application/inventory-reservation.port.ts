import type { Size } from '@alterwear/shared';

export type KitRequest = {
  costumeId: number;
  size: Size;
  from: string;
  to: string;
  /** Додаткові деталі: id з component_types. */
  extras: number[];
};

export type KitItem = { id: number; componentTypeId: number; isRequired: boolean; dailyPrice: number };

/**
 * Усе, що бронюванню потрібно знати про інвентар.
 * Сценарій бронювання працює з цим інтерфейсом, а не з PostgreSQL.
 */
export interface InventoryReservationPort {
  /** Підбирає вільні речі. null означає, що хоча б для однієї позиції вільної речі немає. */
  findKit(request: KitRequest): Promise<KitItem[] | null>;
  /** Те саме, але речі лишаються заблокованими до кінця транзакції. */
  lockKit(request: KitRequest): Promise<KitItem[] | null>;
  /** Перша дата початку, з якої комплект вільний на стільки ж днів. */
  findNearestStart(request: KitRequest): Promise<string | null>;
  allocate(bookingId: number, items: KitItem[], from: string, to: string): Promise<void>;
  release(bookingId: number): Promise<void>;
}
