import { fileURLToPath } from 'node:url';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  // Власна обгортка над JSX перекладає тексти сторінок: див. src/shared/i18n/jsx-runtime.ts.
  // Не параметром react(): тоді для розробки створювалася б друга копія перекладача, уже без словника.
  oxc: { jsx: { importSource: '@/shared/i18n' } },
  plugins: [react(), tailwindcss()],
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  // Під час розробки браузер звертається до однієї адреси, а Vite передає /api серверу.
  server: { proxy: { '/api': 'http://localhost:3000' } },
});
