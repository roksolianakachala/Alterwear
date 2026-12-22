import { useState } from 'react';
import { Button } from './button';
import { inputClass } from './field';

type Props = { label: string; placeholder: string; value: string; onSearch: (value: string) => void };

/** Шукає після Enter або кнопки. key={value} ззовні скидає поле разом з адресою. */
export function SearchBox({ label, placeholder, value, onSearch }: Props) {
  const [text, setText] = useState(value);
  return (
    <form
      role="search"
      className="flex w-full gap-2 sm:w-96"
      onSubmit={(event) => {
        event.preventDefault();
        onSearch(text.trim());
      }}
    >
      <input
        type="search"
        aria-label={label}
        placeholder={placeholder}
        maxLength={80}
        className={inputClass}
        value={text}
        onChange={(event) => setText(event.target.value)}
      />
      <Button type="submit" variant="secondary">
        Знайти
      </Button>
    </form>
  );
}
