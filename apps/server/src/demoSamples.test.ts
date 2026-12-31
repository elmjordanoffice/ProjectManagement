import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterAll, expect, it, vi } from 'vitest';
import { demoSamples } from './demoSamples';

const folder = mkdtempSync(path.join(tmpdir(), 'samples-'));
afterAll(() => rmSync(folder, { recursive: true }));
const written = path.join(folder, 'said.txt');
const program = (name: string, code: string) => {
  const file = path.join(folder, name);
  writeFileSync(file, code);
  return file;
};
const said = async (run: () => Promise<void>) => {
  const out = vi.spyOn(process.stdout, 'write').mockReturnValue(true);
  const err = vi.spyOn(process.stderr, 'write').mockReturnValue(true);
  await run();
  const lines = [...out.mock.calls, ...err.mock.calls].map(([line]) => String(line)).join('');
  vi.restoreAllMocks();
  return lines;
};

it('runs the program with the owner’s address, which the server itself no longer holds', async () => {
  const file = program('adds.mjs', `import { writeFileSync } from 'node:fs'; writeFileSync(${JSON.stringify(written)}, process.env.DATABASE_OWNER_URL);`);
  expect(await said(() => demoSamples('postgres://owner@db/almodeer', file))).toBe('');
  expect(readFileSync(written, 'utf8')).toBe('postgres://owner@db/almodeer');
  expect(process.env.DATABASE_OWNER_URL).not.toBe('postgres://owner@db/almodeer');
});

it('lets the copy start when a sample can’t be made, and says so', async () => {
  expect(await said(() => demoSamples('postgres://owner@db/almodeer', program('fails.mjs', 'process.exit(3)')))).toContain('start.samples_not_added');
});

it('does nothing in an image built without the samples', async () => {
  expect(await said(() => demoSamples('postgres://owner@db/almodeer', path.join(folder, 'nowhere.mjs')))).toBe('');
});
