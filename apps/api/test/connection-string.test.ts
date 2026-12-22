import { expect, it } from 'vitest';
import { withPassword } from '../src/db/connection-string.js';

const url = 'postgresql://postgres.abc:[YOUR-PASSWORD]@aws-1-eu-central-1.pooler.supabase.com:5432/postgres';

it('ставить пароль зі спеціальними символами в рядок підключення', () => {
  const parsed = new URL(withPassword(url, 'a@b#c/d:e'));
  expect(decodeURIComponent(parsed.password)).toBe('a@b#c/d:e');
  expect(parsed.hostname).toBe('aws-1-eu-central-1.pooler.supabase.com');
  expect(parsed.username).toBe('postgres.abc');
});

it('без окремого пароля лишає рядок як є', () => {
  expect(withPassword(url)).toBe(url);
});
