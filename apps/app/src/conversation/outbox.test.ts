import { afterEach, describe, expect, it, vi } from 'vitest';
import { draftName } from '../drafts/names';

vi.mock('react-native', () => ({ Platform: { OS: 'web' } }));
// Whose place it is, the tests say by its name.
vi.mock('../state/session', () => ({ useSessionIfAny: () => null }));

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
  const { keepFor, clearLocalData } = await import('../lib/query');
  await keepFor('layla');
  const { outbox } = await import('./outbox');
  return { outbox, clearLocalData };
}

const place = (project: string) => draftName('outbox', 'messages', { person: 'layla', organisation: 'elm', project });
const P1 = place('p1');
const file = { id: 'f1', channelId: 'c1', name: 'Site plan.pdf', size: 2048, kind: 'file' as const };
const message = { id: 'm1', replyTo: null, text: 'As asked: #Interface list', named: [{ title: 'Interface list', ref: { type: 'plan_task' as const, id: 't1' } }], files: [file] };

describe('what the server hasn’t taken yet', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('is there after the app was loaded again, with its files and the records it names, in its own project alone', async () => {
    const device = new Map<string, string>();
    const before = await loaded(device);
    before.outbox.put(P1, { ...message, failed: { why: 'The channel is closed.' } });
    const after = await loaded(device);
    expect(after.outbox.all(P1)).toEqual([{ ...message, failed: { why: 'The channel is closed.' } }]);
    expect(after.outbox.all(place('p2'))).toEqual([]);
  });

  it('is on its way only where this time of loading sent it', async () => {
    const device = new Map<string, string>();
    const before = await loaded(device);
    before.outbox.put(P1, { ...message, failed: null });
    expect(before.outbox.all(P1)[0]!.failed).toBeNull();
    const after = await loaded(device);
    expect(after.outbox.all(P1)[0]!.failed).toEqual({ why: null });
    after.outbox.put(P1, { ...message, failed: null });
    expect(after.outbox.all(P1).map((one) => one.failed)).toEqual([null]);
    after.outbox.take(P1, 'm1');
    expect(after.outbox.all(P1)).toEqual([]);
    expect((await loaded(device)).outbox.all(P1)).toEqual([]);
  });

  it('is gone with whoever wrote it', async () => {
    const { outbox, clearLocalData } = await loaded(new Map());
    outbox.put(P1, { ...message, failed: null });
    await clearLocalData();
    expect(outbox.all(P1)).toEqual([]);
  });
});
