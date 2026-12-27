import { afterEach, expect, it, vi } from 'vitest';
import { draftName } from '../drafts/names';

// Whose list it is, the test says by its name.
vi.mock('../state/session', () => ({ useSessionIfAny: () => null }));

// Read and compiled once here: on a machine with much to do, the first time takes longer than a test may.
await Promise.all([import('../lib/query'), import('./useTypedLines')]);

/** The app as it is loaded for whoever is signed in, on a device whose store lives on from one time to the next. */
async function loaded(device: Map<string, string>) {
  vi.resetModules();
  vi.stubGlobal('localStorage', {
    get length() {
      return device.size;
    },
    key: (i: number) => [...device.keys()][i] ?? null,
    getItem: (key: string) => device.get(key) ?? null,
    setItem: (key: string, words: string) => void device.set(key, words),
    removeItem: (key: string) => void device.delete(key),
  });
  const { keepFor } = await import('../lib/query');
  await keepFor('layla');
  return (await import('./useTypedLines')).typedLines;
}
afterEach(() => vi.unstubAllGlobals());

it('a line that was refused is there after the app was closed, and one that was on its way says that it may be there already', async () => {
  const backlog = draftName('typedLine', 'backlog sent', { person: 'layla', organisation: 'elm', project: 'p1' });
  const device = new Map<string, string>();
  const before = await loaded(device);
  const refused = { id: 'l1', line: 'Ask before the pharmacy closes', as: 'story', why: { words: 'The connection was lost.' } };
  const going = { id: 'l2', line: 'Show how long the walk is', as: 'bug', why: null };
  before.put(backlog, refused);
  before.put(backlog, going);
  expect(before.all(backlog)).toEqual([refused, going]);
  const after = await loaded(device);
  expect(after.all(backlog)).toEqual([refused, { ...going, why: 'closed' }]);
  // Asked for again, it is on its way, with the kind it was typed as.
  after.put(backlog, going);
  expect(after.all(backlog)).toEqual([refused, going]);
  after.take(backlog, 'l2');
  expect((await loaded(device)).all(backlog)).toEqual([refused]);
});
