import {
  FABRIC_NAMES,
  FABRICS,
  garmentsFor,
  GARMENTS,
  hasFabric,
  MAX_TAILORING_PARTS,
  styleOf,
  stylesOf,
  TAILORING_COLORS,
  type Audience,
  type Fabric,
  type Garment,
  type TailoringPart,
  colorHex,
  colorNameOf,
  shadeOf,
} from '@alterwear/shared';
import { lazy, Suspense } from 'react';
import { colorLabel } from '@/entities/tailoring/tailoring';
import { ColorCurtain } from '@/shared/ui/color-curtain';
import { SelectField } from '@/shared/ui/field';

const CustomModel = lazy(() => import('@/widgets/showroom/custom-model'));
const size = 'h-[40svh] w-full sm:h-[60svh] xl:h-[68svh]';

/** Сукня вже має верх і низ, тому замінює сорочку та спідницю, і навпаки. */
const REPLACES: Partial<Record<Garment, Garment[]>> = { dress: ['shirt', 'skirt'], shirt: ['dress'], skirt: ['dress'] };
const START: Partial<Record<Garment, Omit<TailoringPart, 'garment'>>> = {
  headwear: { fabric: 'velvet', color: 'золотий' },
  mask: { fabric: 'satin', color: 'золотий' },
  wig: { fabric: 'cotton', color: 'коричневий' },
  footwear: { fabric: 'cotton', color: 'коричневий' },
  accessory: { fabric: 'satin', color: 'золотий' },
  shirt: { fabric: 'linen', color: 'білий' },
  trousers: { fabric: 'cotton', color: 'чорний' },
  cloak: { fabric: 'velvet', color: 'чорний' },
};

type Props = {
  audience: Audience;
  parts: TailoringPart[];
  error?: string | undefined;
  onChange: (parts: TailoringPart[]) => void;
};

/** Манекен і речі на ньому: елемент додають дотиком, а крій, тканину й колір вибирають нижче. */
export function PartsField({ audience, parts, error, onChange }: Props) {
  const change = (index: number, changes: Partial<TailoringPart>) =>
    onChange(parts.map((part, position) => (position === index ? { ...part, ...changes } : part)));
  const dye = (index: number, shade: string) => change(index, { shade, color: colorNameOf(shade) });
  const freeStyle = (garment: Garment) =>
    stylesOf(garment).find(([style]) => !parts.some((part) => part.garment === garment && styleOf(part) === style))?.[0];

  const toggle = (garment: Garment) => {
    // Аксесуарів може бути кілька, інших речей по одній.
    if (garment !== 'accessory' && parts.some((part) => part.garment === garment)) {
      onChange(parts.filter((part) => part.garment !== garment));
      return;
    }
    const kept = parts.filter((part) => !REPLACES[garment]?.includes(part.garment));
    onChange([...kept, { fabric: 'cotton', color: 'синій', ...START[garment], garment, style: freeStyle(garment) }]);
  };

  return (
    <div className="xl:grid xl:grid-cols-2 xl:items-start xl:gap-6">
      <div className="sticky top-[calc(var(--header)+0.25rem)] z-10 rounded-3xl shadow-xl xl:top-[calc(var(--header)+1rem)] xl:shadow-none">
        <Suspense fallback={<div className={`rounded-3xl bg-ground ${size}`} />}>
          <CustomModel audience={audience} parts={parts} className={size} />
        </Suspense>
      </div>
      <div className="mt-6 space-y-5 xl:mt-0">
        <div role="group" aria-label="Елементи костюма">
          <p className="mb-2 text-muted">Торкніться елемента, щоб одягнути його на манекен або зняти.</p>
          <div className="flex flex-wrap gap-2">
            {garmentsFor(audience).map((garment) => {
              const isWorn = parts.some((part) => part.garment === garment);
              const isFull = parts.length >= MAX_TAILORING_PARTS || !freeStyle(garment);
              const isAccessory = garment === 'accessory';
              return (
                <button
                  key={garment}
                  type="button"
                  aria-pressed={isAccessory ? undefined : isWorn}
                  disabled={isFull && (isAccessory || !isWorn)}
                  onClick={() => toggle(garment)}
                  className="min-h-11 chip px-4 disabled:opacity-40"
                >
                  {isAccessory && '+ '}
                  {GARMENTS[garment].label}
                </button>
              );
            })}
          </div>
        </div>
        {error && (
          <p role="alert" className="text-sm text-accent">
            {error}
          </p>
        )}
        <ul className="space-y-4">
          {parts.map((part, index) => {
            const { garment } = part;
            const { label } = GARMENTS[garment];
            const styles = stylesOf(garment);
            const isTaken = (style: string) =>
              parts.some((other, position) => position !== index && other.garment === garment && styleOf(other) === style);
            return (
              <li key={`${garment}-${index}`} className="panel p-4 sm:p-5">
                <div className="flex items-center justify-between gap-3">
                  <h3 className="font-sans text-lg font-semibold">{label}</h3>
                  <button
                    type="button"
                    aria-label={`Прибрати: ${label}`}
                    className="min-h-11 font-semibold text-accent hover:underline"
                    onClick={() => onChange(parts.filter((_, position) => position !== index))}
                  >
                    Прибрати
                  </button>
                </div>
                <div className="mt-2 grid gap-3 sm:grid-cols-2">
                  {styles.length > 1 && (
                    <SelectField label="Фасон" value={styleOf(part)} onChange={(style) => change(index, { style })}>
                      {styles.map(([style, name]) => (
                        <option key={style} value={style} disabled={isTaken(style)}>
                          {name}
                        </option>
                      ))}
                    </SelectField>
                  )}
                  {hasFabric(garment) && (
                    <SelectField
                      label="Тканина"
                      value={part.fabric}
                      onChange={(fabric) => change(index, { fabric: fabric as Fabric })}
                    >
                      {FABRIC_NAMES.map((name) => (
                        <option key={name} value={name}>
                          {FABRICS[name].label}
                        </option>
                      ))}
                    </SelectField>
                  )}
                </div>
                <fieldset className="mt-3">
                  <legend className="text-sm font-semibold">Колір: {colorLabel(part)}</legend>
                  <div className="-ml-1.5 flex flex-wrap">
                    {TAILORING_COLORS.map((color) => (
                      <button
                        key={color}
                        type="button"
                        title={color}
                        aria-label={color}
                        aria-pressed={!part.shade && part.color === color}
                        onClick={() => change(index, { color, shade: undefined })}
                        className="grid size-11 place-items-center rounded-full border-2 border-transparent transition hover:border-gold aria-pressed:border-accent"
                      >
                        <span className="size-7 rounded-full border border-ink/40" style={{ background: colorHex(color) }} />
                      </button>
                    ))}
                  </div>
                  <p className="mt-2 mb-3 text-sm text-muted">Або виберіть будь-який відтінок на тканині.</p>
                  <ColorCurtain
                    isPrecise
                    value={shadeOf(part)}
                    valueText={colorLabel(part)}
                    onDraft={(shade) => shade && dye(index, shade)}
                    onChange={(shade) => dye(index, shade)}
                  />
                </fieldset>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
