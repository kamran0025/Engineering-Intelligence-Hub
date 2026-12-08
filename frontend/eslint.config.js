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
      // One axios instance for the whole app (frontend/CLAUDE.md → "HTTP layer"). Type-only imports are fine.
      'no-restricted-imports': [
        'error',
        {
          paths: [
            {
              name: 'axios',
              message: 'Only src/lib/http.ts may import axios. Use RTK Query (or `http` from @/lib/http).',
              allowTypeImports: true,
            },
          ],
        },
      ],
      // fetch is reserved for the chat stream transport (Step 6). Everything else goes through axios.
      'no-restricted-globals': [
        'error',
        { name: 'fetch', message: 'Use RTK Query / the axios instance in src/lib/http.ts.' },
      ],
    },
  },
  {
    // The axios instance itself, and the ApiError test (it builds real AxiosErrors).
    files: ['src/lib/http.ts', 'src/lib/api-error.test.ts'],
    rules: { 'no-restricted-imports': 'off' },
  },
  {
    // shadcn/ui components are generated and export their `*Variants` helpers next to the component.
    files: ['src/components/ui/**/*.tsx'],
    rules: { 'react-refresh/only-export-components': 'off' },
  },
  {
    files: ['jest.config.js'],
    languageOptions: { globals: globals.node },
  },
]);
