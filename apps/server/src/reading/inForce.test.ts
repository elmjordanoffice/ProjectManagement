import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { expect, it } from 'vitest';

/** Those that name the state themselves, each with the reason why. */
const OTHERWISE: Record<string, string> = {
  'reading/byHand.ts': 'what somebody types is held against the reading that is shown, which before any has finished is the one under way',
  'reading/shared.ts': 'says it for all the others',
  'routers/projects.ts': 'counts the confirmed ones among those in force',
  'routers/reading.ts': 'shows whether the fact that was typed, which a read one repeats, still stands',
};

/** A reading keeps the confirmations of its facts when a newer one takes its place, so "confirmed" alone counts what the contract no longer says. */
it('asks in one place which reading holds, wherever confirmed facts are read', () => {
  const root = join(import.meta.dirname, '..');
  const asking = (readdirSync(root, { recursive: true, encoding: 'utf8' }) as string[])
    .filter((file) => file.endsWith('.ts') && !file.endsWith('.test.ts'))
    .map((file) => relative(root, join(root, file)))
    .filter((file) => {
      const code = readFileSync(join(root, file), 'utf8');
      return /(from|join) contract_item\b/.test(code) && /review_status\s+in\s+\('confirmed'/.test(code);
    });
  expect(asking.sort()).toEqual(Object.keys(OTHERWISE).sort());
});
