import { readFileSync } from 'node:fs';
import type { BuildOptions } from 'esbuild';

const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')) as { dependencies: Record<string, string> };

/** How the server's programs are bundled: workspace packages compiled in, npm dependencies left outside. */
export const bundled = {
  bundle: true,
  platform: 'node',
  target: 'node22',
  format: 'esm',
  sourcemap: true,
  external: [...Object.keys(pkg.dependencies).filter((name) => !name.startsWith('@almodeer/')), 'pg-native'],
  // The binding is renamed so it cannot clash with a bundled module that imports createRequire itself (fflate does).
  banner: { js: "import { createRequire as createRequireForBundle } from 'module'; const require = createRequireForBundle(import.meta.url);" },
} satisfies BuildOptions;
