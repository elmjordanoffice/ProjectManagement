import { existsSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { brotliCompressSync, constants } from 'node:zlib';
import { describe, expect, it } from 'vitest';

const ROOT = path.resolve(import.meta.dirname, '../../../..');
const at = (file: string) => path.join(ROOT, file);
const isFile = (file: string) => existsSync(at(file)) && statSync(at(file)).isFile();

/** The file a line of code means, or null where it is somebody else's package. */
function fileOf(from: string, name: string): string | null {
  const own = /^@almodeer\/([^/]+)(?:\/(.+))?$/.exec(name);
  if (!own && !name.startsWith('.')) return null;
  const whole = own ? `packages/${own[1]}/src/${own[2] ?? 'index'}` : path.join(path.dirname(from), name);
  return ['.web.tsx', '.web.ts', '.tsx', '.ts', '/index.ts', ''].map((end) => whole + end).find(isFile) ?? null;
}

/** What a file brings with it: neither types nor what is asked for later. */
function bringsOf(file: string): string[] {
  if (!/\.tsx?$/.test(file)) return [];
  const lines = readFileSync(at(file), 'utf8').matchAll(/^(?:import|export)\s+(?:(type\s+)?([\w*{][^;'"=(]*?)\s+from\s+)?'([^']+)'/gm);
  return [...lines].flatMap(([, type, names, name]) => {
    const all = /^\{([^}]*)\}$/.exec(names ?? '')?.[1]?.split(',').map((one) => one.trim()).filter(Boolean);
    const brought = type || all?.every((one) => one.startsWith('type ')) ? null : fileOf(file, name!);
    return brought ? [brought] : [];
  });
}

/** Every file that comes with these, each with the one that brings it. */
function reachOf(entries: string[]): Map<string, string | null> {
  const by = new Map<string, string | null>(entries.map((file) => [file, null]));
  for (const [file] of by) for (const brought of bringsOf(file)) if (!by.has(brought)) by.set(brought, file);
  return by;
}

/** These hold everything of their kind, so one name out of them brings all of it. */
const WHOLE = ['apps/app/src/kit/index.ts', 'apps/app/src/drawings/index.ts', 'apps/app/src/ui/index.ts', 'packages/charts/src/index.ts', 'packages/domain/src/index.ts', 'packages/schedule/src/index.ts'];

/** What the code in these files weighs as it travels, counted from the source: more than a build makes of it, as names and comments are still whole. */
const weightOf = (files: Iterable<string>) => Math.round(brotliCompressSync([...files].filter((file) => /\.tsx?$/.test(file)).map((file) => readFileSync(at(file), 'utf8')).join('\n'), { params: { [constants.BROTLI_PARAM_QUALITY]: 5 } }).length / 1000);

/**
 * The most each may weigh, in thousands of bytes: what it weighed on 24 December 2026 and a twentieth more, so that a big new
 * part or many new words are noticed. Over it, look first for what this page neither draws nor says; where all of it is
 * needed, the number goes up, with the reason beside it.
 */
const PAGES = [
  // 827: the words of every page in both languages are 559 of it, and the kit's own look most of the rest.
  ['sign-in', 870],
  // 878: the paper and the drawings of a report's charts as well.
  ['r/[token]', 920],
  // 890: who is signed in, the ways in and the forms of an invitation as well.
  ['invite/[id]', 935],
] as const;

describe('the first load', () => {
  it.each(PAGES)('of %s brings the parts it draws and not the whole kit, for somebody who has nothing of the app yet', (page, most) => {
    const by = reachOf(['apps/app/app/_layout.tsx', `apps/app/app/${page}.tsx`]);
    // It does follow what a page takes: a part of the kit, and a package.
    expect([...by.keys()]).toEqual(expect.arrayContaining(['apps/app/src/kit/look.tsx', 'packages/i18n/src/index.ts']));
    expect(WHOLE.filter(isFile)).toEqual(WHOLE);
    expect(WHOLE.flatMap((whole) => (by.has(whole) ? [`${by.get(whole)} brings ${whole}`] : []))).toEqual([]);
    expect(weightOf(by.keys())).toBeLessThanOrEqual(most);
  });
});
