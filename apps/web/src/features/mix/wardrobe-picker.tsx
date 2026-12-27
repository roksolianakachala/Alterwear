import { SLOT_NAMES, SLOTS, type Slot, type Wardrobe, type WardrobeItem } from '@alterwear/shared';
import { useDeferredValue, useState } from 'react';
import { usePictureOf } from '@/entities/costume/models';
import { NoPhoto } from '@/entities/costume/no-photo';
import { formatPrice } from '@/shared/lib/format';
import { translate } from '@/shared/i18n/translate';
import { inputClass } from '@/shared/ui/field';
import { replacedBy, type Chosen } from './use-mix';

type Props = {
  wardrobe: Wardrobe;
  chosen: Chosen[];
  onTake: (item: WardrobeItem) => void;
  onDrop: (componentId: number) => void;
};

const PAGE = 9;
const fromPrice = ({ options }: WardrobeItem) => Math.min(...options.map(({ dailyPrice }) => dailyPrice));

/** Гардероб: речі всіх костюмів за місцем на людині, з пошуком за назвою речі чи костюма. */
export function WardrobePicker({ wardrobe, chosen, onTake, onDrop }: Props) {
  const slots = SLOT_NAMES.filter((slot) => wardrobe.some((item) => item.slot === slot));
  const [slot, setSlot] = useState<Slot>(slots[0] ?? 'body');
  const [text, setText] = useState('');
  const [limit, setLimit] = useState(PAGE);
  const query = useDeferredValue(text.trim().toLowerCase());
  // Назви можуть показуватися англійською, тому шукаємо обома мовами.
  const matches = (value: string) => value.toLowerCase().includes(query) || translate(value).toLowerCase().includes(query);
  const found = wardrobe.filter((item) =>
    query ? matches(item.name) || item.costumes.some(({ title }) => matches(title)) : item.slot === slot,
  );

  return (
    <section>
      <h2 className="text-3xl">Гардероб</h2>
      <label className="mt-4 block">
        <span className="mb-1.5 block text-sm font-semibold">Пошук серед усіх речей</span>
        <input
          type="search"
          className={inputClass}
          maxLength={60}
          placeholder="Річ або костюм, наприклад пірат"
          value={text}
          onChange={(event) => {
            setText(event.target.value);
            setLimit(PAGE);
          }}
        />
      </label>
      {!query && (
        <div role="group" aria-label="Місце речі" className="mt-4 flex flex-wrap gap-2">
          {slots.map((item) => {
            const isTaken = chosen.some((entry) => entry.item.slot === item);
            return (
              <button
                key={item}
                type="button"
                aria-pressed={item === slot}
                className="chip min-h-11 px-4"
                onClick={() => {
                  setSlot(item);
                  setLimit(PAGE);
                }}
              >
                {SLOTS[item]}
                {isTaken && (
                  <>
                    <span aria-hidden="true" className="ml-2 inline-block size-2 rounded-full bg-gold align-middle" />
                    <span className="sr-only">, уже вибрано</span>
                  </>
                )}
              </button>
            );
          })}
        </div>
      )}
      {found.length === 0 ? (
        <p role="status" className="mt-5 text-muted">
          Такої речі немає. Спробуйте коротше слово або назву костюма.
        </p>
      ) : (
        <ul className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3">
          {found.slice(0, limit).map((item) => (
            <WardrobeCard
              key={item.componentId}
              item={item}
              chosen={chosen}
              query={query}
              onPick={(isTaken) => (isTaken ? onDrop(item.componentId) : onTake(item))}
            />
          ))}
        </ul>
      )}
      {found.length > limit && (
        <button
          type="button"
          className="mt-3 min-h-11 font-semibold text-accent hover:underline"
          onClick={() => setLimit(limit + PAGE)}
        >
          Показати ще
        </button>
      )}
    </section>
  );
}

type CardProps = { item: WardrobeItem; chosen: Chosen[]; query: string; onPick: (isTaken: boolean) => void };

function WardrobeCard({ item, chosen, query, onPick }: CardProps) {
  const pictureOf = usePictureOf();
  const isTaken = chosen.some(({ part }) => part.componentId === item.componentId);
  const instead = replacedBy(item, chosen);
  // Якщо шукали костюм, показуємо саме його, а не перший із тих, де є ця річ.
  const costume =
    (query &&
      item.costumes.find(({ title }) => title.toLowerCase().includes(query) || translate(title).toLowerCase().includes(query))) ||
    item.costumes[0];
  return (
    <li>
      <button
        type="button"
        aria-pressed={isTaken}
        onClick={() => onPick(isTaken)}
        className="group flex h-full w-full flex-col overflow-hidden rounded-2xl border border-line bg-surface text-left transition hover:border-ink aria-pressed:border-gold aria-pressed:outline-2 aria-pressed:outline-gold"
      >
        {costume?.imageUrl ? (
          <img
            src={pictureOf(costume.imageUrl)}
            alt=""
            loading="lazy"
            className="stage aspect-square w-full object-cover object-top"
          />
        ) : (
          <NoPhoto className="aspect-square w-full" />
        )}
        <span className="flex flex-1 flex-col p-3">
          <span className="leading-tight font-semibold">{item.name}</span>
          <span className="mt-1 text-sm text-muted">з костюма «{costume?.title}»</span>
          <span className="mt-auto pt-2 font-semibold">від {formatPrice(fromPrice(item))}</span>
          <span className="text-sm text-accent">
            {isTaken
              ? 'Взято, натисніть, щоб зняти'
              : instead.length > 0
                ? `Замість: ${instead.map(({ name }) => name).join(', ')}`
                : 'Взяти'}
          </span>
        </span>
      </button>
    </li>
  );
}
