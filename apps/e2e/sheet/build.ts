/**
 * Builds the kit's sheet: the new look's parts, bundled for the browser without building the app.
 *
 *   node sheet/build.ts            into sheet/dist, once
 *   node sheet/build.ts --watch    and again at every change
 *
 * The parts are the app's own React Native components. A browser gets them through react-native-web, as Metro gives
 * them to the web app; what Metro and Babel do for the few packages that need it is done here.
 */
import { readdirSync, readFileSync } from 'node:fs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { build, context, type BuildOptions, type Plugin } from 'esbuild';

const here = path.dirname(fileURLToPath(import.meta.url));
const app = path.resolve(here, '../../app');
export const out = path.join(here, 'dist');

/** Every file in `stories` is a track, found by its place: a track adds its own and touches no other. */
const tracks = () =>
  readdirSync(path.join(here, 'stories'))
    .filter((name) => name.endsWith('.tsx'))
    .map((name) => name.slice(0, -4))
    .sort();

const entry = () =>
  [
    `import { open } from './page';`,
    ...tracks().map((track, i) => `import stories${i} from './stories/${track}';`),
    `open({ ${tracks().map((track, i) => `'${track}': stories${i}`).join(', ')} });`,
  ].join('\n');

interface Babel {
  transformAsync: (code: string, options: object) => Promise<{ code?: string | null } | null>;
}

/** Reanimated's animated styles are read by the worklets package's own Babel plugin. Only files that hold one go through it. */
function worklets(): Plugin {
  const fromApp = createRequire(path.join(app, 'package.json'));
  const plugin = fromApp.resolve('react-native-worklets/plugin');
  const babel = createRequire(plugin)('@babel/core') as Babel;
  return {
    name: 'worklets',
    setup(b) {
      b.onLoad({ filter: /\/(apps\/app|packages)\/.*\.tsx?$/ }, async ({ path: file }) => {
        const code = await readFile(file, 'utf8');
        if (file.includes('/node_modules/') || !/react-native-reanimated|'worklet'/.test(code)) return undefined;
        const plain = await babel.transformAsync(code, {
          filename: file,
          babelrc: false,
          configFile: false,
          parserOpts: { plugins: ['typescript', ...(file.endsWith('x') ? ['jsx'] : [])] },
          plugins: [[plugin, {}]],
        });
        return { contents: plain?.code ?? code, loader: file.endsWith('x') ? 'tsx' : 'ts' };
      });
    },
  };
}

/** Modules a browser has no use for, or finds elsewhere, answered as Metro answers them for the web app. */
const forWeb: Plugin = {
  name: 'for-web',
  setup(b) {
    const nothing: Record<string, string> = {
      // expo-font reaches for this only where a server draws the page.
      'node:async_hooks': 'export const AsyncLocalStorage = undefined;',
      // A press on a drawing makes this sound on Android.
      '../fabric/NativeSvgSoundModule': 'export default null;',
      // The sheet has no pages to fetch ahead of a press: a story is all there is.
      './pages': "export const PAGES = {}; export const pageAt = () => null; export const shapeAt = () => 'plain';",
    };
    b.onResolve({ filter: /^node:async_hooks$|\/NativeSvgSoundModule$/ }, ({ path: name }) => ({ path: name, namespace: 'nothing' }));
    b.onResolve({ filter: /^\.\/pages$/ }, ({ path: name, importer }) => (/\/shell\/(ahead\.ts|PageHost\.tsx)$/.test(importer) ? { path: name, namespace: 'nothing' } : undefined));
    b.onLoad({ filter: /.*/, namespace: 'nothing' }, ({ path: name }) => ({ contents: nothing[name] ?? '' }));
    b.onResolve({ filter: /^@react-native\/assets-registry\/registry$/ }, () => ({
      path: path.join(app, 'node_modules/react-native-web/dist/modules/AssetRegistry/index.js'),
    }));
    // The sheet has no pages to go to: a press on a link says where it leads.
    b.onResolve({ filter: /^expo-router$/ }, () => ({ path: path.join(here, 'router.ts') }));
    // Expo's type declarations import names that exist only as types. Read as TypeScript, those imports fall away.
    b.onLoad({ filter: /\/ts-declarations\/.*\.js$/ }, async ({ path: file }) => ({ contents: await readFile(file, 'utf8'), loader: 'ts' }));
  },
};

/** What a page may ask of the app itself: its name and which version this is. */
const { name, slug, version } = (JSON.parse(readFileSync(path.join(app, 'app.json'), 'utf8')) as { expo: { name: string; slug: string; version: string } }).expo;
const env = { NODE_ENV: 'production', EXPO_OS: 'web', EXPO_PUBLIC_API_URL: 'http://sheet', APP_MANIFEST: { name, slug, version } };

const options = (): BuildOptions => ({
  stdin: { contents: entry(), resolveDir: here, sourcefile: 'sheet.tsx', loader: 'tsx' },
  bundle: true,
  outfile: path.join(out, 'sheet.js'),
  format: 'iife',
  target: 'es2022',
  jsx: 'automatic',
  charset: 'utf8',
  logLevel: 'warning',
  legalComments: 'none',
  // `@/` is the app's source here too.
  tsconfig: path.join(app, 'tsconfig.json'),
  // The app's packages are the app's own copies, so there is one React and one react-native-web.
  nodePaths: [path.join(app, 'node_modules')],
  alias: { 'react-native': 'react-native-web' },
  mainFields: ['browser', 'module', 'main'],
  conditions: ['browser', 'import'],
  // Web forms first, as Metro resolves them.
  resolveExtensions: ['.web.tsx', '.web.ts', '.web.js', '.tsx', '.ts', '.mjs', '.js', '.json'],
  loader: { '.js': 'jsx', '.ttf': 'file', '.woff2': 'file', '.png': 'file' },
  define: { __DEV__: 'false', global: 'globalThis', 'process.env': JSON.stringify(env) },
  plugins: [forWeb, worklets()],
});

const PAGE = `<!doctype html>
<html lang="en" dir="ltr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>The kit's sheet</title>
<style>html,body,#root{height:100%}body{margin:0}#root{display:flex;flex-direction:column}</style>
</head>
<body><div id="root"></div><script src="sheet.js"></script></body>
</html>
`;

/** Builds once and gives the page's address. */
export async function buildSheet(): Promise<string> {
  await mkdir(out, { recursive: true });
  await build(options());
  await writeFile(path.join(out, 'index.html'), PAGE);
  return pathToFileURL(path.join(out, 'index.html')).href;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const from = performance.now();
  const page = await buildSheet();
  console.log(`${page} in ${((performance.now() - from) / 1000).toFixed(1)} s`);
  if (process.argv.includes('--watch')) await (await context(options())).watch();
}
