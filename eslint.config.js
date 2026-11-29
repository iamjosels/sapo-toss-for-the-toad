import js from '@eslint/js';
import tseslint from 'typescript-eslint';
import globals from 'globals';
import prettier from 'eslint-config-prettier';

export default tseslint.config(
  { ignores: ['dist', 'dist-offline', 'coverage', 'node_modules', 'tests/e2e/artifacts', '_sync', '_to_delete'] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    languageOptions: { globals: { ...globals.browser, ...globals.node } },
    rules: {
      '@typescript-eslint/no-explicit-any': 'error',
      '@typescript-eslint/consistent-type-imports': 'error',
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_' }],
    },
  },
  {
    // El dominio y la aplicación no conocen el motor, la física ni el DOM.
    files: ['src/domain/**/*.ts', 'src/application/**/*.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['three', 'three/*', 'cannon-es'],
              message: 'El dominio y la aplicación no pueden depender del motor.',
            },
            {
              group: ['**/infrastructure/**', '**/presentation/**', '**/game/**'],
              message: 'Respeta la dirección de dependencias.',
            },
          ],
        },
      ],
      'no-restricted-globals': ['error', 'window', 'document', 'localStorage'],
    },
  },
  {
    // El dominio es el centro: no conoce ni a la aplicación ni a la configuración concreta.
    files: ['src/domain/**/*.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            { group: ['three', 'three/*', 'cannon-es'], message: 'El dominio no puede depender del motor.' },
            {
              group: ['**/infrastructure/**', '**/presentation/**', '**/game/**', '**/application/**', '**/config/**'],
              message: 'El dominio no depende de otras capas: recibe su configuración por parámetro.',
            },
          ],
        },
      ],
    },
  },
  prettier,
);
