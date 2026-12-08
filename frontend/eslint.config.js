import js from '@eslint/js';
import { defineConfig, globalIgnores } from 'eslint/config';
import reactHooks from 'eslint-plugin-react-hooks';
import reactRefresh from 'eslint-plugin-react-refresh';
import globals from 'globals';
import tseslint from 'typescript-eslint';

export default defineConfig([
  globalIgnores(['dist', 'node_modules', 'coverage']),
  {
    files: ['**/*.{ts,tsx}'],
    extends: [
      js.configs.recommended,
      tseslint.configs.recommended,
      reactHooks.configs.flat['recommended-latest'],
      reactRefresh.configs.vite,
    ],
    languageOptions: { ecmaVersion: 2023, globals: globals.browser },
    rules: {
      // One axios instance for the whole app (frontend/CLAUDE.md → "HTTP layer").
      'no-restricted-imports': [
        'error',
        {
          paths: [
            { name: 'axios', message: 'Only src/lib/http.ts may import axios. Use `http` from @/lib/http.' },
          ],
        },
      ],
    },
  },
  {
    // The axios instance itself, and pure helpers that inspect axios errors (isAxiosError).
    files: ['src/lib/http.ts', 'src/lib/http-error.ts', 'src/lib/http-error.test.ts'],
    rules: { 'no-restricted-imports': 'off' },
  },
  {
    files: ['jest.config.js'],
    languageOptions: { globals: globals.node },
  },
]);
