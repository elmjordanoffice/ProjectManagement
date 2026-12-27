/**
 * Everything the app keeps on the device: it carries the person and goes when they sign out, or it is on the short list of what
 * stays (`STAYS` in local.ts), with the reason. The compiler refuses a name that is neither. Read here from the source is what it
 * can't see: that nothing goes round `local`, and that no name of a person's is made anywhere but in one place.
 */
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { kept, keptKey } from './kept';
import { STAYS, local, type DeviceKey } from './local';

const app = path.resolve(import.meta.dirname, '../..');
const files = ['app', 'src'].flatMap((folder) =>
  readdirSync(path.join(app, folder), { recursive: true, encoding: 'utf8' })
    .filter((file) => /\.tsx?$/.test(file) && !/\.test\.ts$/.test(file))
    .map((file) => path.join(folder, file)),
);
const source = new Map(files.map((file) => [file, readFileSync(path.join(app, file), 'utf8')]));
const where = (words: RegExp) => [...source].filter(([, text]) => words.test(text)).map(([file]) => file);

/** The browser's own stores, and who writes them: each with whose it is. */
const STORES: Record<string, string> = {
  'src/lib/local.ts': 'by a name, which this test is about',
  'src/lib/kv.ts': 'the copy of the pages, which names its account inside and goes on signing out (query.ts)',
  'src/lib/tab.ts': 'in this tab: the organisation and the project it is on, under the person, and a language or a look no account has yet; gone with them',
  'src/lib/owner.ts': 'in this tab: whose session ran out on the page it stands on, until the next one has signed in',
  'src/lib/renew.ts': 'in this tab: when the app last loaded itself again',
};

describe('what the device keeps', () => {
  it('is written in these places and no others', () => {
    expect(where(/\b(localStorage|sessionStorage|indexedDB|document\.cookie|caches\.open|navigator\.storage)\b/).sort()).toEqual(Object.keys(STORES).sort());
  });

  it('has a name that is made in one place, or is on the list of what stays', () => {
    // The type is in the one file and the maker in the other.
    expect(where(/['"`]kept\./).sort()).toEqual(['src/lib/kept.ts', 'src/lib/local.ts']);
    expect(where(/\b(as|satisfies) (KeptKey|DeviceKey)\b/)).toEqual(['src/lib/local.ts']);
    // Every plain name the app writes or reads.
    const named = [...source.values()].flatMap((text) => [...text.matchAll(/\blocal\.[gs]et\(\s*['"]([^'"]+)['"]/g)].map(([, key]) => key!));
    expect(named.length).toBeGreaterThan(3);
    expect(named.filter((key) => !(key in STAYS))).toEqual([]);
    // Anything else is refused as the app is built.
    // @ts-expect-error A name that is nobody's and not on the list.
    const refused: DeviceKey = 'letter.qpp.questions';
    expect(refused in STAYS).toBe(false);
  });

  it('has a reason for each that stays', () => {
    expect(Object.entries(STAYS).filter(([, why]) => why.length < 20)).toEqual([]);
  });

  it('is under the person, so that nobody opens what another wrote', () => {
    kept.set(keptKey('layla', 'qpp', 'letter.questions'), 'Dear Dana');
    expect(kept.get(keptKey('omar', 'qpp', 'letter.questions'))).toBeNull();
    local.forgetAll();
    expect(kept.get(keptKey('layla', 'qpp', 'letter.questions'))).toBeNull();
  });
});
