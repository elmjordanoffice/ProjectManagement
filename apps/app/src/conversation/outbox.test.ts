import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('react-native', () => ({ Platform: { OS: 'web' } }));

/** The app as it is loaded in one tab, whose own store lives on from one time to the next. */
async function loaded(stored: Map<string, string>) {
  vi.resetModules();
  vi.stubGlobal('sessionStorage', { getItem: (key: string) => stored.get(key) ?? null, setItem: (key: string, words: string) => void stored.set(key, words), removeItem: (key: string) => void stored.delete(key) });
  const drafts = await import('../task/drafts');
  const { outbox } = await import('./outbox');
  return { ...drafts, outbox };
}

const file = { id: 'f1', channelId: 'c1', name: 'Site plan.pdf', size: 2048, kind: 'file' as const };
const message = { id: 'm1', replyTo: null, text: 'As asked: #Interface list', named: [{ title: 'Interface list', ref: { type: 'plan_task' as const, id: 't1' } }], files: [file] };

describe('what the server hasn’t taken yet', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('is there after the app was loaded again for a new version, with its files and the records it names', async () => {
    const stored = new Map<string, string>();
    const before = await loaded(stored);
    before.outbox.put('p1', { ...message, failed: { why: 'The channel is closed.' } });
    expect(before.holdDrafts('layla')).toBe(true);
    const after = await loaded(stored);
    expect(after.outbox.all('p1')).toEqual([]);
    after.takeDrafts('layla');
    expect(after.outbox.all('p1')).toEqual([{ ...message, failed: { why: 'The channel is closed.' } }]);
  });

  it('is on its way only where this time of loading sent it', async () => {
    const stored = new Map<string, string>();
    const before = await loaded(stored);
    before.outbox.put('p1', { ...message, failed: null });
    expect(before.outbox.all('p1')[0]!.failed).toBeNull();
    before.holdDrafts('layla');
    const after = await loaded(stored);
    after.takeDrafts('layla');
    expect(after.outbox.all('p1')[0]!.failed).toEqual({ why: null });
    after.outbox.put('p1', { ...message, failed: null });
    expect(after.outbox.all('p1').map((one) => one.failed)).toEqual([null]);
    after.outbox.take('p1', 'm1');
    expect(after.outbox.all('p1')).toEqual([]);
  });

  it('is gone with whoever wrote it', async () => {
    const { outbox, forgetDrafts } = await loaded(new Map());
    outbox.put('p1', { ...message, failed: null });
    forgetDrafts();
    expect(outbox.all('p1')).toEqual([]);
  });
});
