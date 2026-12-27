import type { Audience } from '@alterwear/shared';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { currentTheme, useTheme } from '@/shared/lib/theme';
import { cutting } from './mannequin';
import { ModelViewer } from './model-viewer';
import { itemNames, loadModel, NONE, withColors, type Look, type Model } from './models';
import { createStage, type Stage } from './stage';
import { Swatches } from './swatches';

type Props = {
  /** Назва готової моделі або адреса завантаженого файлу. */
  source: string;
  audience: Audience;
  /** Кольори речей ззовні, наприклад із конструктора. */
  colors?: ReadonlyMap<string, string>;
  /** Гість перефарбував річ. Порожньо, коли зняв її. Без цього кнопок кольору біля моделі з кольорами ззовні немає. */
  onColor?: (names: string[], color: string | undefined) => void;
  children: ReactNode;
};

/** Жива модель костюма: її можна крутити, наближати й перефарбовувати. children це знімок, поки модель готується. */
export default function CostumeModel({ source, audience, colors, onColor, children }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const stage = useRef<Stage<Look>>(null);
  const [model, setModel] = useState<Model>();
  const [ownLook, setLook] = useState<Look>();
  const look = model && (colors ? withColors(model, colors) : (ownLook ?? model.look));
  const lookKey = JSON.stringify(look);
  const [zoom, setZoom] = useState(0);
  const theme = useTheme();
  const [isReady, setIsReady] = useState(false);

  useEffect(() => {
    let isGone = false;
    // Без зв'язку модель не завантажиться, тоді лишається знімок.
    loadModel(source).then(
      (loaded) => !isGone && setModel(loaded),
      () => {},
    );
    return () => {
      isGone = true;
    };
  }, [source]);

  useEffect(() => {
    const element = canvas.current;
    if (!element || !model) return;
    const isStill = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let created: Stage<Look>;
    try {
      created = createStage(element, cutting(audience, model.create), {
        // Завантажений файл уже має власні пропорції.
        figure: source.startsWith('/') ? 'adult' : audience,
        isStill,
        theme: currentTheme(),
        view: 'viewer',
        onReady: () => setIsReady(true),
      });
    } catch {
      // Немає WebGL: лишається знімок костюма.
      return;
    }
    stage.current = created;
    return () => {
      created.dispose();
      stage.current = null;
    };
  }, [model, source, audience]);

  useEffect(() => {
    if (lookKey) stage.current?.setLook(JSON.parse(lookKey) as Look);
  }, [lookKey, model]);
  useEffect(() => stage.current?.setZoom(zoom), [zoom]);
  useEffect(() => stage.current?.setTheme(theme), [theme]);

  return (
    <div inert={!isReady}>
      <ModelViewer
        canvas={canvas}
        label="Об'ємна модель костюма"
        isReady={isReady}
        zoom={zoom}
        onZoom={setZoom}
        onTurn={(angle) => stage.current?.turn(angle)}
      >
        {children}
      </ModelViewer>
      {(!colors || onColor) && look && (
        <div className="mt-3 flex flex-wrap gap-x-7 gap-y-2">
          {Object.entries(model.parts).map(([part, { label, options }]) => (
            <Swatches
              key={part}
              label={label}
              options={options}
              value={look[part] ?? ''}
              onChange={(color) =>
                onColor
                  ? onColor(itemNames(model.parts[part]!), color === NONE ? undefined : color)
                  : setLook({ ...look, [part]: color })
              }
            />
          ))}
        </div>
      )}
    </div>
  );
}
