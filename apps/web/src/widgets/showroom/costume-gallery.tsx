import type { CostumeDetails } from '@alterwear/shared';
import { lazy, Suspense, useState, type ReactNode } from 'react';
import { modelOf, pictureOf } from '@/entities/costume/models';

const CostumeModel = lazy(() => import('./costume-model'));

/** Костюм у 3D і на фото. Перемикач з'являється, коли є з чого вибирати. */
export function CostumeGallery({ images }: { images: CostumeDetails['images'] }) {
  const modelImage = images.find(({ url }) => modelOf(url));
  const [selected, setSelected] = useState(modelImage ? '3d' : images[0]?.url);
  const model = selected === '3d' ? modelOf(modelImage?.url) : undefined;
  const image = model ? modelImage : images.find(({ url }) => url === selected);
  if (!image) return null;

  const picture = (
    <div
      className={`relative aspect-5/6 max-h-[78svh] w-full overflow-hidden rounded-3xl ${modelOf(image.url) ? 'bg-ground' : 'stage'}`}
    >
      <img src={pictureOf(image.url)} alt={image.alt} className="absolute left-1/2 h-full max-w-none -translate-x-1/2" />
    </div>
  );
  return (
    <>
      {model ? (
        <Suspense fallback={picture}>
          <CostumeModel name={model}>{picture}</CostumeModel>
        </Suspense>
      ) : (
        picture
      )}
      {(modelImage || images.length > 1) && (
        <ul className="mt-4 flex flex-wrap gap-2" aria-label="Вигляд костюма">
          {modelImage && (
            <li>
              <ViewButton isSelected={selected === '3d'} label="3D-модель" onClick={() => setSelected('3d')}>
                <span className="font-bold">3D</span>
              </ViewButton>
            </li>
          )}
          {images.map(({ url }, index) => (
            <li key={url}>
              <ViewButton isSelected={selected === url} label={`Фото ${index + 1}`} onClick={() => setSelected(url)}>
                <img src={pictureOf(url)} alt="" className="size-full object-cover" />
              </ViewButton>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

type ViewButtonProps = { isSelected: boolean; label: string; onClick: () => void; children: ReactNode };

const ViewButton = ({ isSelected, label, onClick, children }: ViewButtonProps) => (
  <button
    type="button"
    aria-label={label}
    aria-pressed={isSelected}
    onClick={onClick}
    className="stage grid h-18 w-15 place-items-center overflow-hidden rounded-xl border-2 border-transparent transition hover:border-line aria-pressed:border-accent"
  >
    {children}
  </button>
);
