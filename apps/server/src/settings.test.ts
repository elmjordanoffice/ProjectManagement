/** docs/settings.md is the one list of settings, so it must name each one the code reads, and no other. */
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { SETTINGS } from './env';

const root = fileURLToPath(new URL('../../../', import.meta.url));
/** What a copy runs: the server, the packages it is built from and the web app, without their tests. */
const RUNS = ['apps/server/src', 'apps/app/src', 'apps/app/app', ...readdirSync(path.join(root, 'packages')).map((name) => `packages/${name}/src`)];
/** What the operating system says, which nobody sets for Almodeer. */
const THE_SYSTEMS = new Set(['HOME', 'PATH']);

const sources = RUNS.flatMap((folder) =>
  readdirSync(path.join(root, folder), { recursive: true, withFileTypes: true })
    .filter((f) => f.isFile() && /\.tsx?$/.test(f.name) && !/\.test\.tsx?$/.test(f.name))
    .map((f) => readFileSync(path.join(f.parentPath, f.name), 'utf8')),
);

function readByTheCode(): Set<string> {
  const found = new Set<string>(SETTINGS);
  for (const text of sources) {
    for (const [, name] of text.matchAll(/\b(?:env|source|given)\??\.([A-Z][A-Z0-9]*(?:_[A-Z0-9]+)*)\b/g)) found.add(name!);
    // Taken apart: `const { AWS_ACCESS_KEY_ID: id } = env`.
    for (const [, names] of text.matchAll(/\{([^{}]*)\} = (?:process\.)?(?:env|source)\b/g)) for (const [name] of names!.matchAll(/\b[A-Z][A-Z0-9]*(?:_[A-Z0-9]+)+\b/g)) found.add(name);
    // Read by a name kept beside the thing it is for (deploy.ts).
    for (const [, name] of text.matchAll(/\b(?:urlKey|passwordKey): '([A-Z_]+)'/g)) found.add(name!);
  }
  for (const name of THE_SYSTEMS) found.delete(name);
  return found;
}

describe('docs/settings.md', () => {
  const page = readFileSync(path.join(root, 'docs/settings.md'), 'utf8');
  const named = new Set([...page.matchAll(/`([A-Z][A-Z0-9]*(?:_[A-Z0-9]+)*)`/g)].map(([, name]) => name!));

  it('names every setting the code reads, and none it does not', () => {
    const read = readByTheCode();
    expect(read.size).toBeGreaterThan(50);
    expect([...read].filter((name) => !named.has(name)).sort()).toEqual([]);
    expect([...named].filter((name) => !read.has(name)).sort()).toEqual([]);
  });

  it('says of every setting refused in production that it is never for a real copy', () => {
    const refused = [...readFileSync(path.join(root, 'apps/server/src/env.ts'), 'utf8').matchAll(/([A-Z_]+)(?:=\S+)? is set in production\./g)].map(([, name]) => name!);
    const never = page.slice(page.indexOf('## Never on a real copy'));
    expect(refused.length).toBeGreaterThan(4);
    for (const name of refused) expect(never).toContain(`\`${name}\``);
  });

  it('is the page the server’s own messages send people to', () => {
    for (const page of ['docs/settings.md', 'docs/deploy.md']) expect(readFileSync(path.join(root, page), 'utf8').length).toBeGreaterThan(1_000);
  });
});
