import type { Audience, TailoringPart } from '@alterwear/shared';
import { cutting } from './mannequin';
import { ModelViewer } from './model-viewer';
import { createCustom, type Wear } from './outfits/custom';
import { useFitting } from './use-fitting';

type Props = { audience: Audience; parts: TailoringPart[]; className: string };

const sew = (cut: string, audience: Audience) => cutting(audience, () => createCustom(JSON.parse(cut) as Wear[]));

/** Манекен у речах, які вибрав клієнт. Колір змінюється одразу, а для іншого крою тканина лягає наново. */
export default function CustomModel({ audience, parts, className }: Props) {
  const { state, viewer } = useFitting({
    audience,
    cut: JSON.stringify(parts.map(({ garment, style, fabric }) => ({ garment, style, fabric }))),
    colors: parts.map(({ color, shade }) => shade ?? color),
    sew,
  });
  return (
    <ModelViewer {...viewer} label="Манекен у вибраних речах" isReady={state === 'ready'}>
      <div className={`grid place-items-center rounded-3xl bg-ground p-6 text-center text-muted ${className}`}>
        {state === 'failed' ? 'Цей браузер не показує 3D, але річ за річчю образ можна скласти нижче.' : 'Одягаємо манекен…'}
      </div>
    </ModelViewer>
  );
}
