/** Bundles the server for production. Workspace packages are compiled in; npm dependencies stay external. */
import { build } from 'esbuild';
import { readFileSync } from 'node:fs';

const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')) as { dependencies: Record<string, string> };
const external = Object.keys(pkg.dependencies).filter((name) => !name.startsWith('@almodeer/'));

// node-env.ts stays its own file, imported first by the bundle. A module's imports run before its own
// code, so setting NODE_ENV inside the bundle would come after the libraries had already read it.
await build({ entryPoints: ['src/node-env.ts'], outfile: 'dist/node-env.js', platform: 'node', target: 'node22', format: 'esm' });

await build({
  entryPoints: ['src/index.ts'],
  outfile: 'dist/index.js',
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
