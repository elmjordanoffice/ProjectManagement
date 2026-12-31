import { mkdirSync, mkdtempSync, rmSync, statSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { handOver } from './handOver';

let folder: string;
let given: string[];
const give = (what: string, uid: number, gid: number) => void given.push(`${path.relative(folder, what) || '.'} to ${uid}:${gid}`);

beforeEach(() => {
  given = [];
  folder = mkdtempSync(path.join(tmpdir(), 'hand-over-'));
  for (const company of ['one', 'two']) {
    mkdirSync(path.join(folder, company));
    writeFileSync(path.join(folder, company, 'a.bin'), company);
  }
});
afterEach(() => rmSync(folder, { recursive: true }));

it('hands over what an earlier image’s user left, each company’s folder after its files and the whole of it last', () => {
  handOver(folder, 10001, 10002, give);
  expect(given).toEqual(['one/a.bin to 10001:10002', 'one to 10001:10002', 'two/a.bin to 10001:10002', 'two to 10001:10002', '. to 10001:10002']);
});

it('passes over a company’s folder that is theirs already', () => {
  const mine = statSync(folder).uid;
  handOver(folder, mine, mine, give);
  expect(given).toEqual([`. to ${mine}:${mine}`]);
});

it('goes nowhere a link leads', () => {
  const elsewhere = mkdtempSync(path.join(tmpdir(), 'hand-over-other-'));
  writeFileSync(path.join(elsewhere, 'b.bin'), 'not ours');
  symlinkSync(elsewhere, path.join(folder, 'three'));
  handOver(folder, 10001, 10001, give);
  expect(given.filter((line) => line.startsWith('three'))).toEqual([]);
  rmSync(elsewhere, { recursive: true });
});
