import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['tests/unit/**/*.test.ts', 'tests/sim/**/*.test.ts'],
    environment: 'node',
    coverage: {
      provider: 'v8',
      include: ['src/domain/**', 'src/application/**', 'src/shared/**'],
      reporter: ['text-summary', 'text'],
      // Criterio del prompt maestro 02: el dominio debe quedar por encima del 90 %.
      thresholds: {
        'src/domain/**': { statements: 90, branches: 85, functions: 90, lines: 90 },
        'src/application/**': { statements: 90, branches: 85, functions: 90, lines: 90 },
      },
    },
  },
});
