import type { Booking, BookingRequest } from '@alterwear/shared';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useRef } from 'react';
import { useNavigate } from 'react-router';
import { api, ApiError } from '@/shared/api/http';

type BookingInput = Pick<BookingRequest, 'costumeId' | 'from' | 'to'> & Partial<BookingRequest>;

/** Резервує комплект і відкриває сторінку броні. */
export function useHold() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const attempt = useRef({ requestJson: '', key: '' });

  return useMutation({
    mutationFn: (body: BookingInput) => {
      // Новий ключ лише для нового вибору. Повторне натискання надсилає той самий.
      const requestJson = JSON.stringify(body);
      if (attempt.current.requestJson !== requestJson) attempt.current = { requestJson, key: crypto.randomUUID() };
      return api<Booking>('/bookings', { method: 'POST', body, headers: { 'Idempotency-Key': attempt.current.key } });
    },
    // Якщо сервер на мить недоступний, пробуємо ще. Ключ той самий, тому друга бронь не з'явиться.
    retry: (count, error) => count < 3 && error instanceof ApiError && (error.status === 0 || error.status >= 500),
    retryDelay: (count) => 1000 * 2 ** count,
    onSuccess: (booking) => navigate(`/bookings/${booking.id}`),
    onError: (error) => {
      if (error instanceof ApiError && error.status === 409) {
        for (const queryKey of [['availability'], ['quote'], ['matching']]) void queryClient.invalidateQueries({ queryKey });
      }
    },
  });
}
