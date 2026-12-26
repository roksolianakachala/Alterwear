import { reviewRequestSchema, type Booking } from '@alterwear/shared';
import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import { Stars, StarPicker } from '@/entities/costume/rating';
import { api } from '@/shared/api/http';
import { useFormCheck } from '@/shared/lib/use-form-check';
import { Button } from '@/shared/ui/button';
import { TextArea } from '@/shared/ui/field';

const states = {
  pending: 'Дякуємо! Відгук з’явиться на сторінці костюма після перевірки.',
  published: 'Відгук опубліковано.',
  rejected: 'Відгук не пройшов перевірку. Ви можете його змінити.',
};

export function ReviewForm({ booking, onSaved }: { booking: Booking; onSaved: (booking: Booking) => void }) {
  const { review } = booking;
  const [isEditing, setIsEditing] = useState(review === null);
  const [rating, setRating] = useState(review?.rating ?? 0);
  const [text, setText] = useState(review?.text ?? '');
  const check = useFormCheck(reviewRequestSchema, { rating, text });
  const save = useMutation({
    mutationFn: () => api<Booking>(`/bookings/${booking.id}/review`, { method: 'PUT', body: { rating, text } }),
    onSuccess: (updated) => {
      setIsEditing(false);
      onSaved(updated);
    },
  });

  return (
    <section className="mt-6 panel p-5 sm:p-7">
      <h2 className="text-3xl">{review ? 'Ваш відгук' : 'Як вам костюм?'}</h2>
      {isEditing ? (
        <form
          className="mt-4 space-y-4"
          noValidate
          onSubmit={(event) => {
            if (check.submit(event)) save.mutate();
          }}
        >
          <StarPicker value={rating} error={check.errors.rating} onChange={setRating} />
          <TextArea
            label="Відгук, за бажанням"
            name="text"
            rows={4}
            maxLength={1000}
            placeholder="Як сидів костюм, що сподобалося"
            error={check.errors.text}
            value={text}
            onChange={setText}
          />
          {save.isError && (
            <p role="alert" className="text-accent">
              {save.error.message}
            </p>
          )}
          <Button type="submit" disabled={save.isPending}>
            Надіслати відгук
          </Button>
        </form>
      ) : (
        review && (
          <div className="mt-3">
            <Stars value={review.rating} />
            {review.text && <p className="mt-2 whitespace-pre-line">{review.text}</p>}
            <p role="status" className="mt-3 text-sm text-muted">
              {states[review.status]}
            </p>
            <button
              type="button"
              className="mt-1 min-h-11 font-semibold text-accent hover:underline"
              onClick={() => setIsEditing(true)}
            >
              Змінити
            </button>
          </div>
        )
      )}
    </section>
  );
}
