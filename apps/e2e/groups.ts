/**
 * Holds that every group of browser tests in playwright.config.ts is run by a job of .github/workflows/ci.yml and by
 * `pnpm e2e`. A group in neither would never fail. The pictures of a phase's review are looked at by a person and aren't one.
 *
 *   node groups.ts
 */
import { readFileSync } from 'node:fs';

const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8');
const all = (text: string, one: RegExp) => new Set([...text.matchAll(one)].map((m) => m[1]!));

const groups = all(read('playwright.config.ts'), /^\s*(?:\{ )?name: '([\w-]+)',/gm);
groups.delete('screenshots');

let missing = 0;
for (const [where, text] of [['ci.yml', read('../../.github/workflows/ci.yml')], ['`pnpm e2e`', read('package.json')]] as const) {
  const run = all(text, /--project=([\w-]+)/g);
  for (const group of groups) {
    if (run.has(group)) continue;
    console.error(`${group} is run by nothing in ${where}`);
    missing++;
  }
}
console.log(`${groups.size} groups of browser tests, ${missing} missing`);
process.exit(missing ? 1 : 0);
