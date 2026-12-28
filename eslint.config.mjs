// Rules that find mistakes, not style. Problems from before the linter are listed in eslint-suppressions.json; only new ones fail.
// Turn a rule off here with a reason, never with a comment in the code.
import js from '@eslint/js';
import { defineConfig } from 'eslint/config';
import globals from 'globals';

export default defineConfig(
  { ignores: ['.venv/', 'vendor/', 'www/', '_site/', 'ios/', 'shots/', '.phone/', '.claude/'] },
  {
    files: ['**/*.{js,mjs}'],
    extends: [js.configs.recommended],
    rules: {
      'no-shadow': 'error', // a new name hiding an old one has stopped the game before
      'no-unused-vars': ['error', { args: 'after-used', caughtErrors: 'none', ignoreRestSiblings: true }],
      'no-empty': ['error', { allowEmptyCatch: true }],
      'no-var': 'error',
      'prefer-const': ['error', { destructuring: 'all' }],
      eqeqeq: ['error', 'always', { null: 'ignore' }],
      'no-implicit-globals': 'error',
      // Sizes, so nothing new grows like the old functions did.
      complexity: ['error', 15],
      'max-depth': ['error', 4],
      'max-params': ['error', 5],
      'max-lines-per-function': ['error', { max: 60, skipBlankLines: true, skipComments: true }],
    },
  },
  { files: ['src/**', 'test/**'], languageOptions: { globals: { ...globals.browser, claude: 'readonly' } } },
  { files: ['scripts/**', '*.config.mjs'], languageOptions: { globals: globals.node } },
);
