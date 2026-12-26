import { rentalRulesSchema, type RentalRules } from '@alterwear/shared';
import { useQuery } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { useAdminChange } from '@/entities/admin/admin-queries';
import { rulesOptions } from '@/entities/rules/rules';
import { usePageTitle } from '@/shared/lib/use-page-title';
import { Button } from '@/shared/ui/button';
import { Field } from '@/shared/ui/field';
import { Loaded } from '@/shared/ui/loaded';

type Key = keyof RentalRules;
type Row = { key: Key; label: string; hint?: string };

const groups: { title: string; rows: Row[] }[] = [
  {
    title: 'Бронювання',
    rows: [
      { key: 'autoConfirm', label: 'Підтверджувати броні автоматично', hint: 'Якщо вимкнути, кожну бронь схвалює працівник.' },
      { key: 'holdMinutes', label: 'Резерв тримається, хвилин' },
      { key: 'maxActiveHolds', label: 'Резервів одночасно на одного клієнта' },
      { key: 'minRentalDays', label: 'Найкоротша оренда, діб' },
      { key: 'maxRentalDays', label: 'Найдовша оренда, діб' },
      { key: 'horizonDays', label: 'Бронювати можна наперед, днів' },
    ],
  },
  {
    title: 'Підготовка речей',
    rows: [
      { key: 'preparationDays', label: 'Підготовка перед видачею, днів' },
      { key: 'cleaningDays', label: 'Чищення після повернення, днів', hint: 'Нові строки діють для нових броней.' },
    ],
  },
  {
    title: 'Скасування й запізнення',
    rows: [
      { key: 'freeCancelDays', label: 'Безкоштовне скасування, днів до видачі', hint: '0: безкоштовно завжди.' },
      { key: 'lateCancelPercent', label: 'Плата за пізнє скасування, % оренди' },
      { key: 'closeNoShow', label: 'Закривати броні, які не забрали', hint: 'З такою самою платою, як за пізнє скасування.' },
      { key: 'lateFeePercent', label: 'Доба запізнення, % ціни доби', hint: 'Разом не більше за заставу.' },
    ],
  },
  {
    title: 'Продовження й заміни',
    rows: [
      { key: 'autoExtend', label: 'Погоджувати продовження автоматично' },
      { key: 'autoExtendDays', label: 'Продовжувати без працівника, не більше діб' },
      { key: 'autoReplace', label: 'Підбирати заміну автоматично' },
      { key: 'replaceWithinDays', label: 'Міняти річ у ремонті за стільки днів до видачі' },
      {
        key: 'maxReplacementPercent',
        label: 'Наскільки дорожчу річ може дати прокат, %',
        hint: 'Різницю клієнт не платить. Дорожчу заміну вирішує працівник.',
      },
      { key: 'replacementAnswerHours', label: 'Чекати відповіді клієнта про заміну, годин' },
    ],
  },
  {
    title: 'Пошиття',
    rows: [
      { key: 'tailoringDays', label: 'Пошиття одного костюма, днів' },
      { key: 'tailoringCapacity', label: 'Замовлень у роботі одночасно', hint: 'Коли їх більше, клієнт бачить довший строк.' },
      { key: 'tailoringSharePercent', label: 'Доплата клієнта, % вартості пошиття' },
      { key: 'tailoringDailyPercent', label: 'Доба оренди, % вартості пошиття' },
      { key: 'tailoringDepositPercent', label: 'Застава, % вартості пошиття' },
      { key: 'tailoringPrepayDays', label: 'Чекати на передоплату, днів', hint: 'Потім замовлення закривається.' },
    ],
  },
];

export function AdminRulesPage() {
  usePageTitle('Адмін: правила');
  const query = useQuery({ ...rulesOptions, staleTime: 0 });
  return (
    <div className="max-w-3xl">
      <h1 className="text-5xl">Правила прокату</h1>
      <p className="mt-3 mb-6 text-muted">
        За ними система сама підтверджує броні, міняє речі й рахує плату. Кожна зміна потрапляє в журнал.
      </p>
      <Loaded query={query}>{(rules) => <RulesForm saved={rules} />}</Loaded>
    </div>
  );
}

function RulesForm({ saved }: { saved: RentalRules }) {
  const [values, setValues] = useState<Record<Key, string | boolean>>(
    () =>
      Object.fromEntries(
        Object.entries(saved).map(([key, value]) => [key, typeof value === 'number' ? String(value) : value]),
      ) as Record<Key, string | boolean>,
  );
  const [errors, setErrors] = useState<Partial<Record<string, string>>>({});
  const save = useAdminChange();
  const change = (key: Key, value: string | boolean) => {
    setValues((current) => ({ ...current, [key]: value }));
    save.reset();
  };
  const submit = (event: FormEvent) => {
    event.preventDefault();
    const parsed = rentalRulesSchema.safeParse(
      Object.fromEntries(
        Object.entries(values).map(([key, value]) => [
          key,
          typeof value === 'boolean' ? value : value.trim() === '' ? NaN : Number(value),
        ]),
      ),
    );
    setErrors(Object.fromEntries(parsed.error?.issues.map(({ path, message }) => [String(path[0]), message]) ?? []));
    if (parsed.success) save.mutate({ path: '/business-rules', method: 'PUT', body: parsed.data });
  };
  return (
    <form onSubmit={submit} noValidate className="space-y-6">
      {groups.map(({ title, rows }) => (
        <fieldset key={title} className="rounded-3xl bg-surface p-5 sm:p-7">
          <legend className="float-left mb-4 w-full text-xl font-bold">{title}</legend>
          <div className="clear-both grid items-start gap-x-6 gap-y-5 sm:grid-cols-2">
            {rows.map(({ key, label, hint }) => {
              const value = values[key];
              return typeof value === 'boolean' ? (
                <label key={key} className="flex min-h-11 cursor-pointer items-start gap-3 sm:col-span-2">
                  <input
                    type="checkbox"
                    className="mt-1 size-5 shrink-0 accent-accent"
                    checked={value}
                    onChange={(event) => change(key, event.target.checked)}
                  />
                  <span>
                    <span className="font-semibold">{label}</span>
                    {hint && <span className="block text-sm text-muted">{hint}</span>}
                  </span>
                </label>
              ) : (
                <Field
                  key={key}
                  label={label}
                  hint={hint}
                  type="number"
                  inputMode="numeric"
                  value={value}
                  error={errors[key]}
                  onChange={(event) => change(key, event.target.value)}
                />
              );
            })}
          </div>
        </fieldset>
      ))}
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" disabled={save.isPending}>
          Зберегти правила
        </Button>
        <p role="status" className={save.isSuccess ? 'text-muted' : 'text-accent'}>
          {save.error?.message ??
            (Object.keys(errors).length > 0 ? 'Перевірте позначені поля' : save.isSuccess ? 'Збережено, правила вже діють' : '')}
        </p>
      </div>
    </form>
  );
}
