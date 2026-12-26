import type { CostumeDetails } from '@alterwear/shared';
import { lazy, Suspense, useState, type ReactNode } from 'react';
import { modelOf, usePictureOf } from '@/entities/costume/models';
import { NoPhoto } from '@/entities/costume/no-photo';

const CostumeModel = lazy(() => import('./costume-model'));

type Props = Pick<CostumeDetails, 'audience' | 'images' | 'modelUrl'> & {
  colors: ReadonlyMap<string, string>;
  onColor: (names: string[], color: string | undefined) => void;
};

/** Костюм у 3D і на фото. Перемикач з'являється, коли є з чого вибирати. */
export function CostumeGallery({ audience, images, modelUrl, colors, onColor }: Props) {
  const pictureOf = usePictureOf();
  const modelImage = images.find(({ url }) => modelOf(url));
  /** Завантажена адміністратором модель важливіша за готову. */
  const source = modelUrl ?? modelOf(modelImage?.url);
  const [selected, setSelected] = useState(source ? '3d' : images[0]?.url);
  const is3d = Boolean(source) && selected === '3d';
  const image = is3d ? (modelUrl ? undefined : modelImage) : images.find(({ url }) => url === selected);
  if (!image && !is3d) return <NoPhoto className="aspect-5/6 max-h-[78svh] w-full rounded-3xl" />;

  const picture = (
    <div
      className={`relative aspect-5/6 max-h-[78svh] w-full overflow-hidden rounded-3xl ${image && !modelOf(image.url) ? 'stage' : 'bg-ground'}`}
    >
      {image && (
        <img src={pictureOf(image.url)} alt={image.alt} className="absolute left-1/2 h-full max-w-none -translate-x-1/2" />
      )}
    </div>
  );
  return (
    <>
      {is3d && source ? (
        <Suspense fallback={picture}>
          <CostumeModel source={source} audience={audience} colors={colors} onColor={onColor}>
            {picture}
          </CostumeModel>
        </Suspense>
      ) : (
        picture
      )}
      {(source ? images.length > 0 : images.length > 1) && (
        <ul className="mt-4 flex flex-wrap gap-2" aria-label="Вигляд костюма">
          {source && (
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
