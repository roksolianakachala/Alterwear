import * as react from 'react/jsx-dev-runtime';
import type { ElementType, Key } from 'react';
import { translateProps, type Props } from './jsx-runtime';

export const Fragment = react.Fragment;

/** Те саме для режиму розробки. */
export const jsxDEV = (
  type: ElementType,
  props: Props,
  key: Key | undefined,
  isStatic: boolean,
  source?: react.JSXSource,
  self?: unknown,
) => react.jsxDEV(type, translateProps(type, props), key, isStatic, source, self);
