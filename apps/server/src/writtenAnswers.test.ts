import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { aiFromEnv } from '@almodeer/ai';
import { afterAll, expect, it } from 'vitest';
import { writtenAnswers } from './writtenAnswers';

const folder = mkdtempSync(path.join(tmpdir(), 'answers-'));
afterAll(() => rmSync(folder, { recursive: true }));

it('reads the answers from the module that is named', async () => {
  const file = path.join(folder, 'answers.mjs');
  writeFileSync(file, 'export const fixtures = { ask: () => ({}) };');
  expect(Object.keys((await writtenAnswers(file))!)).toEqual(['ask']);
  expect(await writtenAnswers(undefined)).toBeUndefined();
});

it('leaves Deputy off where the module isn’t there, and lets the copy start', async () => {
  const none = await writtenAnswers(path.join(folder, 'nowhere.mjs'));
  expect(none).toBeUndefined();
  expect(aiFromEnv({ AI_PROVIDER: 'fixture', NODE_ENV: 'test' }, none)).toMatchObject({ available: false, reason: 'no_fixtures' });
});
