import { defineConfig } from 'vitest/config';
import path from 'node:path';

export default defineConfig({
  test: {
    globals: true,
    environment: 'node',
    include: ['tests/**/*.test.ts', 'tests/**/*.test.tsx'],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'lcov'],
      include: ['server/src/**/*.ts', 'client/src/utils/**/*.ts']
    },
    alias: {
      '@server': path.resolve(__dirname, 'server/src'),
      '@client': path.resolve(__dirname, 'client/src')
    }
  }
});
