import { defineConfig } from 'vitest/config';

// Herramientas de balance: miden la física y simulan partidas. No corren con `npm test`.
export default defineConfig({
  test: {
    include: ['tests/balance/**/*.balance.ts'],
    environment: 'node',
    testTimeout: 30 * 60 * 1000,
    pool: 'forks',
  },
});
