import type { Audience, TailoringPart } from '@alterwear/shared';
import { lazy, Suspense } from 'react';

const CustomModel = lazy(() => import('./custom-model'));
const size = 'h-[60svh] max-h-160 w-full';

/** Манекен із заявки: клієнт і майстер бачать той самий образ. */
export const OrderModel = ({ audience, parts }: { audience: Audience; parts: TailoringPart[] }) => (
  <>
    <Suspense fallback={<div className={`rounded-3xl bg-ground ${size}`} />}>
      <CustomModel audience={audience} parts={parts} className={size} />
    </Suspense>
    <p className="mt-2 text-sm text-muted">Манекен показує задум. Точний крій залежить від опису, фото й примірки.</p>
  </>
);
