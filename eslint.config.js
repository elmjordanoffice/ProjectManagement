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
    ignores: ['apps/app/src/lib/copied.ts', 'apps/app/src/lib/here.ts', 'apps/app/src/lib/here.native.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: [
            { name: 'expo-clipboard', message: "Copy with `copied` of 'src/lib/copied' or the kit's `useCopy`, which say whether it was copied." },
            // On a phone the page before stays drawn under the open one, and reads its own address.
            { name: 'expo-router', importNames: ['usePathname', 'useGlobalSearchParams'], message: "Take it from 'src/lib/here': on a phone a page that lies under another has an address of its own." },
          ],
        },
      ],
    },
  },
  {
    // A file of a few kilobytes can unpack to gigabytes. One part of the code opens what people send, and adds up what is in it first.
    files: ['apps/server/src/**/*.ts', 'packages/*/src/**/*.ts'],
    ignores: ['packages/documents/src/openPackage.ts', '**/*.test.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: [
            {
              name: 'fflate',
              allowImportNames: ['strFromU8', 'strToU8', 'zipSync'],
              message: "Open a file with `openPackage` of '@almodeer/documents', which knows its size before it unpacks it.",
            },
          ],
        },
      ],
    },
  },
  {
    // No contract text in logs: server code logs through the logger, which accepts ids and numbers only.
    files: ['apps/server/src/**/*.ts', 'packages/db/src/**/*.ts'],
    rules: { 'no-console': 'error' },
  },
);
