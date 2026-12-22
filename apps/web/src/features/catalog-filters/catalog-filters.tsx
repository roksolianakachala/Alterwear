import { kyivDate, SIZES } from '@alterwear/shared';
import { useQuery } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { colorsOptions, themesOptions } from '@/entities/costume/queries';
import { colorHex } from '@/shared/lib/color-hex';
import { inputClass } from '@/shared/ui/field';
import type { useCatalogFilters } from './use-catalog-filters';

const priceOptions = [
  { label: 'Будь-яка', value: '' },
  { label: 'До 300 грн', value: '30000' },
  { label: 'До 400 грн', value: '40000' },
  { label: 'До 500 грн', value: '50000' },
];

const labelClass = 'mb-1.5 block text-sm font-semibold';

export function CatalogFilters({ filters }: { filters: ReturnType<typeof useCatalogFilters> }) {
  const { params, update, error } = filters;
  const themes = useQuery(themesOptions);
  const colors = useQuery(colorsOptions);
  const value = (key: string) => params.get(key) ?? '';
  const [isOpen, setIsOpen] = useState(false);
  const active = ['theme', 'maxPrice', 'size', 'color', 'from'].filter((key) => params.has(key)).length;

  return (
    <form role="search" onSubmit={(event) => event.preventDefault()} className="space-y-6">
      <SearchInput value={value('q')} onChange={(q) => update({ q }, { replace: true })} />
      <button
        type="button"
        aria-expanded={isOpen}
        aria-controls="filters"
        onClick={() => setIsOpen(!isOpen)}
        className="min-h-11 w-full rounded-xl border border-line px-4 font-semibold sm:hidden"
      >
        {isOpen ? 'Сховати фільтри' : active > 0 ? `Фільтри: ${active}` : 'Фільтри'}
      </button>
      <div id="filters" className={`space-y-6 sm:block ${isOpen ? '' : 'hidden'}`}>
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-1">
          <label>
            <span className={labelClass}>Тематика</span>
            <select className={inputClass} value={value('theme')} onChange={(e) => update({ theme: e.target.value })}>
              <option value="">Усі</option>
              {themes.data?.map((theme) => (
                <option key={theme.slug} value={theme.slug}>
                  {theme.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span className={labelClass}>Ціна за добу</span>
            <select className={inputClass} value={value('maxPrice')} onChange={(e) => update({ maxPrice: e.target.value })}>
              {priceOptions.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>
        </div>
        <fieldset>
          <legend className={labelClass}>Розмір</legend>
          <div className="flex flex-wrap gap-2">
            {SIZES.map((size) => (
              <button
                key={size}
                type="button"
                aria-pressed={value('size') === size}
                onClick={() => update({ size: value('size') === size ? '' : size })}
                className="size-11 rounded-full border border-line bg-surface font-semibold transition hover:border-ink aria-pressed:border-ink aria-pressed:bg-ink aria-pressed:text-ground"
              >
                {size}
              </button>
            ))}
          </div>
        </fieldset>
        <fieldset>
          <legend className={labelClass}>Колір{value('color') && `: ${value('color')}`}</legend>
          <div className="flex flex-wrap gap-1">
            {colors.data?.map((color) => (
              <button
                key={color}
                type="button"
                title={color}
                aria-label={color}
                aria-pressed={value('color') === color}
                onClick={() => update({ color: value('color') === color ? '' : color })}
                className="grid size-11 place-items-center rounded-full border-2 border-transparent transition hover:border-line aria-pressed:border-accent"
              >
                <span className="size-7 rounded-full border border-ink/30" style={{ background: colorHex(color) }} />
              </button>
            ))}
          </div>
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
      </div>
    </form>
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
        placeholder="Наприклад, капітан піратів"
        maxLength={80}
        value={text}
        onChange={(event) => setText(event.target.value)}
      />
    </label>
  );
}
