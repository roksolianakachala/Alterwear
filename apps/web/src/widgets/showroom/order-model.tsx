import type { TailoringPart } from '@alterwear/shared';
import { lazy, Suspense } from 'react';

const CustomModel = lazy(() => import('./custom-model'));
const size = 'h-[60svh] max-h-160 w-full';

/** Манекен із заявки: клієнт і майстер бачать той самий образ. */
export const OrderModel = ({ parts }: { parts: TailoringPart[] }) => (
  <>
    <Suspense fallback={<div data-theme="dark" className={`rounded-3xl bg-ground ${size}`} />}>
      <CustomModel parts={parts} className={size} />
    </Suspense>
    <p className="mt-2 text-sm text-muted">Манекен показує задум. Точний крій залежить від опису, фото й примірки.</p>
  </>
);
