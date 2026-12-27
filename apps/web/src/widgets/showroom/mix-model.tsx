import type { Audience } from '@alterwear/shared';
import type { ModelName } from '@/entities/costume/models';
import { cutting } from './mannequin';
import { ModelViewer } from './model-viewer';
import { loadModel } from './models';
import { createMix, sourceOf, type Worn } from './outfits/mix';
import { useFitting } from './use-fitting';

type Props = { audience: Audience; parts: (Worn & { color: string })[]; className: string };

async function sew(cut: string, audience: Audience) {
  const parts = JSON.parse(cut) as Worn[];
  const sources = [...new Set(parts.flatMap(({ slug }) => sourceOf(slug)?.[0] ?? []))];
  const models = await Promise.all(sources.map(async (source) => [source, await loadModel(source)] as const));
  return cutting(audience, () => createMix(parts, new Map<ModelName, (typeof models)[number][1]>(models)));
}

/** Манекен у речах із різних костюмів. */
export default function MixModel({ audience, parts, className }: Props) {
  const { state, viewer } = useFitting({
    audience,
    cut: JSON.stringify(parts.map(({ slug, name }) => ({ slug, name }))),
    colors: parts.map(({ color }) => color),
    sew,
  });
  return (
    <ModelViewer {...viewer} label="Манекен у вибраних речах" isReady={state === 'ready'}>
      <div className={`grid place-items-center rounded-3xl bg-ground p-6 text-center text-muted ${className}`}>
        {state === 'failed' ? 'Манекен зараз не показується, але образ можна скласти й без нього.' : 'Одягаємо манекен…'}
      </div>
    </ModelViewer>
  );
}
