// Rules that find mistakes, not style. Problems from before the linter are listed in eslint-suppressions.json; only new ones fail.
// Turn a rule off here with a reason, never with a comment in the code.
import js from '@eslint/js';
import { defineConfig } from 'eslint/config';
import globals from 'globals';

// The game's code still sits inside index.html. Blank lines stand in for the page, so line numbers match the file.
const page = {
  meta: { name: 'game-in-page' },
  preprocess(text) {
    const open = '<script type="module">', from = text.indexOf(open) + open.length, to = text.indexOf('</script>', from);
    if (from < open.length || to < 0) throw new Error('No module script found in index.html');
    return [text.slice(0, from).replace(/[^\n]/g, ' ') + text.slice(from, to)];
  },
  postprocess: found => found.flat(),
};

export default defineConfig(
  { ignores: ['.venv/', 'vendor/', 'www/', '_site/', 'ios/', 'shots/', '.phone/'] },
  { files: ['index.html'], processor: page },
  {
    files: ['index.html', '**/*.{js,mjs}'],
    extends: [js.configs.recommended],
    rules: {
      'no-shadow': 'error', // a new name hiding an old one has stopped the game before
      'no-unused-vars': ['error', { args: 'after-used', caughtErrors: 'none' }],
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
  { files: ['index.html', 'src/**', 'test/**'], languageOptions: { globals: { ...globals.browser, claude: 'readonly' } } },
  { files: ['scripts/**', '*.config.mjs'], languageOptions: { globals: globals.node } },
);
