/**
 * Bundles the server for production. Workspace packages are compiled in; npm dependencies stay external.
 * The container's start step (src/start.ts) is bundled beside it, with a copy of the migrations it applies.
 */
import { build } from 'esbuild';
import { cpSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import { bundled } from './bundled';

// node-env.ts stays its own file, imported first by the bundle. A module's imports run before its own
// code, so setting NODE_ENV inside the bundle would come after the libraries had already read it.
await build({ entryPoints: ['src/node-env.ts'], outfile: 'dist/node-env.js', platform: 'node', target: 'node22', format: 'esm' });

await build({
  ...bundled,
  // apart.js is the thread that files are read in (src/apart/index.ts).
  entryPoints: { index: 'src/index.ts', start: 'src/start.ts', apart: 'src/apart/thread.ts' },
  outdir: 'dist',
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
// The two files of it that draw a document's preview in a browser (src/archive/preview.ts).
for (const file of ['pdf.min.mjs', 'pdf.worker.min.mjs']) cpSync(fromDocuments.resolve(`pdfjs-dist/build/${file}`), `dist/${file}`);
