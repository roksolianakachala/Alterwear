import type { KitItem as KitItemView, Size } from '@alterwear/shared';

export type KitRequest = {
  /** Немає у власному образі: тоді комплект складають самі items. */
  costumeId?: number;
  /** Розмір, за яким сервер сам вибирає речі. Не потрібен, якщо задано items. */
  size?: Size;
  /** Конкретні речі, які запропонував підбір. */
  items?: number[];
  from: string;
  to: string;
  /** Додаткові деталі: id з component_types. */
  extras: number[];
};

export type KitItem = KitItemView & {
  componentTypeId: number;
  isRequired: boolean;
  dailyPrice: number;
  /** Застава за річ у власному образі. */
  deposit?: number;
  /** Наскільки обов'язкова річ дорожча за найдешевшу такого ж виду. */
  surcharge: number;
};

/** Ціну й заставу записуємо лише для власного образу: готовий костюм має спільні. */
export type AllocatedItem = Pick<KitItem, 'id'> & { dailyPrice?: number; deposit?: number };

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
  allocate(bookingId: number, items: AllocatedItem[], from: string, to: string): Promise<void>;
  release(bookingId: number): Promise<void>;
}
