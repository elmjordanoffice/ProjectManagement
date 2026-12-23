/** Bundles this set's pages as `kit/build.mjs` does its own, and nothing else: node docs/ui/kit/roles/build.mjs [page …] */
import { createRequire } from 'node:module';
import { readdirSync, writeFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { checkMore } from './forms.mjs';

const here = dirname(fileURLToPath(import.meta.url)); const root = join(here, '../../../..'); const pages = join(here, '../../pages/roles');
const store = join(root, 'node_modules/.pnpm'); const esbuild = createRequire(join(store, readdirSync(store).filter((d) => d.startsWith('esbuild@')).sort().at(-1), 'node_modules/esbuild/package.json'))('esbuild');
const long = checkMore(); if (long.length) { console.log(`A form of the large thing is too long:\n${long.join('\n')}`); process.exit(1); }
const only = process.argv.slice(2); mkdirSync(join(pages, 'js'), { recursive: true });
for (const n of readdirSync(join(pages, 'src'))) {
  const name = n.replace('.mjs', ''); if (only.length && !only.includes(name)) continue;
  await esbuild.build({ stdin: { contents: `import page from ${JSON.stringify(join(pages, 'src', n))};import { run } from ${JSON.stringify(join(here, '../app.mjs'))};run(page);`, resolveDir: here }, bundle: true, format: 'iife', target: 'es2022', charset: 'utf8', outfile: join(pages, 'js', `${name}.js`), legalComments: 'none', banner: { js: '/* eslint-disable */ /* Built by docs/ui/kit/roles/build.mjs; change the modules, not this file. */' } });
  writeFileSync(join(pages, `${name}.html`), `<!doctype html>\n<html lang="en" dir="ltr">\n<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Almodeer</title><link rel="stylesheet" href="../../kit/fonts.css"><link rel="stylesheet" href="../../kit/kit.css"><link rel="stylesheet" href="../../kit/roles/roles.css"></head>\n<body><script src="js/${name}.js"></script></body>\n</html>\n`);
}
console.log('built', only.length ? only.join(' ') : 'all');
