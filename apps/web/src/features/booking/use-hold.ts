import type { Booking, BookingRequest, FamilyBooking, FamilyBookingRequest } from '@alterwear/shared';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useRef } from 'react';
import { useNavigate } from 'react-router';
import { api, ApiError } from '@/shared/api/http';

type BookingInput = Pick<BookingRequest, 'from' | 'to'> & Partial<BookingRequest>;

/** Резервує комплект і відкриває сторінку броні. */
export const useHold = () => useReserve<BookingInput, Booking>('/bookings', ({ id }) => `/bookings/${id}`);

/** Резервує костюми для всієї родини: або всім, або нікому. */
export const useFamilyHold = () =>
  useReserve<FamilyBookingRequest, FamilyBooking>('/family-bookings', ({ id }) => `/bookings/family/${id}`);

function useReserve<Input, Result>(path: string, pageOf: (result: Result) => string) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const attempt = useRef({ requestJson: '', key: '' });

  return useMutation({
    mutationFn: (body: Input) => {
      // Новий ключ лише для нового вибору. Повторне натискання надсилає той самий.
      const requestJson = JSON.stringify(body);
      if (attempt.current.requestJson !== requestJson) attempt.current = { requestJson, key: crypto.randomUUID() };
      return api<Result>(path, { method: 'POST', body, headers: { 'Idempotency-Key': attempt.current.key } });
    },
    // Якщо сервер на мить недоступний, пробуємо ще. Ключ той самий, тому друга бронь не з'явиться.
    retry: (count, error) => count < 3 && error instanceof ApiError && (error.status === 0 || error.status >= 500),
    retryDelay: (count) => 1000 * 2 ** count,
    onSuccess: (result) => navigate(pageOf(result)),
    onError: (error) => {
      if (error instanceof ApiError && error.status === 409) {
        for (const queryKey of [['availability'], ['look'], ['matching']]) void queryClient.invalidateQueries({ queryKey });
      }
    },
  });
}
