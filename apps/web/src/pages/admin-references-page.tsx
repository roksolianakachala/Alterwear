import {
  componentInputSchema,
  ruleInputSchema,
  SLOT_NAMES,
  SLOTS,
  themeInputSchema,
  type References,
  type Slot,
} from '@alterwear/shared';
import { useQuery } from '@tanstack/react-query';
import { useState, type FormEvent, type ReactNode } from 'react';
import { referencesOptions, useAdminChange } from '@/entities/admin/admin-queries';
import { plural } from '@/shared/lib/format';
import { translate } from '@/shared/i18n/translate';
import { usePageTitle } from '@/shared/lib/use-page-title';
import { useFormCheck } from '@/shared/lib/use-form-check';
import { Button } from '@/shared/ui/button';
import { Field, SelectField } from '@/shared/ui/field';
import { Loaded } from '@/shared/ui/loaded';

export function AdminReferencesPage() {
  usePageTitle('Адмін: довідники');
  const query = useQuery(referencesOptions);
  return (
    <div className="max-w-3xl">
      <h1 className="mb-8 text-5xl">Довідники</h1>
      <Loaded query={query}>
        {(references) => (
          <div className="space-y-12">
            <Themes themes={references.themes} />
            <Components components={references.components} />
            <Rules references={references} />
          </div>
        )}
      </Loaded>
    </div>
  );
}

function Themes({ themes }: { themes: References['themes'] }) {
  const [editing, setEditing] = useState<number | 'new' | null>(null);
  const close = () => setEditing(null);
  return (
    <Section title="Тематики" onAdd={() => setEditing('new')}>
      {editing === 'new' && <ThemeForm onClose={close} />}
      <List>
        {themes.map((theme) =>
          editing === theme.id ? (
            <li key={theme.id} className="py-3">
              <ThemeForm theme={theme} onClose={close} />
            </li>
          ) : (
            <Row
              key={theme.id}
              title={theme.name}
              note={`${theme.description} ${plural(theme.costumeCount, 'костюм', 'костюми', 'костюмів')}.`}
              onEdit={() => setEditing(theme.id)}
              deletePath={theme.costumeCount === 0 ? `/themes/${theme.id}` : undefined}
            />
          ),
        )}
      </List>
    </Section>
  );
}

function ThemeForm({ theme, onClose }: { theme?: References['themes'][number]; onClose: () => void }) {
  const [values, setValues] = useState({ name: theme?.name ?? '', description: theme?.description ?? '' });
  const check = useFormCheck(themeInputSchema, values);
  const save = useAdminChange(onClose);
  const submit = (event: FormEvent<HTMLFormElement>) => {
    const body = check.submit(event);
    if (body) save.mutate({ path: theme ? `/themes/${theme.id}` : '/themes', method: theme ? 'PUT' : 'POST', body });
  };
  return (
    <form onSubmit={submit} onBlur={check.onBlur} noValidate className={formClass}>
      <Field
        label="Назва"
        name="name"
        error={check.errors.name}
        value={values.name}
        onChange={(event) => setValues({ ...values, name: event.target.value })}
      />
      <Field
        label="Опис"
        name="description"
        error={check.errors.description}
        value={values.description}
        onChange={(event) => setValues({ ...values, description: event.target.value })}
      />
      <FormButtons error={save.error?.message} isPending={save.isPending} onClose={onClose} />
    </form>
  );
}

function Components({ components }: { components: References['components'] }) {
  const [editing, setEditing] = useState<number | 'new' | null>(null);
  const close = () => setEditing(null);
  return (
    <Section title="Види речей" onAdd={() => setEditing('new')}>
      {editing === 'new' && <ComponentForm onClose={close} />}
      <List>
        {components.map((component) =>
          editing === component.id ? (
            <li key={component.id} className="py-3">
              <ComponentForm component={component} onClose={close} />
            </li>
          ) : (
            <Row
              key={component.id}
              title={component.name}
              note={`${plural(component.itemCount, 'річ', 'речі', 'речей')} на складі${component.colors.length > 0 ? `: ${component.colors.join(', ')}` : ''}`}
              onEdit={() => setEditing(component.id)}
              deletePath={component.itemCount + component.costumeCount === 0 ? `/components/${component.id}` : undefined}
            />
          ),
        )}
      </List>
    </Section>
  );
}

function ComponentForm({ component, onClose }: { component?: References['components'][number]; onClose: () => void }) {
  const [name, setName] = useState(component?.name ?? '');
  const [slot, setSlot] = useState<Slot | null>(component?.slot ?? null);
  const check = useFormCheck(componentInputSchema, { name, slot });
  const save = useAdminChange(onClose);
  const submit = (event: FormEvent<HTMLFormElement>) => {
    const body = check.submit(event);
    if (body) {
      save.mutate({
        path: component ? `/components/${component.id}` : '/components',
        method: component ? 'PUT' : 'POST',
        body,
      });
    }
  };
  return (
    <form onSubmit={submit} onBlur={check.onBlur} noValidate className={formClass}>
      <Field
        label="Назва"
        placeholder="Наприклад, капелюх"
        name="name"
        error={check.errors.name}
        value={name}
        onChange={(event) => setName(event.target.value)}
      />
      <SelectField
        label="Місце в конструкторі"
        name="slot"
        error={check.errors.slot}
        value={slot ?? ''}
        onChange={(value) => setSlot(SLOT_NAMES.find((item) => item === value) ?? null)}
      >
        <option value="">Не показувати</option>
        {SLOT_NAMES.map((item) => (
          <option key={item} value={item}>
            {SLOTS[item]}
          </option>
        ))}
      </SelectField>
      <FormButtons error={save.error?.message} isPending={save.isPending} onClose={onClose} />
    </form>
  );
}

function Rules({ references: { rules, components } }: { references: References }) {
  const [isAdding, setIsAdding] = useState(false);
  const nameOf = (id: number) => components.find((component) => component.id === id)?.name.toLowerCase();
  return (
    <Section title="Що не поєднується" onAdd={() => setIsAdding(true)}>
      {isAdding && <RuleForm components={components} onClose={() => setIsAdding(false)} />}
      {rules.length === 0 && <p className="text-muted">Правил ще немає, усе поєднується з усім.</p>}
      <List>
        {rules.map((rule) => (
          <Row
            key={rule.id}
            title={rule.reason}
            note={`${nameOf(rule.firstTypeId)} (${rule.firstColor}) і ${nameOf(rule.secondTypeId)} (${rule.secondColor})`}
            deletePath={`/rules/${rule.id}`}
          />
        ))}
      </List>
    </Section>
  );
}

function RuleForm({ components, onClose }: { components: References['components']; onClose: () => void }) {
  const [values, setValues] = useState({ firstTypeId: 0, firstColor: '', secondTypeId: 0, secondColor: '', reason: '' });
  const check = useFormCheck(ruleInputSchema, {
    ...values,
    firstTypeId: values.firstTypeId || undefined,
    secondTypeId: values.secondTypeId || undefined,
    firstColor: values.firstColor || undefined,
    secondColor: values.secondColor || undefined,
  });
  const { errors } = check;
  const save = useAdminChange(onClose);
  const submit = (event: FormEvent<HTMLFormElement>) => {
    const body = check.submit(event);
    if (body) save.mutate({ path: '/rules', method: 'POST', body });
  };
  const choice = (label: string, typeKey: 'firstTypeId' | 'secondTypeId', colorKey: 'firstColor' | 'secondColor') => {
    const component = components.find(({ id }) => id === values[typeKey]);
    return (
      <div className="grid gap-3 sm:grid-cols-2">
        <SelectField
          label={label}
          name={typeKey}
          error={errors[typeKey]}
          value={String(values[typeKey])}
          onChange={(id) => setValues({ ...values, [typeKey]: Number(id), [colorKey]: '' })}
        >
          <option value={0}>Виберіть</option>
          {components
            .filter(({ colors }) => colors.length > 0)
            .map(({ id, name }) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
        </SelectField>
        <SelectField
          label="Колір"
          name={colorKey}
          error={errors[colorKey] && 'Виберіть колір'}
          value={values[colorKey]}
          onChange={(color) => setValues({ ...values, [colorKey]: color })}
        >
          <option value="">Виберіть</option>
          {component?.colors.map((color) => (
            <option key={color}>{color}</option>
          ))}
        </SelectField>
      </div>
    );
  };
  return (
    <form onSubmit={submit} onBlur={check.onBlur} noValidate className={formClass}>
      {choice('Перша річ', 'firstTypeId', 'firstColor')}
      {choice('Друга річ', 'secondTypeId', 'secondColor')}
      <Field
        label="Пояснення для клієнта"
        placeholder="Наприклад, срібло губиться поруч із золотом"
        name="reason"
        error={errors.reason}
        value={values.reason}
        onChange={(event) => setValues({ ...values, reason: event.target.value })}
      />
      <FormButtons error={save.error?.message} isPending={save.isPending} onClose={onClose} />
    </form>
  );
}

const formClass = 'mb-4 space-y-4 panel p-5';

function Section({ title, onAdd, children }: { title: string; onAdd: () => void; children: ReactNode }) {
  return (
    <section>
      <div className="mb-3 flex items-center justify-between gap-4">
        <h2 className="text-3xl">{title}</h2>
        <button type="button" aria-label={`Додати: ${title.toLowerCase()}`} className={actionClass} onClick={onAdd}>
          Додати
        </button>
      </div>
      {children}
    </section>
  );
}
const List = ({ children }: { children: ReactNode }) => (
  <ul className="divide-y divide-line border-y border-line empty:hidden">{children}</ul>
);
const actionClass = 'min-h-11 font-semibold text-accent hover:underline';

function Row({ title, note, onEdit, deletePath }: { title: string; note: string; onEdit?: () => void; deletePath?: string }) {
  const remove = useAdminChange();
  return (
    <li className="flex flex-wrap items-center gap-x-5 py-2.5">
      <div className="min-w-48 flex-1">
        <p className="font-semibold">{title}</p>
        <p className="text-sm text-muted">{note}</p>
        {remove.isError && <p className="text-sm text-accent">{remove.error.message}</p>}
      </div>
      {onEdit && (
        <button type="button" className={actionClass} onClick={onEdit}>
          Змінити
        </button>
      )}
      {deletePath && (
        <button
          type="button"
          className={actionClass}
          disabled={remove.isPending}
          onClick={() =>
            window.confirm(translate(`Видалити «${title}»?`)) && remove.mutate({ path: deletePath, method: 'DELETE' })
          }
        >
          Видалити
        </button>
      )}
    </li>
  );
}

function FormButtons({ error, isPending, onClose }: { error?: string; isPending: boolean; onClose: () => void }) {
  return (
    <>
      {error && (
        <p role="alert" className="text-accent">
          {error}
        </p>
      )}
      <div className="flex flex-wrap gap-3">
        <Button type="submit" disabled={isPending}>
          Зберегти
        </Button>
        <Button variant="secondary" onClick={onClose}>
          Закрити
        </Button>
      </div>
    </>
  );
}
