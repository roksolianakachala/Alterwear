import { closestColors, colorHex } from '@alterwear/shared';
import { useState, type CSSProperties } from 'react';
import { ColorCurtain } from '@/shared/ui/color-curtain';

/** Готові гами: один дотик замість пошуку на палітрі. */
const MOODS = [
  { name: 'Глибокі червоні', shade: '#8f1428' },
  { name: 'Золото й бурштин', shade: '#d99a2b' },
  { name: 'Смарагд і ліс', shade: '#1c6247' },
  { name: 'Море й ніч', shade: '#23408f' },
  { name: 'Фіалки й тіні', shade: '#5b3a94' },
  { name: 'Срібло й перли', shade: '#c9ccd1' },
];

type Props = { shade: string; available: string[]; onChange: (shade: string) => void };

/** Палітра: відріз тканини, на якому можна вибрати будь-який відтінок. Каталог шукає найближчі кольори. */
export function ColorPalette({ shade, available, onChange }: Props) {
  // Поки палець чи курсор рухається, змінюється лише палітра, а каталог оновлюється наприкінці.
  const [draft, setDraft] = useState<string>();
  const shown = draft ?? shade;
  const closest = shown ? closestColors(shown, available) : undefined;
  const valueText = shown && closest ? `${shown}, ${closest.names[0] ?? ''}` : 'не вибрано';

  return (
    <fieldset>
      <legend className="mb-3 block w-full font-semibold">Колір</legend>
      <ColorCurtain value={shade} valueText={valueText} onDraft={setDraft} onChange={onChange} />

      {closest && closest.names.length > 0 ? (
        <div className="mt-4 text-sm" role="status">
          <p className="text-muted">
            {closest.isClose ? 'Показуємо костюми, де є колір:' : 'Точно такого в прокаті немає. Найсхожіше:'}
          </p>
          <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1">
            {closest.names.map((name) => (
              <span key={name} className="inline-flex items-center gap-1.5 font-semibold">
                <span className="size-3.5 rounded-full border border-ink/30" style={{ background: colorHex(name) }} />
                {name}
              </span>
            ))}
          </div>
          <button type="button" onClick={() => onChange('')} className="min-h-11 underline underline-offset-4">
            Будь-який колір
          </button>
        </div>
      ) : (
        <p className="mt-3 text-sm text-muted">Торкніться будь-якого відтінку, і ми знайдемо найближчі.</p>
      )}

      <div className="mt-2 grid grid-cols-2 gap-2">
        {MOODS.map((mood) => (
          <button
            key={mood.name}
            type="button"
            aria-pressed={shade === mood.shade}
            onClick={() => onChange(shade === mood.shade ? '' : mood.shade)}
            style={{ '--cloth': mood.shade } as CSSProperties}
            className="cloth flex min-h-14 items-end px-2.5 py-1.5 text-left text-sm leading-tight font-semibold"
          >
            {mood.name}
          </button>
        ))}
      </div>
    </fieldset>
  );
}
