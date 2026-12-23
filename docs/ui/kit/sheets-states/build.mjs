/** Bundles the moments between pages as `kit/build.mjs` does the reference pages: one plain script each, so a page opens from disk. `node docs/ui/kit/sheets-states/build.mjs [name …]` */
import { createRequire } from 'node:module';
import { readdirSync, writeFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url)); const root = join(here, '../../../..'); const pages = join(here, '../../pages/sheets-states');
const store = join(root, 'node_modules/.pnpm'); const esbuild = createRequire(join(store, readdirSync(store).filter((d) => d.startsWith('esbuild@')).sort().at(-1), 'node_modules/esbuild/package.json'))('esbuild');
const { check } = await import('./forms.mjs'); const long = check(); if (long.length) { console.log('Too long: ' + long.join('; ')); process.exit(1); }
const only = process.argv.slice(2); mkdirSync(join(pages, 'js'), { recursive: true });
/* Two of these moments happen over a page that is drawn already: its own arrangement comes with it. */
const OVER = { task: ['today'], 'add-risk': ['risks'], search: ['today'], deputy: ['risks'], switcher: ['today'], states: ['today', 'risks', '../kit/workbench/workbench'] };
for (const f of readdirSync(join(pages, 'src'))) {
  const name = f.replace('.mjs', ''); if (only.length && !only.includes(name)) continue;
  await esbuild.build({ stdin: { contents: `import page from ${JSON.stringify(join(pages, 'src', f))};import { run } from ${JSON.stringify(join(here, '../app.mjs'))};run(page);`, resolveDir: here }, bundle: true, format: 'iife', target: 'es2022', charset: 'utf8', outfile: join(pages, 'js', `${name}.js`), legalComments: 'none', banner: { js: '/* eslint-disable */ /* Built by docs/ui/kit/sheets-states/build.mjs; change the modules, not this file. */' } });
  const css = ['../../kit/fonts.css', '../../kit/kit.css', ...(OVER[name] ?? []).map((p) => `../${p}.css`), '../../kit/sheets-states/sheets-states.css'];
  writeFileSync(join(pages, `${name}.html`), `<!doctype html>\n<html lang="en" dir="ltr">\n<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Almodeer</title>${css.map((c) => `<link rel="stylesheet" href="${c}">`).join('')}</head>\n<body><script src="js/${name}.js"></script></body>\n</html>\n`);
  console.log('built', name);
}
