import { createHash } from 'node:crypto';
import { BadRequestException, ConflictException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { AUDIENCES, hasRole, kyivDate, rentalDays, SIZES, slotClashes, type Booking, type BookingRequest, type BookingStatus, type Price, type Profile, type Quote, type RentalRules } from '@alterwear/shared';
import type { KitItem, KitRequest } from '../../inventory/application/inventory-reservation.port.js';
import { PROBLEM_TEXTS } from '../../compatibility/replacements.js';
import { confirmationPolicy } from '../../rules/domain/policies.js';
import { evaluate } from '../../rules/domain/rule-engine.js';
import { checkPeriod } from '../../rules/rules.store.js';
import { canChangeStatus, releasesItems } from '../domain/booking-status.js';
import { calculateMixPrice, calculatePrice } from '../domain/pricing.js';
import { BOOKING_STORE, type BookingState, type BookingStore, type BookingTransaction, type StatusChange, type Tariff } from './booking.ports.js';

const sorted = (ids: number[] = []) => [...ids].sort((a, b) => a - b);

const hashOf = ({ costumeId, lookName, size, from, to, extras, items }: BookingRequest) =>
  createHash('sha256')
    .update(JSON.stringify([costumeId ?? lookName, size, from, to, sorted(extras), sorted(items)]))
    .digest('hex');

/** Розмір комплекту, якщо він один. Речі без розміру не враховуються. */
function commonSize(kit: KitItem[]) {
  const sizes = SIZES.filter((size) => kit.some((item) => item.size === size));
  return sizes.length === 1 ? sizes[0]! : null;
}

type Prepared = { kitRequest: KitRequest; rules: RentalRules; priceOf: (kit: KitItem[]) => Price };

@Injectable()
export class BookingService {
  constructor(@Inject(BOOKING_STORE) private readonly store: BookingStore) {}

  async quote(request: BookingRequest): Promise<Quote> {
    const { priceOf, kitRequest } = await this.prepare(request);
    const kit = await this.store.inventory.findKit(kitRequest);
    if (!kit) return { price: null, nearestFrom: await this.store.inventory.findNearestStart(kitRequest) };
    return { price: priceOf(kit), nearestFrom: null };
  }

  /** Резервує весь комплект на час, який задають правила прокату. Повтор із тим самим ключем повертає ту саму бронь. */
  async hold(customer: Profile, request: BookingRequest, key: string): Promise<Booking> {
    const { priceOf, kitRequest, rules } = await this.prepare(request);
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

      if ((await tx.countActiveHolds(customer.id)) >= rules.maxActiveHolds) {
        throw new ConflictException(
          `Одночасно можна мати не більше ${rules.maxActiveHolds} резервів. Підтвердьте або скасуйте один із них.`,
        );
      }

      const kit = await tx.inventory.lockKit(kitRequest);
      if (!kit) return null;

      const price = priceOf(kit);
      const id = await tx.createHold({ customerId: customer.id, request, size: commonSize(kit), price, rules, key, requestHash });
      // Готовий костюм має спільну ціну, а у власному образі кожна річ має свою.
      const items = request.costumeId === undefined ? kit : kit.map((item) => ({ id: item.id }));
      await tx.inventory.allocate(id, items, request.from, request.to);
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

  /**
   * Клієнт підтверджує резерв, а рішення ухвалює система: в одній транзакції ще раз
   * перевіряє строк, кожну річ, сумісність і вартість. Повтор нічого не змінює.
   */
  async confirmHold(customer: Profile, id: number): Promise<Booking> {
    await this.store.transaction(async (tx) => {
      const booking = await tx.lockBooking(id);
      if (booking?.customerId !== customer.id) throw new NotFoundException('Такої броні немає');
      if (booking.status === 'confirmed' || booking.status === 'pending') return;
      if (booking.status === 'expired') throw new ConflictException('Час резерву минув. Забронюйте костюм ще раз.');
      if (booking.status !== 'hold') throw new ConflictException('Для цієї броні така дія недоступна');
      await this.decide(tx, booking);
    });
    return this.findOne(customer, id);
  }

  /** Ще раз перевіряє броні, які чекають на рішення: причина могла зникнути. */
  async recheckPending(id: number): Promise<void> {
    await this.store.transaction(async (tx) => {
      const booking = await tx.lockBooking(id);
      if (booking?.status === 'pending') await this.decide(tx, booking);
    });
  }

  findPending(): Promise<number[]> {
    return this.store.findPending();
  }

  /** Підтверджує бронь, просить клієнта про згоду на заміну, передає працівнику або відмовляє. */
  private async decide(tx: BookingTransaction, booking: BookingState): Promise<void> {
    const { id, startDate, endDate } = booking;
    const isNew = booking.status === 'hold';
    const rules = await tx.rules();
    let kit = await tx.lockKitState(id);

    // Річ могла піти в ремонт, поки діяв резерв. Спершу пробуємо замінити її.
    let isHandedOver = false;
    const broken = kit.items.filter((item) => item.problem !== null);
    if (broken.length > 0 && endDate >= kyivDate()) {
      const outcomes = [];
      for (const item of broken) outcomes.push(await tx.replaceItem(id, item, item.problem!, rules));
      isHandedOver = outcomes.includes('failed');
      if (outcomes.includes('proposed') && !isHandedOver) return;
      kit = await tx.lockKitState(id);
    }

    const { verdict, checks, reasons } = evaluate(confirmationPolicy, {
      ...kit,
      items: kit.items.map((item) => ({ ...item, problem: item.problem && (PROBLEM_TEXTS[item.problem] ?? 'зайнята') })),
      rules,
      today: kyivDate(),
      startDate,
      endDate,
      isNew,
    });
    if (verdict === 'accept') {
      await this.apply(tx, id, 'confirmed', { changedBy: null });
      await tx.recordDecision(id, 'підтверджено автоматично', checks);
      return;
    }
    // Помилка скасовує всю транзакцію: резерв діє далі, а клієнт бачить причини.
    if (verdict === 'refuse' && isNew) {
      throw new ConflictException({ statusCode: 409, message: 'Підтвердити бронь не вийшло', reasons });
    }
    if (isNew) await this.apply(tx, id, 'pending', { changedBy: null, reason: reasons.join('. ') });
    if (!isHandedOver) await tx.requestReview(id, reasons.join('. '), checks);
  }

  async setStatus(user: Profile, id: number, status: BookingStatus, reason = ''): Promise<Booking> {
    await this.changeStatus(user, id, status, reason);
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
        if ((await tx.lockBooking(id))?.status !== 'expired') return;
        await this.apply(tx, id, 'expired', { changedBy: null });
        await tx.recordDecision(id, 'час резерву минув, речі знову вільні', []);
      });
    }
    return ids.length;
  }

  private async changeStatus(user: Profile, id: number, status: BookingStatus, reason: string): Promise<void> {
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
      if (!isOwner && status !== 'confirmed' && !/\p{L}{2}/u.test(reason)) {
        throw new BadRequestException('Поясніть клієнтові причину');
      }
      // Плату за пізнє скасування бере лише правило для клієнта. Прокат скасовує без плати.
      const cancelFee = isOwner && status === 'cancelled' ? booking.cancelFee : 0;
      await this.apply(tx, id, status, { changedBy: user.id, reason, cancelFee });
    });
  }

  /** Закриває бронь, за якою клієнт не прийшов до кінця строку. */
  async closeNoShow(id: number): Promise<void> {
    await this.store.transaction(async (tx) => {
      const booking = await tx.lockBooking(id);
      if (!booking || !['pending', 'confirmed'].includes(booking.status) || booking.endDate >= kyivDate()) return;
      const reason = booking.status === 'pending' ? 'Строк оренди минув' : 'Костюм не забрали до кінця строку оренди';
      await this.apply(tx, id, 'cancelled', { changedBy: null, reason, cancelFee: booking.cancelFee });
      await tx.recordDecision(id, 'закрито автоматично', [{ text: reason, passed: false }]);
    });
  }

  private async apply(tx: BookingTransaction, id: number, status: BookingStatus, change: StatusChange) {
    await tx.changeStatus(id, status, change);
    if (releasesItems(status)) await tx.inventory.release(id);
  }

  /** Перевіряє склад замовлення й переводить його в запит до інвентаря. */
  private async prepare(request: BookingRequest): Promise<Prepared> {
    const rules = await this.store.rules();
    checkPeriod(rules, request.from, request.to);
    if (request.costumeId === undefined) {
      await this.checkMix(request.items ?? []);
      const discounts = await this.store.findDiscounts();
      const days = rentalDays(request.from, request.to);
      return { kitRequest: request, rules, priceOf: (items) => calculateMixPrice({ days, items, discounts }) };
    }
    const tariff = await this.store.findTariff(request.costumeId);
    if (!tariff) throw new NotFoundException('Такого костюма немає');
    if (!request.items) {
      if (request.extras.some((type) => !tariff.optionalTypes.includes(type))) {
        throw new BadRequestException('Такої додаткової деталі в комплекті немає');
      }
      return { kitRequest: request, rules, priceOf: (kit) => this.priceOf(request, kit, tariff) };
    }

    const types = await this.store.findItemTypes(request.items);
    const isWholeKit =
      types.length === request.items.length &&
      new Set(types).size === types.length &&
      tariff.requiredTypes.every((type) => types.includes(type)) &&
      types.every((type) => tariff.requiredTypes.includes(type) || tariff.optionalTypes.includes(type));
    if (!isWholeKit) throw new BadRequestException('Ці речі не складають комплект костюма');
    return {
      rules,
      priceOf: (kit) => this.priceOf(request, kit, tariff),
      kitRequest: { ...request, extras: types.filter((type) => tariff.optionalTypes.includes(type)) },
    };
  }

  /** Речі власного образу можуть бути з різних костюмів, але мають підходити одній людині й не займати одне місце. */
  private async checkMix(ids: number[]): Promise<void> {
    const items = await this.store.findMixItems(ids);
    if (items.length !== ids.length) throw new BadRequestException('Цих речей немає в прокаті');
    const worn = items.map(({ name, slot }) => {
      if (!slot) throw new BadRequestException(`«${name}» здаємо лише з готовим костюмом`);
      return { name, slot };
    });
    const [clash] = slotClashes(worn);
    if (clash) throw new BadRequestException(clash);
    if (!AUDIENCES.some((audience) => items.every(({ audiences }) => audiences.includes(audience)))) {
      throw new BadRequestException('В одному образі не поєднуємо дорослі й дитячі речі');
    }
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
