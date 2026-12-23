/** Bundles each paper page into one plain script, as the kit's own build does for the reference pages, and touches nothing outside pages/paper. `node docs/ui/kit/paper/build.mjs [page]` */
import { createRequire } from 'node:module';
import { existsSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url)); const root = join(here, '../../../..'); const pages = join(here, '../../pages/paper'); const kit = join(here, '..');
const store = join(root, 'node_modules/.pnpm'); const esbuild = createRequire(join(store, readdirSync(store).filter((d) => d.startsWith('esbuild@')).sort().at(-1), 'node_modules/esbuild/package.json'))('esbuild');
const only = process.argv.slice(2); mkdirSync(join(pages, 'js'), { recursive: true });
for (const n of readdirSync(join(pages, 'src'))) {
  const name = n.replace('.mjs', ''); if (only.length && !only.includes(name)) continue; const f = join(pages, 'src', n);
  await esbuild.build({ stdin: { contents: `import page from ${JSON.stringify(f)};import { run } from ${JSON.stringify(join(kit, 'app.mjs'))};run(page);`, resolveDir: here }, bundle: true, format: 'iife', target: 'es2022', charset: 'utf8', outfile: join(pages, 'js', `${name}.js`), legalComments: 'none', banner: { js: '/* eslint-disable */ /* Built by docs/ui/kit/paper/build.mjs; change the modules, not this file. */' } });
  const own = existsSync(join(pages, `${name}.css`)) ? `<link rel="stylesheet" href="${name}.css">` : '';
  writeFileSync(join(pages, `${name}.html`), `<!doctype html>\n<html lang="en" dir="ltr">\n<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Almodeer</title><link rel="stylesheet" href="../../kit/fonts.css"><link rel="stylesheet" href="../../kit/kit.css"><link rel="stylesheet" href="../../kit/paper/paper.css">${own}</head>\n<body><script src="js/${name}.js"></script></body>\n</html>\n`);
  console.log('built', name);
}
