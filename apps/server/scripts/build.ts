/**
 * Bundles the server for production. Workspace packages are compiled in; npm dependencies stay external.
 * The container's start step (src/start.ts) is bundled beside it, with a copy of the migrations it applies.
 */
import { build } from 'esbuild';
import { cpSync, readFileSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';

const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')) as { dependencies: Record<string, string> };
const external = Object.keys(pkg.dependencies).filter((name) => !name.startsWith('@almodeer/'));

// node-env.ts stays its own file, imported first by the bundle. A module's imports run before its own
// code, so setting NODE_ENV inside the bundle would come after the libraries had already read it.
await build({ entryPoints: ['src/node-env.ts'], outfile: 'dist/node-env.js', platform: 'node', target: 'node22', format: 'esm' });

await build({
  entryPoints: ['src/index.ts', 'src/start.ts'],
  outdir: 'dist',
  bundle: true,
  platform: 'node',
  target: 'node22',
  format: 'esm',
  sourcemap: true,
  external: [...external, 'pg-native'],
  // The binding is renamed so it cannot clash with a bundled module that imports createRequire itself (fflate does).
  banner: { js: "import { createRequire as createRequireForBundle } from 'module'; const require = createRequireForBundle(import.meta.url);" },
  plugins: [
    {
      name: 'node-env',
      setup(b) {
        b.onResolve({ filter: /^\.\/node-env$/ }, () => ({ path: './node-env.js', external: true }));
      },
    },
  ],
});

rmSync('dist/migrations', { recursive: true, force: true });
cpSync('../../packages/db/migrations', 'dist/migrations', { recursive: true });

// pdf.js reads a PDF through its worker module, which it imports from beside the code that loads it
// ("./pdf.worker.mjs"). Bundled, that is beside index.js; without the file every PDF reads as unreadable.
const fromDocuments = createRequire(new URL('../../../packages/documents/package.json', import.meta.url));
cpSync(fromDocuments.resolve('pdfjs-dist/legacy/build/pdf.worker.mjs'), 'dist/pdf.worker.mjs');
