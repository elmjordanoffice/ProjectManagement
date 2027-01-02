/**
 * Writes what the page's first answer tells a browser to fetch at once (apps/server/src/first.ts): the parts that each page is
 * made of, the letters and the logos. Without it a browser learns of a part only when the one before it has come and run.
 *
 *   node scripts/first.mts dist
 */
import { readdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';

const root = process.argv[2];
if (!root) throw new Error('Say which folder: node scripts/first.mts dist');

const PARTS = '_expo/static/js/web';
const [entry] = (await readdir(path.join(root, PARTS))).filter((name) => /^entry-[0-9a-f]+\.js$/.test(name));
if (!entry) throw new Error('The build has no first part, which holds the list of its pages');
const bundle = await readFile(path.join(root, PARTS, entry), 'utf8');

// The bundler's own list of the pages: under its file's name, each has the number of its module, and the module's number the parts to fetch.
const at = bundle.indexOf('"paths":{');
const list = bundle.slice(bundle.lastIndexOf('__d(', at), at);
const numbers = JSON.parse(bundle.slice(bundle.lastIndexOf('{"0":', at), bundle.indexOf('}});', at) + 2)) as Record<string, number> & { paths: Record<string, string | string[]> };
const own = new Map([...list.matchAll(/"\.\/([^"]+)\.tsx":\{enumerable:!0,get:\(\)=>\w+\(\w+\[\d+\]\)\(\w+\[(\d+)\],\w+\.paths\)\}/g)].map(([, file, of]) => [file!, [numbers.paths[numbers[of!]!] ?? []].flat()]));
const layouts = (file: string) => file.split('/').map((_, i, all) => [...all.slice(0, i), '_layout'].join('/')).filter((one) => own.has(one));

const files: string[] = [];
const place = (file: string) => (files.includes(file) ? files.indexOf(file) : files.push(file) - 1);
/** By its address: no name of a group, and none of an index. */
const addressOf = (file: string) => file.split('/').filter((part) => !/^\(.*\)$|^index$/.test(part)).join('/');
const pages = Object.fromEntries([...own].filter(([file]) => !/(?:^|\/)(?:_layout|\+[^/]*)$/.test(file)).map(([file, parts]) => [addressOf(file), [...new Set([...layouts(file).flatMap((one) => own.get(one)!), ...parts])].map(place)]));
if (!('' in pages) || Object.values(pages).some((parts) => !parts.length)) throw new Error('The build says no longer in this way which parts a page has: see scripts/first.mts');

const assets = (await readdir(path.join(root, 'assets'), { recursive: true })).map((name) => `/assets/${name.split(path.sep).join('/')}`).sort();
const named = (start: string) => {
  const found = assets.filter((name) => new RegExp(`/${start}\\.[0-9a-f]{32}\\.(?:png|woff2)$`).test(name));
  if (!found.length) throw new Error(`The build has no ${start}`);
  return found;
};
const starts = [...(await readFile(path.join(root, 'index.html'), 'utf8')).matchAll(/<script src="([^"]+)"/g)].map(([, src]) => src!);
if (!starts.length) throw new Error('The page of the build starts nothing');
const first = {
  starts,
  files,
  pages,
  letters: { every: named('Inter_\\w+'), arabic: named('IBMPlexSansArabic_\\w+') },
  /** English and then Arabic, each on light and then on dark. */
  logos: ['logo', 'logo-reverse', 'logo-ar', 'logo-ar-reverse'].flatMap(named),
};
await writeFile(path.join(root, 'first.json'), JSON.stringify(first));
console.log(`${Object.keys(pages).length} pages are made of ${files.length} parts`);
