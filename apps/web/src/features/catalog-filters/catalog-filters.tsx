import { ageOf, closestColors, kyivDate, sizesFor, type Audience, type Measurements } from '@alterwear/shared';
import { useQuery } from '@tanstack/react-query';
import { useEffect, useId, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { colorsOptions, themesOptions } from '@/entities/costume/queries';
import type { SavedMeasurements } from '@/entities/session/measurements';
import { AudienceChoice } from '@/shared/ui/audience-choice';
import { formatPrice } from '@/shared/lib/format';
import { Button } from '@/shared/ui/button';
import { inputClass } from '@/shared/ui/field';
import { ColorPalette } from './color-palette';
import { BudgetField, MeasurementFields } from './matching-fields';
import type { Filters } from './use-catalog-filters';

/** Ціни на повзунку, у копійках. Крайнє праве положення знімає обмеження. */
const PRICE = { min: 25_000, any: 75_000, step: 5_000 };

type Props = {
  filters: Filters;
  /** Дані підбору. Без них це звичайні фільтри каталогу. */
  matching?: {
    savedMeasurements: SavedMeasurements;
    budget: number | undefined;
    budgetError: string | undefined;
    needsDates: boolean;
    needsFit: boolean;
    isReady: boolean;
    onShow: () => void;
  };
};

type Section = 'dates' | 'fit' | 'theme' | 'color' | 'price';

/** Відкритий один розділ, тому панель коротка, а вибране видно в заголовках решти. */
export function CatalogFilters({ filters, matching }: Props) {
  const { params, audience, isFamily, measurements, update, reset, error } = filters;
  const themes = useQuery(themesOptions);
  const colors = useQuery(colorsOptions);
  const value = (key: string) => params.get(key) ?? '';
  const [isOpen, setIsOpen] = useState(matching !== undefined);
  const [section, setSection] = useState<Section | null>(matching?.needsDates ? 'dates' : matching?.needsFit ? 'fit' : null);
  const keys = ['audience', 'theme', 'maxPrice', 'size', 'shade', 'from', ...(matching ? ['budget', 'strict', 'extras'] : [])];
  const active = keys.filter((key) => params.has(key)).length;
  const isChanged = active > 0 || isFamily || Boolean(matching && measurements);
  const sectionProps = (name: Section) => ({
    isOpen: section === name,
    onToggle: () => setSection(section === name ? null : name),
  });
  const color = value('shade') && closestColors(value('shade'), colors.data ?? []).names[0];

  return (
    <form role="search" onSubmit={(event) => event.preventDefault()} className="panel overflow-hidden">
      <div data-theme="dark" className="curtain flex min-h-15 items-center justify-between gap-3 px-5">
        <h2 className="pt-1 text-3xl text-cream">Фільтри</h2>
        {isChanged && (
          <button type="button" onClick={reset} className="min-h-11 text-sm text-cream underline underline-offset-4">
            Скинути
          </button>
        )}
      </div>
      <div aria-hidden="true" className="h-1.5 bg-linear-to-b from-[#e8bd6a] to-[#8d5a1c]" />

      <div className="px-5 pt-4 pb-5">
        {!matching && <SearchInput value={value('q')} onChange={(q) => update({ q }, { replace: true })} />}
        <button
          type="button"
          aria-expanded={isOpen}
          aria-controls="filters"
          onClick={() => setIsOpen(!isOpen)}
          className={`chip min-h-11 w-full px-4 sm:hidden ${matching ? '' : 'mt-3'}`}
        >
          {isOpen ? 'Сховати фільтри' : active > 0 ? `Показати фільтри: ${active}` : 'Показати фільтри'}
        </button>
        <div id="filters" className={`sm:block ${isOpen ? '' : 'hidden'}`}>
          <AudienceChoice
            value={audience}
            labels={{ adult: 'Дорослому', child: 'Дитині' }}
            onChange={(next) => update({ audience: next, size: '', ...(isFamily && { for: '' }) }, { measurements: null })}
            className={matching ? 'max-sm:mt-4' : 'mt-4'}
          >
            {!matching && (
              <button
                type="button"
                aria-pressed={isFamily}
                onClick={() => !isFamily && filters.showFamilies()}
                className="chip min-h-12 px-1 text-sm"
              >
                Родині
              </button>
            )}
          </AudienceChoice>
          {isFamily ? (
            <p className="mt-4 text-sm text-muted">Розміри, кольори й дати виберете в самій темі, для кожного окремо.</p>
          ) : (
            <div className={`mt-4 divide-y divide-line border-t border-line ${matching ? '' : 'border-b'}`}>
              <FilterSection
                title="Дати"
                value={value('from') && value('to') && `${shortDate(value('from'))} – ${shortDate(value('to'))}`}
                isMissing={matching?.needsDates}
                {...sectionProps('dates')}
              >
                <div className="grid grid-cols-2 gap-3">
                  <DateInput
                    label="Видача"
                    min={kyivDate()}
                    value={value('from')}
                    // Щойно вибрано початок, пропонуємо одну добу. Кінець можна змінити.
                    onChange={(from) => update({ from, to: from && value('to') >= from ? value('to') : from })}
                  />
                  <DateInput
                    label="Повернення"
                    min={value('from') || kyivDate()}
                    value={value('to')}
                    onChange={(to) => update({ to, from: to ? value('from') || to : '' })}
                  />
                </div>
                {error && (
                  <p role="alert" className="mt-2 text-sm text-accent">
                    {error}
                  </p>
                )}
              </FilterSection>

              <FilterSection
                title="Розмір"
                value={value('size') || (matching && audience && !matching.needsFit && 'за мірками')}
                isMissing={matching?.needsFit}
                {...sectionProps('fit')}
              >
                {!audience ? (
                  <p className="text-sm text-muted">Спершу виберіть, для кого костюм: сітка розмірів у дорослих і дітей різна.</p>
                ) : matching ? (
                  <FitChoice key={audience} audience={audience} filters={filters} saved={matching.savedMeasurements[audience]} />
                ) : (
                  <SizePicker audience={audience} filters={filters} />
                )}
              </FilterSection>

              <FilterSection
                title="Тематика"
                value={themes.data?.find(({ slug }) => slug === value('theme'))?.name}
                {...sectionProps('theme')}
              >
                <div className="grid grid-cols-2 gap-2">
                  {themes.data?.map((theme) => (
                    <button
                      key={theme.slug}
                      type="button"
                      aria-pressed={value('theme') === theme.slug}
                      onClick={() => update({ theme: value('theme') === theme.slug ? '' : theme.slug })}
                      className="chip min-h-12 px-2 text-sm leading-tight"
                    >
                      {theme.name}
                    </button>
                  ))}
                </div>
              </FilterSection>

              <FilterSection title="Колір" value={color} swatch={value('shade')} {...sectionProps('color')}>
                <ColorPalette shade={value('shade')} available={colors.data ?? []} onChange={(shade) => update({ shade })} />
              </FilterSection>

              {matching ? (
                <FilterSection
                  title="Бюджет"
                  value={matching.budget !== undefined && !matching.budgetError && `до ${formatPrice(matching.budget)}`}
                  {...sectionProps('price')}
                >
                  <BudgetField
                    key={matching.budget}
                    value={matching.budget}
                    error={matching.budgetError}
                    onChange={(budget) => update({ budget, maxPrice: '' })}
                  />
                  <div className="mt-2 text-sm">
                    <Check
                      label="Не показувати дорожчих за бюджет"
                      isOn={value('strict') !== 'no'}
                      onChange={(isOn) => update({ strict: isOn ? '' : 'no' })}
                    />
                    <Check
                      label="Додавати маски й інші деталі"
                      isOn={value('extras') !== 'no'}
                      onChange={(isOn) => update({ extras: isOn ? '' : 'no' })}
                    />
                  </div>
                </FilterSection>
              ) : (
                <FilterSection
                  title="Ціна за добу"
                  value={value('maxPrice') && `до ${formatPrice(Number(value('maxPrice')))}`}
                  {...sectionProps('price')}
                >
                  <PriceRange key={value('maxPrice')} value={value('maxPrice')} onChange={(maxPrice) => update({ maxPrice })} />
                </FilterSection>
              )}
            </div>
          )}
        </div>
        {matching?.isReady ? (
          <Button
            className="mt-4 w-full lg:hidden"
            onClick={() => {
              setIsOpen(false);
              matching.onShow();
            }}
          >
            Показати образи
          </Button>
        ) : (
          !matching &&
          !isFamily && (
            <>
              <Button className="mt-4 w-full" onClick={() => filters.setMatching(true)}>
                Підібрати за мене
              </Button>
              <p className="mt-2 text-center text-sm text-muted">Складемо готові комплекти за вашим вибором</p>
            </>
          )
        )}
      </div>
    </form>
  );
}

/** 2027-01-05 => 05.01 */
const shortDate = (date: string) => date.slice(5).split('-').reverse().join('.');

type SectionProps = {
  title: string;
  /** Що вибрано. Видно й тоді, коли розділ згорнуто. */
  value?: string | false | null;
  swatch?: string;
  /** Без цього підбір не почнеться. */
  isMissing?: boolean;
  isOpen: boolean;
  onToggle: () => void;
  children: ReactNode;
};

function FilterSection({ title, value, swatch, isMissing, isOpen, onToggle, children }: SectionProps) {
  const id = useId();
  return (
    <section>
      <h3 className="font-sans text-base">
        <button
          type="button"
          aria-expanded={isOpen}
          aria-controls={id}
          onClick={onToggle}
          className="group flex min-h-12 w-full items-center gap-3 text-left font-semibold hover:text-accent"
        >
          <span className="shrink-0">{title}</span>
          <span
            className={`ml-auto flex min-w-0 items-center gap-1.5 text-sm ${isMissing ? 'text-accent' : 'font-normal text-muted'}`}
          >
            {swatch && <span className="size-3.5 shrink-0 rounded-full border border-ink/30" style={{ background: swatch }} />}
            <span className="truncate">{isMissing ? 'вкажіть' : value}</span>
          </span>
          <svg
            aria-hidden="true"
            viewBox="0 0 12 8"
            className={`w-3 shrink-0 fill-none stroke-gold stroke-2 transition-transform motion-reduce:transition-none ${isOpen ? 'rotate-180' : ''}`}
          >
            <path d="m1 1.5 5 5 5-5" />
          </svg>
        </button>
      </h3>
      <div id={id} hidden={!isOpen} className="pt-1 pb-5">
        {isOpen && children}
      </div>
    </section>
  );
}

type DateInputProps = { label: string; min: string; value: string; onChange: (value: string) => void };

const DateInput = ({ label, min, value, onChange }: DateInputProps) => (
  <label className="min-w-0 text-sm text-muted">
    {label}
    <input
      type="date"
      className={`${inputClass} mt-1 px-2! text-sm! text-ink`}
      min={min}
      value={value}
      onChange={(event) => onChange(event.target.value)}
    />
  </label>
);

/** Рівна сітка з трьох колонок: дитячі розміри довші за дорослі. */
const SizePicker = ({ audience, filters: { params, update } }: { audience: Audience; filters: Filters }) => (
  <div className="grid grid-cols-3 gap-2">
    {sizesFor(audience).map((size) => (
      <button
        key={size}
        type="button"
        aria-pressed={params.get('size') === size}
        onClick={() => update({ size: params.get('size') === size ? '' : size })}
        className="chip min-h-12 px-1 text-sm leading-tight"
      >
        {size}
        {ageOf(size) && <span className="block text-xs font-normal">{ageOf(size)}</span>}
      </button>
    ))}
  </div>
);

const Check = ({ label, isOn, onChange }: { label: string; isOn: boolean; onChange: (isOn: boolean) => void }) => (
  <label className="flex min-h-11 cursor-pointer items-center gap-3">
    <input
      type="checkbox"
      className="size-5 shrink-0 accent-accent"
      checked={isOn}
      onChange={(e) => onChange(e.target.checked)}
    />
    {label}
  </label>
);

type FitProps = { audience: Audience; filters: Filters; saved: Measurements | null };

/** Для підбору мірки точніші за розмір. Збережені в кабінеті підставляємо самі, поки не вибрано розмір. */
function FitChoice({ audience, filters, saved }: FitProps) {
  const { params, measurements, update } = filters;
  const hasSize = params.has('size');
  const [byMeasurements, setByMeasurements] = useState(!hasSize && (measurements ?? saved) !== null);
  return (
    <>
      <div className="mb-4 grid grid-cols-2 gap-2">
        {[false, true].map((next) => (
          <button
            key={String(next)}
            type="button"
            aria-pressed={byMeasurements === next}
            onClick={() => {
              setByMeasurements(next);
              if (next && hasSize) update({ size: '' });
            }}
            className="chip min-h-11"
          >
            {next ? 'За мірками' : 'За розміром'}
          </button>
        ))}
      </div>
      {byMeasurements ? (
        <MeasurementFields
          audience={audience}
          value={measurements ?? saved}
          onChange={(next) => update({ size: '' }, { replace: true, measurements: next })}
        />
      ) : (
        <SizePicker audience={audience} filters={filters} />
      )}
    </>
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
        <span className="sr-only">Ціна за добу</span>
        <span className="font-semibold text-accent">{isAny ? 'будь-яка' : `до ${formatPrice(price)}`}</span>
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
      <span className="sr-only">Пошук</span>
      <input
        type="search"
        className={inputClass}
        placeholder="Пошук, наприклад пірат"
        maxLength={80}
        value={text}
        onChange={(event) => setText(event.target.value)}
      />
    </label>
  );
}
