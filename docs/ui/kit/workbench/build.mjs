/** Bundles the workbench pages, as `kit/build.mjs` does the reference pages: one plain script each, so a page opens from disk. `node docs/ui/kit/workbench/build.mjs [name …]` */
import { createRequire } from 'node:module';
import { readdirSync, writeFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url)); const root = join(here, '../../../..'); const pages = join(here, '../../pages/workbench');
const store = join(root, 'node_modules/.pnpm'); const esbuild = createRequire(join(store, readdirSync(store).filter((d) => d.startsWith('esbuild@')).sort().at(-1), 'node_modules/esbuild/package.json'))('esbuild');
const only = process.argv.slice(2); mkdirSync(join(pages, 'js'), { recursive: true });
for (const f of readdirSync(join(pages, 'src'))) {
  const name = f.replace('.mjs', ''); if (only.length && !only.includes(name)) continue;
  await esbuild.build({ stdin: { contents: `import page from ${JSON.stringify(join(pages, 'src', f))};import { run } from ${JSON.stringify(join(here, '../app.mjs'))};run(page);`, resolveDir: here }, bundle: true, format: 'iife', target: 'es2022', charset: 'utf8', outfile: join(pages, 'js', `${name}.js`), legalComments: 'none', banner: { js: '/* eslint-disable */ /* Built by docs/ui/kit/workbench/build.mjs; change the modules, not this file. */' } });
  writeFileSync(join(pages, `${name}.html`), `<!doctype html>\n<html lang="en" dir="ltr">\n<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Almodeer</title><link rel="stylesheet" href="../../kit/fonts.css"><link rel="stylesheet" href="../../kit/kit.css"><link rel="stylesheet" href="../../kit/workbench/workbench.css"></head>\n<body><script src="js/${name}.js"></script></body>\n</html>\n`);
  console.log('built', name);
}
