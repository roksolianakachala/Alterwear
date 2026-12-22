import { describe, expect, it } from 'vitest';
import { canChangeStatus } from '../src/modules/booking/domain/booking-status.js';
import { calculatePrice, DEFAULT_DISCOUNTS } from '../src/modules/booking/domain/pricing.js';

describe('ціна', () => {
  const price = (days: number) =>
    calculatePrice({ days, costumeDailyPrice: 65000, extrasDailyPrices: [8000], deposit: 250000, discounts: DEFAULT_DISCOUNTS });

  it('не має знижки за одну-дві доби', () => {
    expect(price(2)).toEqual({
      days: 2, costume: 130000, surcharge: 0, extras: 16000, discountPercent: 0, discount: 0, total: 146000, deposit: 250000,
    });
  });

  it('дає знижку за тривалість, але не зменшує заставу', () => {
    expect([3, 4, 5, 6, 7, 14].map((days) => price(days).discountPercent)).toEqual([5, 5, 10, 10, 15, 15]);
    expect(price(3)).toMatchObject({ discount: 10950, total: 208050, deposit: 250000 });
  });

  it('округлює до цілої копійки', () => {
    const { discount, total } = calculatePrice({ days: 3, costumeDailyPrice: 101, extrasDailyPrices: [], deposit: 0, discounts: DEFAULT_DISCOUNTS });
    expect([discount, total]).toEqual([15, 288]);
  });
});

describe('переходи статусів', () => {
  it('не дає пропустити крок або діяти замість іншої ролі', () => {
    expect(canChangeStatus('hold', 'confirmed', 'system')).toBe(true);
    expect(canChangeStatus('hold', 'confirmed', 'client')).toBe(false);
    expect(canChangeStatus('pending', 'confirmed', 'client')).toBe(false);
    expect(canChangeStatus('pending', 'confirmed', 'manager')).toBe(true);
    expect(canChangeStatus('pending', 'issued', 'manager')).toBe(false);
    expect(canChangeStatus('issued', 'cancelled', 'client')).toBe(false);
    expect(canChangeStatus('expired', 'pending', 'client')).toBe(false);
  });
});
