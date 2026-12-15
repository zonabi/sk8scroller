// The layer rule from CLAUDE.md ("Architecture — the one rule"), as checks that fail the build.
// `npm run lint` runs this; `tsconfig.pure.json` is the other half (the pure folders are typechecked with no DOM library).
import tseslint from 'typescript-eslint';

const ban = (patterns, message) => ['error', { patterns: [{ group: patterns, message }] }];
const PURE = 'Painters and cutscenes are pure: they may import src/core, src/game/art and src/cine only.';
const PURE_GLOBALS = ['window', 'document', 'navigator', 'localStorage', 'performance', 'requestAnimationFrame', 'fetch', 'location'];

export default tseslint.config(
  { ignores: ['dist', 'node_modules', 'shots', 'runs', 'docs', 'ios', 'collector/.wrangler'] },
  ...tseslint.configs.recommended,
  {
    // Rules: pure TypeScript. Nothing from the view, the cutscenes or Phaser; no clock and no dice of its own.
    files: ['src/core/**/*.ts'],
    rules: {
      'no-restricted-imports': ban(
        ['phaser', 'phaser/*', '**/game/**', '**/cine/**', 'node:*'],
        'src/core is the rules: no Phaser, no view code, no Node. If the view needs it, it belongs in src/game.',
      ),
      'no-restricted-globals': [
        'error',
        ...PURE_GLOBALS,
        { name: 'Date', message: 'No clock in the rules: the sim counts its own steps.' },
      ],
      'no-restricted-properties': ['error', { object: 'Math', property: 'random', message: 'All randomness goes through core/rng.ts.' }],
    },
  },
  {
    // The painters and the cutscene engine are pure too (pixels in, pixels out): they may use the rules and each other.
    files: ['src/game/art/**/*.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            { group: ['phaser', 'phaser/*', 'node:*'], message: PURE },
            { regex: '^\\.\\./(?!\\.\\./(core|cine)/)', message: PURE },
          ],
        },
      ],
      'no-restricted-globals': ['error', ...PURE_GLOBALS],
    },
  },
  {
    files: ['src/cine/**/*.ts'],
    ignores: ['src/cine/player.ts'], // the dev-only animatic player is the one cutscene file that touches the page
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            { group: ['phaser', 'phaser/*', 'node:*'], message: PURE },
            { regex: '/game/(?!art/)', message: PURE },
          ],
        },
      ],
      'no-restricted-globals': ['error', ...PURE_GLOBALS],
    },
  },
  {
    // The view draws; it has no dice either, and text only goes through graf() / num() (see "Performance" in CLAUDE.md).
    files: ['src/game/**/*.ts'],
    rules: {
      'no-restricted-syntax': [
        'error',
        {
          selector: "CallExpression[callee.property.name='strokeText']",
          message: 'Never strokeText: it took 5 s on macOS. stamp() in ui.ts builds outlines.',
        },
        {
          selector: "CallExpression[callee.property.name='text'][callee.object.property.name='add']",
          message: 'No Phaser Text: use graf() or num() from ui.ts.',
        },
      ],
    },
  },
);
