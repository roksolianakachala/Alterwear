import { AUDIENCES, kyivDate, sizesFor } from '@alterwear/shared';
import { useQuery } from '@tanstack/react-query';
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { colorsOptions, themesOptions } from '@/entities/costume/queries';
import { SizeChips } from '@/entities/costume/size-chips';
import { AudienceChoice } from '@/shared/ui/audience-choice';
import { formatPrice } from '@/shared/lib/format';
import { inputClass } from '@/shared/ui/field';
import { ColorPalette } from './color-palette';
import type { useCatalogFilters } from './use-catalog-filters';

/** Ціни на повзунку, у копійках. Крайнє праве положення знімає обмеження. */
const PRICE = { min: 25_000, any: 75_000, step: 5_000 };

const labelClass = 'mb-2 block font-semibold';

export function CatalogFilters({ filters }: { filters: ReturnType<typeof useCatalogFilters> }) {
  const { params, isFamily, update, reset, error } = filters;
  const themes = useQuery(themesOptions);
  const colors = useQuery(colorsOptions);
  const value = (key: string) => params.get(key) ?? '';
  const [isOpen, setIsOpen] = useState(false);
  const audience = AUDIENCES.find((item) => item === value('audience'));
  const active = ['for', 'audience', 'theme', 'maxPrice', 'size', 'shade', 'from'].filter((key) => params.has(key)).length;

  return (
    <form role="search" onSubmit={(event) => event.preventDefault()} className="panel space-y-6 p-4 sm:p-5">
      <SearchInput value={value('q')} onChange={(q) => update({ q }, { replace: true })} />
      <button
        type="button"
        aria-expanded={isOpen}
        aria-controls="filters"
        onClick={() => setIsOpen(!isOpen)}
        className="chip min-h-11 w-full px-4 sm:hidden"
      >
        {isOpen ? 'Сховати фільтри' : active > 0 ? `Фільтри: ${active}` : 'Фільтри'}
      </button>
      <div id="filters" className={`space-y-6 sm:block ${isOpen ? '' : 'hidden'}`}>
        <AudienceChoice
          value={audience}
          labels={{ adult: 'Дорослому', child: 'Дитині' }}
          onChange={(next) => update({ audience: next, size: '', for: '' })}
        >
          <button
            type="button"
            aria-pressed={isFamily}
            onClick={() => !isFamily && filters.showFamilies()}
            className="chip col-span-2 min-h-12 px-3"
          >
            Родині
          </button>
        </AudienceChoice>
        {isFamily ? (
          <p className="text-sm text-muted">Розміри, кольори й дати виберете в самій темі, для кожного окремо.</p>
        ) : (
          <>
            <ColorPalette shade={value('shade')} available={colors.data ?? []} onChange={(shade) => update({ shade })} />
            <fieldset>
              <legend className={labelClass}>Тематика</legend>
              <div className="flex flex-wrap gap-2">
                {themes.data?.map((theme) => (
                  <button
                    key={theme.slug}
                    type="button"
                    aria-pressed={value('theme') === theme.slug}
                    onClick={() => update({ theme: value('theme') === theme.slug ? '' : theme.slug })}
                    className="chip min-h-11 px-3.5 text-sm"
                  >
                    {theme.name}
                  </button>
                ))}
              </div>
            </fieldset>
            <PriceRange key={value('maxPrice')} value={value('maxPrice')} onChange={(maxPrice) => update({ maxPrice })} />
            <fieldset>
              <legend className={labelClass}>Розмір</legend>
              {audience ? (
                <SizeChips
                  sizes={sizesFor(audience)}
                  value={value('size')}
                  onPick={(size) => update({ size: value('size') === size ? '' : size })}
                />
              ) : (
                <p className="text-sm text-muted">Спершу виберіть, для кого костюм: сітка розмірів у дорослих і дітей різна.</p>
              )}
            </fieldset>
            <fieldset>
              <legend className={labelClass}>Вільний на дати</legend>
              <div className="grid gap-3 min-[22.5rem]:grid-cols-2 lg:grid-cols-1">
                <label className="text-sm text-muted">
                  Видача
                  <input
                    type="date"
                    className={`${inputClass} text-ink`}
                    min={kyivDate()}
                    value={value('from')}
                    onChange={(e) => {
                      const from = e.target.value;
                      // Щойно вибрано початок, пропонуємо одну добу. Кінець можна змінити.
                      update({ from, to: from && value('to') >= from ? value('to') : from });
                    }}
                  />
                </label>
                <label className="text-sm text-muted">
                  Повернення
                  <input
                    type="date"
                    className={`${inputClass} text-ink`}
                    min={value('from') || kyivDate()}
                    value={value('to')}
                    onChange={(e) => {
                      const to = e.target.value;
                      update({ to, from: to ? value('from') || to : '' });
                    }}
                  />
                </label>
              </div>
              {error && (
                <p role="alert" className="mt-2 text-sm text-accent">
                  {error}
                </p>
              )}
            </fieldset>
          </>
        )}
        {active > 0 && (
          <button type="button" onClick={reset} className="min-h-11 w-full ticket ticket-secondary font-semibold">
            Скинути фільтри
          </button>
        )}
      </div>
    </form>
  );
}

/** Найвища ціна. Каталог оновлюється, коли повзунок відпустили. */
function PriceRange({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const [price, setPrice] = useState(value ? Number(value) : PRICE.any);
  const isAny = price >= PRICE.any;
  const apply = () => {
    const next = isAny ? '' : String(price);
    if (next !== value) onChange(next);
  };
  return (
    <label className="block">
      <span className="mb-2 flex items-baseline justify-between gap-3">
        <span className="font-semibold">Ціна за добу</span>
        <span className="text-accent">{isAny ? 'будь-яка' : `до ${formatPrice(price)}`}</span>
      </span>
      <input
        type="range"
        min={PRICE.min}
        max={PRICE.any}
        step={PRICE.step}
        value={price}
        aria-valuetext={isAny ? 'будь-яка' : `до ${formatPrice(price)}`}
        style={{ '--done': `${((price - PRICE.min) / (PRICE.any - PRICE.min)) * 100}%` } as CSSProperties}
        onChange={(event) => setPrice(Number(event.target.value))}
        onPointerUp={apply}
        onKeyUp={apply}
        onBlur={apply}
        className="rail"
      />
    </label>
  );
}

/** Чекає паузу в наборі, щоб не надсилати запит після кожної літери. */
function SearchInput({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const [text, setText] = useState(value);
  const [applied, setApplied] = useState(value);
  const latest = useRef(onChange);
  useEffect(() => {
    latest.current = onChange;
  });

  // Адреса змінилася ззовні: кнопка «Назад» або скидання фільтрів.
  if (value !== applied) {
    setApplied(value);
    if (text.trim() !== value) setText(value);
  }

  useEffect(() => {
    if (text.trim() === applied) return;
    const timer = setTimeout(() => latest.current(text.trim()), 350);
    return () => clearTimeout(timer);
  }, [text, applied]);

  return (
    <label className="block">
      <span className={labelClass}>Пошук</span>
      <input
        type="search"
        className={inputClass}
        placeholder="Наприклад, пірат"
        maxLength={80}
        value={text}
        onChange={(event) => setText(event.target.value)}
      />
    </label>
  );
}
