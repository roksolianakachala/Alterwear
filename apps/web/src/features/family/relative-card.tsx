import type { FamilyCheck, LookChoice } from '@alterwear/shared';
import { usePictureOf } from '@/entities/costume/models';
import { NoPhoto } from '@/entities/costume/no-photo';
import { SizeChips } from '@/entities/costume/size-chips';
import type { SetCostume } from '@/entities/family/families';
import { PartPicker } from '@/features/booking/part-picker';
import { formatPrice } from '@/shared/lib/format';
import { keepSize, type Relative } from './use-family';

type Props = {
  relative: Relative;
  costumes: SetCostume[];
  /** Стан і ціна від сервера. Порожньо, поки не всі розміри вибрано. */
  check: FamilyCheck['members'][number] | undefined;
  onChange: (changes: Partial<Relative>) => void;
  /** Порожньо, коли в родині лишилося двоє. */
  onRemove?: () => void;
};

/** Одна людина з родини: костюм із теми, розмір і кольори. */
export function RelativeCard({ relative, costumes, check, onChange, onRemove }: Props) {
  const pictureOf = usePictureOf();
  const { label, costume, size, choices } = relative;
  // Питаємо лише про те, з чого справді можна вибрати.
  const parts = check?.parts.filter(({ isRequired, options }) => !isRequired || options.length > 1) ?? [];
  const colorOf = (componentId: number) =>
    (choices.find((choice) => choice.componentId === componentId) ?? check?.choices?.find((c) => c.componentId === componentId))
      ?.color;
  const pickColor = (componentId: number, color: string | undefined) => {
    const others = choices.filter((choice) => choice.componentId !== componentId);
    const next: LookChoice[] = color ? [...others, { componentId, color }] : others;
    onChange({ choices: next });
  };

  return (
    <li className="panel p-4 sm:p-6">
      <div className="flex gap-4 sm:gap-6">
        {costume.imageUrl ? (
          <img
            src={pictureOf(costume.imageUrl)}
            alt=""
            className="stage aspect-5/6 w-24 shrink-0 self-start rounded-2xl object-cover sm:w-36"
          />
        ) : (
          <NoPhoto className="aspect-5/6 w-24 shrink-0 self-start rounded-2xl sm:w-36" />
        )}
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-3">
            <h3 className="text-2xl leading-tight sm:text-3xl">{label}</h3>
            {onRemove && (
              <button
                type="button"
                aria-label={`Прибрати: ${label}`}
                onClick={onRemove}
                className="-mt-1 min-h-11 shrink-0 font-semibold text-muted hover:text-accent"
              >
                Прибрати
              </button>
            )}
          </div>
          <p className="font-semibold">{costume.title}</p>
          <p className="text-muted">
            {formatPrice(check?.price.days === 1 ? check.price.total : costume.dailyPrice)} за добу, застава{' '}
            {formatPrice(costume.deposit)}
          </p>
          {check && check.status !== 'free' && <p className="mt-1 font-semibold text-accent">{check.note}</p>}
        </div>
      </div>

      <div role="group" aria-label={`${label}: костюм`} className="mt-4 flex gap-2 overflow-x-auto pb-2">
        {costumes.map((option) => (
          <button
            key={option.id}
            type="button"
            aria-label={option.title}
            title={option.title}
            aria-pressed={option.id === costume.id}
            onClick={() => option.id !== costume.id && onChange(keepSize(relative, option))}
            className="stage h-20 w-16 shrink-0 overflow-hidden rounded-xl border-2 border-line transition hover:border-ink aria-pressed:border-accent"
          >
            {option.imageUrl && (
              <img src={pictureOf(option.imageUrl)} alt="" loading="lazy" className="size-full object-cover object-[50%_20%]" />
            )}
          </button>
        ))}
      </div>

      <div role="group" aria-label={`${label}: розмір`} className="mt-3">
        <p className="mb-2 font-semibold">
          Розмір
          {!size && <span className="font-normal text-accent"> ще не вибрано</span>}
        </p>
        <SizeChips sizes={costume.sizes} value={size} onPick={(next) => onChange({ size: next })} />
      </div>

      {parts.length > 0 && (
        <details className="mt-4">
          <summary className="min-h-11 cursor-pointer content-center font-semibold">Кольори й додаткові деталі</summary>
          {parts.map((part) => (
            <PartPicker
              key={part.componentId}
              part={part}
              value={colorOf(part.componentId)}
              onChange={(color) => pickColor(part.componentId, color)}
            />
          ))}
        </details>
      )}
    </li>
  );
}
