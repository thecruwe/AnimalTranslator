import { fileURLToPath } from 'node:url';
import vue from '@vitejs/plugin-vue';
import { defineConfig } from 'vitest/config';

export default defineConfig(({ command }) => {
  // На Netlify без адреса API фронт соберётся, но будет стучаться в /api своего же домена и получать 404.
  // Лучше уронить сборку с понятной ошибкой (Netlify выставляет NETLIFY=true).
  if (command === 'build' && process.env.NETLIFY === 'true' && !process.env.VITE_API_URL) {
    throw new Error('VITE_API_URL is not set: the frontend would not reach the API. See docs/DEPLOY.md.');
  }

  return {
    plugins: [vue()],
    // Тот же псевдоним — в tsconfig.app.json
    resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
    test: { environment: 'jsdom' },
    server: {
      // В разработке /api проксируется на бэкенд: фронт и API на одном origin, CORS не мешает
      proxy: {
        '/api': process.env.VITE_API_TARGET ?? 'http://localhost:3000',
      },
    },
  };
});
