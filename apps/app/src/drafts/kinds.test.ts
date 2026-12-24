import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { expect, it } from 'vitest';
import { DRAFTS } from './names';

const SRC = join(import.meta.dirname, '..');
const files = (dir: string): string[] => readdirSync(dir).flatMap((name) => (statSync(join(dir, name)).isDirectory() ? files(join(dir, name)) : [join(dir, name)]));

it('every kind of draft is written somewhere in the app', () => {
  const code = files(SRC).filter((file) => /\.tsx?$/.test(file) && !file.includes('.test.') && !file.startsWith(import.meta.dirname));
  const named = new Set(code.flatMap((file) => [...readFileSync(file, 'utf8').matchAll(/(?:use\w+|draftName)(?:<(?:[^()]|\([^)]*\))*?>)?\(\s*'(\w+)'/g)].map((found) => found[1])));
  expect(Object.keys(DRAFTS).filter((kind) => !named.has(kind))).toEqual([]);
});
