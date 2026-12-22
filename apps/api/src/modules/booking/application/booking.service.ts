import { createHash } from 'node:crypto';
import { BadRequestException, ConflictException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { hasRole, kyivDate, rentalDays, SIZES, type Booking, type BookingRequest, type BookingStatus, type Profile, type Quote } from '@alterwear/shared';
import type { KitItem, KitRequest } from '../../inventory/application/inventory-reservation.port.js';
import { canChangeStatus, releasesItems } from '../domain/booking-status.js';
import { calculatePrice } from '../domain/pricing.js';
import { BOOKING_STORE, type BookingStore, type BookingTransaction, type Tariff } from './booking.ports.js';

/** Щоб один клієнт не зарезервував увесь прокат. */
const MAX_ACTIVE_HOLDS = 3;

const sorted = (ids: number[] = []) => [...ids].sort((a, b) => a - b);

const hashOf = ({ costumeId, size, from, to, extras, items }: BookingRequest) =>
  createHash('sha256')
    .update(JSON.stringify([costumeId, size, from, to, sorted(extras), sorted(items)]))
    .digest('hex');

/** Розмір комплекту, якщо він один. Речі без розміру не враховуються. */
function commonSize(kit: KitItem[]) {
  const sizes = SIZES.filter((size) => kit.some((item) => item.size === size));
  return sizes.length === 1 ? sizes[0]! : null;
}

@Injectable()
export class BookingService {
  constructor(@Inject(BOOKING_STORE) private readonly store: BookingStore) {}

  async quote(request: BookingRequest): Promise<Quote> {
    const { tariff, kitRequest } = await this.prepare(request);
    const kit = await this.store.inventory.findKit(kitRequest);
    if (!kit) return { price: null, nearestFrom: await this.store.inventory.findNearestStart(kitRequest) };
    return { price: this.priceOf(request, kit, tariff), nearestFrom: null };
  }

  /** Резервує весь комплект на 15 хвилин. Повтор із тим самим ключем повертає ту саму бронь. */
  async hold(customer: Profile, request: BookingRequest, key: string): Promise<Booking> {
    const { tariff, kitRequest } = await this.prepare(request);
    const requestHash = hashOf(request);

    const bookingId = await this.store.transaction(async (tx) => {
      await tx.lockCustomer(customer.id);

      const previous = await tx.findByKey(customer.id, key);
      if (previous) {
        if (previous.requestHash !== requestHash) {
          throw new ConflictException('Цей ключ запиту вже використано для іншої броні');
        }
        return previous.bookingId;
      }

      if ((await tx.countActiveHolds(customer.id)) >= MAX_ACTIVE_HOLDS) {
        throw new ConflictException(
          `Одночасно можна мати не більше ${MAX_ACTIVE_HOLDS} резервів. Підтвердьте або скасуйте один із них.`,
        );
      }

      const kit = await tx.inventory.lockKit(kitRequest);
      if (!kit) return null;

      const price = this.priceOf(request, kit, tariff);
      const id = await tx.createHold({ customerId: customer.id, request, size: commonSize(kit), price, key, requestHash });
      await tx.inventory.allocate(id, kit, request.from, request.to);
      return id;
    });

    if (bookingId === null) {
      throw new ConflictException({
        statusCode: 409,
        message: 'Комплект щойно зайняли на ці дати',
        nearestFrom: await this.store.inventory.findNearestStart(kitRequest),
      });
    }
    return this.findOne(customer, bookingId);
  }

  /** Клієнт підтверджує резерв, далі бронь чекає на рішення менеджера. */
  async confirmHold(customer: Profile, id: number): Promise<Booking> {
    await this.changeStatus(customer, id, 'pending');
    return this.findOne(customer, id);
  }

  async setStatus(user: Profile, id: number, status: BookingStatus): Promise<Booking> {
    await this.changeStatus(user, id, status);
    return this.findOne(user, id);
  }

  findMine(customer: Profile): Promise<Booking[]> {
    return this.store.find({ customerId: customer.id });
  }

  async findOne(user: Profile, id: number): Promise<Booking> {
    const [booking] = await this.store.find({ id, customerId: hasRole(user.role, 'manager') ? undefined : user.id });
    if (!booking) throw new NotFoundException('Такої броні немає');
    return booking;
  }

  /** Повертає кількість знятих резервів. */
  async expireHolds(): Promise<number> {
    const ids = await this.store.findExpiredHolds();
    for (const id of ids) {
      await this.store.transaction(async (tx) => {
        // Поки ми дійшли до цієї броні, її могли обробити деінде.
        if ((await tx.lockBooking(id))?.status === 'expired') await this.apply(tx, id, 'expired', null);
      });
    }
    return ids.length;
  }

  private async changeStatus(user: Profile, id: number, status: BookingStatus): Promise<void> {
    await this.store.transaction(async (tx) => {
      const booking = await tx.lockBooking(id);
      // Чужа бронь виглядає як неіснуюча, щоб не розкривати номери.
      const isOwner = booking?.customerId === user.id;
      if (!booking || (!isOwner && !hasRole(user.role, 'manager'))) throw new NotFoundException('Такої броні немає');
      if (booking.status === status) return;
      if (booking.status === 'expired') {
        throw new ConflictException('Час резерву минув. Забронюйте костюм ще раз.');
      }
      const allowed =
        canChangeStatus(booking.status, status, user.role) ||
        (isOwner && canChangeStatus(booking.status, status, 'client'));
      if (!allowed) throw new ConflictException('Для цієї броні така дія недоступна');
      if (status === 'cancelled' && user.role === 'client' && booking.status === 'confirmed' && booking.startDate <= kyivDate()) {
        throw new ConflictException('У день видачі бронь скасовує лише менеджер. Зв’яжіться з прокатом.');
      }
      await this.apply(tx, id, status, user.id);
    });
  }

  private async apply(tx: BookingTransaction, id: number, status: BookingStatus, changedBy: string | null) {
    await tx.changeStatus(id, status, changedBy);
    if (releasesItems(status)) await tx.inventory.release(id);
  }

  /** Перевіряє склад замовлення й переводить його в запит до інвентаря. */
  private async prepare(request: BookingRequest): Promise<{ tariff: Tariff; kitRequest: KitRequest }> {
    const tariff = await this.store.findTariff(request.costumeId);
    if (!tariff) throw new NotFoundException('Такого костюма немає');
    if (!request.items) {
      if (request.extras.some((type) => !tariff.optionalTypes.includes(type))) {
        throw new BadRequestException('Такої додаткової деталі в комплекті немає');
      }
      return { tariff, kitRequest: request };
    }

    const types = await this.store.findItemTypes(request.items);
    const isWholeKit =
      types.length === request.items.length &&
      new Set(types).size === types.length &&
      tariff.requiredTypes.every((type) => types.includes(type)) &&
      types.every((type) => tariff.requiredTypes.includes(type) || tariff.optionalTypes.includes(type));
    if (!isWholeKit) throw new BadRequestException('Ці речі не складають комплект костюма');
    return {
      tariff,
      kitRequest: { ...request, extras: types.filter((type) => tariff.optionalTypes.includes(type)) },
    };
  }

  private priceOf(request: BookingRequest, kit: KitItem[], tariff: Tariff) {
    return calculatePrice({
      days: rentalDays(request.from, request.to),
      costumeDailyPrice: tariff.dailyPrice,
      surcharges: kit.map((item) => item.surcharge),
      extrasDailyPrices: kit.filter((item) => !item.isRequired).map((item) => item.dailyPrice),
      deposit: tariff.deposit,
      discounts: tariff.discounts,
    });
  }
}
