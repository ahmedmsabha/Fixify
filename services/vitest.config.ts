import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    globals: false,
    include: ['tests/**/*.test.ts'],
    env: {
      NODE_ENV: 'test',
      SERVICE_KEY: 'test-service-key-16',
      LARAVEL_BASE_URL: 'http://127.0.0.1:8000',
      PUBLIC_BASE_URL: 'http://127.0.0.1:3001',
      WHATSAPP_PROVIDER: 'mock',
      FCM_PROVIDER: 'mock',
    },
  },
});
