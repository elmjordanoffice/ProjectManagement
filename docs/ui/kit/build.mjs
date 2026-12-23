/** Bundles the kit and each page into one plain script, because a page opened from disk can't load modules. `node docs/ui/kit/build.mjs` */
import { createRequire } from 'node:module';
import { readdirSync, readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { check } from './forms.mjs';
import { write } from './rules.mjs';

const here = dirname(fileURLToPath(import.meta.url)); const root = join(here, '../../..'); const pages = join(here, '../pages');
const store = join(root, 'node_modules/.pnpm'); const esbuild = createRequire(join(store, readdirSync(store).filter((d) => d.startsWith('esbuild@')).sort().at(-1), 'node_modules/esbuild/package.json'))('esbuild');
const long = check(); if (long.length) { console.log(`A form of the large thing is too long:\n${long.join('\n')}`); process.exit(1); }
write(join(here, '../house-style.md'));
const only = process.argv.slice(2);
mkdirSync(join(pages, 'js'), { recursive: true });
for (const f of [...readdirSync(join(pages, 'src')).map((n) => join(pages, 'src', n)), join(here, 'sheet.mjs')]) {
  const name = f.split('/').at(-1).replace('.mjs', ''); if (!existsSync(f) || (only.length && !only.includes(name))) continue; if (/export default null/.test(readFileSync(f, 'utf8'))) continue;
  const inKit = name === 'sheet'; const out = inKit ? join(here, 'sheet.js') : join(pages, 'js', `${name}.js`);
  await esbuild.build({ stdin: { contents: `import page from ${JSON.stringify(f)};import { run } from ${JSON.stringify(join(here, 'app.mjs'))};run(page);`, resolveDir: here }, bundle: true, format: 'iife', target: 'es2022', charset: 'utf8', outfile: out, legalComments: 'none', banner: { js: `${inKit ? '' : '/* eslint-disable */ '}/* Built by docs/ui/kit/build.mjs; change the modules, not this file. */` } });
  const css = inKit ? '' : '../kit/'; const own = !inKit && existsSync(join(pages, `${name}.css`)) ? `<link rel="stylesheet" href="${name}.css">` : inKit ? '<link rel="stylesheet" href="sheet.css">' : '';
  writeFileSync(join(inKit ? here : pages, `${name}.html`), `<!doctype html>\n<html lang="en" dir="ltr">\n<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Almodeer</title><link rel="stylesheet" href="${css}fonts.css"><link rel="stylesheet" href="${css}kit.css">${own}</head>\n<body><script src="${inKit ? 'sheet.js' : `js/${name}.js`}"></script></body>\n</html>\n`);
  console.log('built', name);
}
