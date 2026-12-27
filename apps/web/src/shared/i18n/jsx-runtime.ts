import * as react from 'react/jsx-runtime';
import type { ElementType, Key } from 'react';
import { language } from './language';
import { lettersIn, translate } from './translate';

/**
 * Обгортка над JSX від React, яку вмикає vite.config.ts. Для англійської вона перекладає текст
 * і підписи просто під час показу, тому сторінки не мають знати про мову, а в запитах до сервера
 * лишаються справжні значення з бази.
 */
export type Props = Record<string, unknown>;

const LABELS = ['alt', 'aria-label', 'placeholder'];
const isText = (value: unknown) => typeof value === 'string' || typeof value === 'number';
const isEmpty = (value: unknown) => value === null || value === undefined || typeof value === 'boolean' || value === '';

function translateChildren(children: unknown): unknown {
  if (typeof children === 'string') return translate(children);
  if (!Array.isArray(children)) return children;
  const result: unknown[] = children.map((child) => (Array.isArray(child) ? translateChildren(child) : child));
  // «Знайдено», число й «костюми» приходять окремо, але це одне речення.
  for (let start = 0; start < result.length; start++) {
    if (!isText(result[start])) continue;
    let end = start + 1;
    while (end < result.length && (isText(result[end]) || isEmpty(result[end]))) end++;
    const parts = result.slice(start, end).filter(isText).map(String);
    const whole = translate(parts.join(''));
    const separate = parts.map(translate).join('');
    result.fill(null, start, end);
    result[start] = lettersIn(separate) < lettersIn(whole) ? separate : whole;
    start = end - 1;
  }
  return result;
}

export function translateProps(type: ElementType, props: Props): Props {
  if (language === 'uk') return props;
  const next = { ...props };
  if ('children' in props) next.children = translateChildren(props.children);
  for (const name of LABELS) if (typeof props[name] === 'string') next[name] = translate(props[name]);
  // У власних компонентах title може бути назвою, яку збережуть у базі.
  if (typeof type === 'string' && typeof props.title === 'string') next.title = translate(props.title);
  return next;
}

export const Fragment = react.Fragment;
export const jsx = (type: ElementType, props: Props, key?: Key) => react.jsx(type, translateProps(type, props), key);
export const jsxs = (type: ElementType, props: Props, key?: Key) => react.jsxs(type, translateProps(type, props), key);
