import type { Booking } from '@alterwear/shared';
import { formatPrice, plural } from '@/shared/lib/format';

/** Умови, з якими клієнт погодився під час бронювання. */
export function cancelTermsText(terms: Booking['cancelTerms']): string {
  if (!terms || terms.latePercent === 0 || terms.freeDays === 0) return 'Скасувати бронь можна безкоштовно.';
  const deadline =
    terms.freeDays === 1 ? 'до дня видачі' : `щонайменше за ${plural(terms.freeDays, 'день', 'дні', 'днів')} до видачі`;
  return `Скасувати безкоштовно можна ${deadline}, пізніше це коштує ${terms.latePercent}% ціни оренди.`;
}

export const cancelQuestion = (fee: number) =>
  fee > 0
    ? `Скасувати бронь? Безкоштовний строк минув, скасування коштує ${formatPrice(fee)}.`
    : 'Скасувати бронь безкоштовно? Дати одразу стануть вільними для інших.';
