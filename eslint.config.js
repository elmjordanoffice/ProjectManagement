import tseslint from 'typescript-eslint';

const physicalSides = [
  'left', 'right', 'marginLeft', 'marginRight', 'paddingLeft', 'paddingRight',
  'borderLeftWidth', 'borderRightWidth', 'borderLeftColor', 'borderRightColor',
  'borderTopLeftRadius', 'borderTopRightRadius', 'borderBottomLeftRadius', 'borderBottomRightRadius',
];

export default tseslint.config(
  {
    ignores: ['**/node_modules/**', '**/dist/**', '**/.expo/**', 'brand/**', '**/*.config.js', '**/babel.config.js', '**/metro.config.js', 'apps/app/expo-env.d.ts'],
  },
  ...tseslint.configs.recommended,
  {
    rules: {
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_', varsIgnorePattern: '^_' }],
      'no-warning-comments': ['error', { terms: ['todo', 'fixme', 'xxx'], location: 'anywhere' }],
    },
  },
  {
    // Right-to-left: app code uses logical sides (start, end), never physical ones.
    files: ['apps/app/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-syntax': [
        'error',
        ...physicalSides.map((name) => ({
          selector: `Property[key.name='${name}']`,
          message: `Use the logical side (start/end) instead of '${name}' so the layout mirrors in Arabic.`,
        })),
      ],
    },
  },
  {
    // The library answers "copied" in a browser whatever the browser did, so one part of the app's own copies and says so.
    files: ['apps/app/**/*.{ts,tsx}'],
    ignores: ['apps/app/src/lib/copied.ts'],
    rules: {
      'no-restricted-imports': ['error', { paths: [{ name: 'expo-clipboard', message: "Copy with `copied` of 'src/lib/copied' or the kit's `useCopy`, which say whether it was copied." }] }],
    },
  },
  {
    // No contract text in logs: server code logs through the logger, which accepts ids and numbers only.
    files: ['apps/server/src/**/*.ts', 'packages/db/src/**/*.ts'],
    rules: { 'no-console': 'error' },
  },
);
