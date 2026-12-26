import { createHash } from 'node:crypto';
import { BadRequestException, ConflictException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { AUDIENCES, hasRole, kyivDate, rentalDays, SIZES, slotClashes, type Booking, type BookingRequest, type BookingStatus, type FamilyBooking, type FamilyBookingRequest, type Price, type Profile, type Quote, type RentalRules } from '@alterwear/shared';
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

      await this.checkHoldLimit(tx, customer, rules);

      const kit = await tx.inventory.lockKit(kitRequest);
      if (!kit) return null;

      const price = priceOf(kit);
      const id = await tx.createHold({ customerId: customer.id, request, size: commonSize(kit), price, rules, idempotency: { key, requestHash } });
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
   * Резервує костюми для всієї родини: або всім, або нікому. Кожна людина має власну бронь,
   * тому видача, повернення, заміни й каса працюють так само, як для одного костюма.
   */
  async holdFamily(customer: Profile, request: FamilyBookingRequest, key: string): Promise<FamilyBooking> {
    const { setId, from, to, members } = request;
    const set = await this.store.findFamilySet(setId);
    if (!set) throw new NotFoundException('Такої сімейної теми немає');
    if (members.some(({ costumeId }) => !set.costumeIds.includes(costumeId))) {
      throw new BadRequestException('Цей костюм не входить до сімейної теми');
    }
    const requests = members.map(({ costumeId, items }) => ({ costumeId, items, from, to, extras: [] }));
    const prepared = await Promise.all(requests.map((member) => this.prepare(member)));
    const { rules } = prepared[0]!;
    const requestHash = createHash('sha256').update(JSON.stringify([setId, requests.map(hashOf)])).digest('hex');
    const everything: KitRequest = { items: members.flatMap(({ items }) => items), from, to, extras: [] };

    const bookingId = await this.store.transaction(async (tx) => {
      await tx.lockCustomer(customer.id);
      const previous = await tx.findByKey(customer.id, key);
      if (previous) {
        if (previous.requestHash !== requestHash) {
          throw new ConflictException('Цей ключ запиту вже використано для іншої броні');
        }
        return previous.bookingId;
      }
      await this.checkHoldLimit(tx, customer, rules);

      // Спершу блокуємо речі всієї родини разом, тоді розкладаємо їх на комплекти.
      if (!(await tx.inventory.lockKit(everything))) return null;
      const familyId = await tx.createFamily(customer.id, set.title);
      let first: number | null = null;
      for (const [index, { kitRequest, priceOf }] of prepared.entries()) {
        const kit = await tx.inventory.findKit(kitRequest);
        if (!kit) throw new ConflictException('Один із костюмів щойно зайняли на ці дати');
        const id = await tx.createHold({
          customerId: customer.id,
          request: requests[index]!,
          size: commonSize(kit),
          price: priceOf(kit),
          rules,
          familyId,
          idempotency: index === 0 ? { key, requestHash } : undefined,
        });
        await tx.inventory.allocate(id, kit.map((item) => ({ id: item.id })), from, to);
        first ??= id;
      }
      return first;
    });
    if (bookingId === null) throw new ConflictException('Один із костюмів щойно зайняли на ці дати');
    const { family } = await this.findOne(customer, bookingId);
    return this.findFamily(customer, family!.id);
  }

  async findFamily(user: Profile, id: number): Promise<FamilyBooking> {
    const customerId = hasRole(user.role, 'manager') ? undefined : user.id;
    const family = await this.store.findFamily({ id, customerId });
    if (!family) throw new NotFoundException('Такого сімейного замовлення немає');
    const bookings = await this.store.find({ familyId: id });
    return { ...family, bookings: bookings.sort((a, b) => a.id - b.id) };
  }

  async confirmFamily(customer: Profile, id: number): Promise<FamilyBooking> {
    const { bookings } = await this.findOwnFamily(customer, id);
    const waiting = bookings.find(({ status }) => status === 'hold' || status === 'expired');
    if (waiting) await this.confirmHold(customer, waiting.id);
    return this.findFamily(customer, id);
  }

  /** Скасовує всі костюми родини, які ще не видано. */
  async cancelFamily(customer: Profile, id: number): Promise<FamilyBooking> {
    const { bookings } = await this.findOwnFamily(customer, id);
    await this.store.transaction(async (tx) => {
      let count = 0;
      for (const { id: bookingId } of bookings) {
        const booking = await tx.lockBooking(bookingId);
        if (!booking || !canChangeStatus(booking.status, 'cancelled', 'client')) continue;
        await this.apply(tx, bookingId, 'cancelled', { changedBy: customer.id, cancelFee: booking.cancelFee });
        count += 1;
      }
      if (count === 0) throw new ConflictException('Скасувати вже нічого: костюми видано або броні закрито');
    });
    return this.findFamily(customer, id);
  }

  private async findOwnFamily(customer: Profile, id: number): Promise<FamilyBooking> {
    if (!(await this.store.findFamily({ id, customerId: customer.id }))) {
      throw new NotFoundException('Такого сімейного замовлення немає');
    }
    return this.findFamily(customer, id);
  }

  private async checkHoldLimit(tx: BookingTransaction, customer: Profile, rules: RentalRules): Promise<void> {
    if ((await tx.countActiveHolds(customer.id)) >= rules.maxActiveHolds) {
      throw new ConflictException(
        `Одночасно можна мати не більше ${rules.maxActiveHolds} резервів. Підтвердьте або скасуйте один із них.`,
      );
    }
  }

  /**
   * Клієнт підтверджує резерв, а рішення ухвалює система: в одній транзакції ще раз
   * перевіряє строк, кожну річ, сумісність і вартість. Повтор нічого не змінює.
   */
  async confirmHold(customer: Profile, id: number): Promise<Booking> {
    await this.store.transaction(async (tx) => {
      // Сімейне замовлення підтверджуємо цілком: усі броні блокуємо в порядку номерів.
      const relatives = await tx.findRelatives(id);
      const states: BookingState[] = [];
      for (const relative of relatives.length > 0 ? relatives : [id]) {
        const state = await tx.lockBooking(relative);
        if (state) states.push(state);
      }
      const booking = states.find((state) => state.id === id);
      if (booking?.customerId !== customer.id) throw new NotFoundException('Такої броні немає');
      if (booking.status === 'confirmed' || booking.status === 'pending') return;
      const waiting = states.filter(({ status }) => status === 'hold');
      if (booking.status === 'expired' || (waiting.length > 0 && states.some(({ status }) => status === 'expired'))) {
        throw new ConflictException('Час резерву минув. Забронюйте костюм ще раз.');
      }
      if (booking.status !== 'hold') throw new ConflictException('Для цієї броні така дія недоступна');
      if (waiting.length > 1) await tx.lockItemsOf(waiting.map((state) => state.id));
      for (const state of waiting) await this.decide(tx, state);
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
