import js from '@eslint/js';
import reactHooks from 'eslint-plugin-react-hooks';
import globals from 'globals';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  { ignores: ['**/dist/', '**/drizzle/meta/', '**/.local-db*/'] },
  js.configs.recommended,
  tseslint.configs.recommended,
  { files: ['apps/web/scripts/**'], languageOptions: { globals: globals.node } },
  { files: ['apps/web/**/*.{ts,tsx}'], ...reactHooks.configs.flat.recommended, languageOptions: { globals: globals.browser } },
);
