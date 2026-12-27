import { addDays, kyivDate, rentalDays, type RentalRules } from '@alterwear/shared';

/** Дні, які не можна вибрати за правилами прокату, навіть якщо речі вільні. */
export function isClosed(day: string, rules: RentalRules, start?: string): boolean {
  const today = kyivDate();
  if (day < today) return true;
  if (!start || day < start) return day > addDays(today, rules.horizonDays);
  const days = rentalDays(start, day);
  return days < rules.minRentalDays || days > rules.maxRentalDays;
}
