import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DRAFTS, draftName, type DraftKind, type Whose } from './names';

/** One browser: what it stores for the app is every tab's, and each other tab hears of a change. */
let device: Map<string, string>;
let tabs: ((event: { key: string | null }) => void)[][];
let full: boolean;

async function openTab() {
  const heard: (typeof tabs)[number] = [];
  tabs.push(heard);
  const tell = (key: string) => tabs.filter((tab) => tab !== heard).forEach((tab) => tab.forEach((on) => on({ key })));
  vi.resetModules();
  const asks = new Set<unknown>();
  vi.stubGlobal('addEventListener', (kind: string, on: (typeof heard)[number]) => void (kind === 'storage' ? heard.push(on) : kind === 'beforeunload' && asks.add(on)));
  vi.stubGlobal('removeEventListener', (_kind: string, on: unknown) => void asks.delete(on));
  vi.stubGlobal('localStorage', {
    get length() {
      return device.size;
    },
    key: (i: number) => [...device.keys()][i] ?? null,
    getItem: (key: string) => device.get(key) ?? null,
    setItem: (key: string, value: string) => {
      if (full) throw new Error('QuotaExceededError');
      device.set(key, value);
      tell(key);
    },
    removeItem: (key: string) => (device.delete(key), tell(key)),
  });
  const { keepFor, clearLocalData } = await import('../lib/query');
  return { ...(await import('./store')), keepFor, clearLocalData, /** Whether the browser asks before it closes this tab. */ asks: () => asks.size > 0 };
}

const LAYLA: Whose = { person: 'layla', organisation: 'elm', project: 'qpp' };
const at = (whose: Whose | null = LAYLA, kind: DraftKind = 'entry', record = 'new') => draftName(kind, record, whose);
const RISK = { title: 'The client may cancel the second phase', cause: 'The budget is cut' };
const words = () => [...device].filter(([key]) => key.includes('draft.')).map(([, value]) => value);

beforeEach(() => {
  device = new Map();
  tabs = [];
  full = false;
});
afterEach(() => vi.unstubAllGlobals());

describe('what a draft is called', () => {
  it('says who writes, in which organisation and project, what kind it is and about which record', () => {
    const others = [
      at(),
      at({ ...LAYLA, person: 'yousef' }),
      at({ ...LAYLA, organisation: 'other' }),
      at({ ...LAYLA, project: 'second' }),
      at({ ...LAYLA, project: null }),
      at(LAYLA, 'lesson'),
      at(LAYLA, 'entry', 'r1'),
      at(null),
    ];
    expect(new Set(others).size).toBe(others.length);
  });

  it('belongs to the organisation where its record does, whichever project is open', () => {
    expect(at({ ...LAYLA, project: 'second' }, 'libraryItem')).toBe(at(LAYLA, 'libraryItem'));
    expect(at({ ...LAYLA, organisation: 'other' }, 'libraryItem')).not.toBe(at(LAYLA, 'libraryItem'));
  });
});

describe('a draft', () => {
  it('is there again, whole, after the app was closed, and is gone once it is let go', async () => {
    const before = await openTab();
    await before.keepFor('layla');
    before.writeDraft(at(), RISK);
    const after = await openTab();
    await after.keepFor('layla');
    expect(after.draftAt(at())).toEqual(RISK);
    // The same object each time it is asked for, or a page that shows it would never come to rest.
    expect(after.draftAt(at())).toBe(after.draftAt(at()));
    expect(after.draftAt(at({ ...LAYLA, project: 'second' }))).toBeUndefined();
    after.dropDraft(at());
    expect(after.draftAt(at())).toBeUndefined();
    expect(words()).toEqual([]);
  });

  it('keeps what was typed while it was being sent', async () => {
    const tab = await openTab();
    await tab.keepFor('layla');
    tab.writeDraft(at(), RISK);
    const more = { ...RISK, title: 'The client may cancel the second phase in May' };
    tab.writeDraft(at(), more);
    tab.dropDraft(at(), RISK);
    expect(tab.draftAt(at())).toEqual(more);
    tab.dropDraft(at(), more);
    expect(tab.draftAt(at())).toBeUndefined();
    expect(words()).toEqual([]);
  });

  it('that says again what stood there is kept nowhere but in the field', async () => {
    const tab = await openTab();
    await tab.keepFor('layla');
    tab.writeDraft(at(), RISK);
    tab.writeDraft(at(), { title: 'As it was ' }, false);
    expect(tab.draftAt(at())).toEqual({ title: 'As it was ' });
    expect(words()).toEqual([]);
    expect(tab.draftsAlone()).toBe(false);
  });

  it('that another tab sent is not offered here again, and what it wrote on is', async () => {
    const one = await openTab();
    await one.keepFor('layla');
    const other = await openTab();
    await other.keepFor('layla');
    one.writeDraft(at(), RISK);
    expect(other.draftAt(at())).toEqual(RISK);
    const looked = vi.fn();
    other.watchDrafts(looked);
    one.writeDraft(at(), { title: 'The client cancels' });
    expect(other.draftAt(at())).toEqual({ title: 'The client cancels' });
    one.dropDraft(at());
    expect(other.draftAt(at())).toBeUndefined();
    expect(looked).toHaveBeenCalledTimes(2);
  });

  it('goes when the person signs out, in every tab, and nothing that comes later is written back', async () => {
    const one = await openTab();
    await one.keepFor('layla');
    const other = await openTab();
    await other.keepFor('layla');
    one.writeDraft(at(), RISK);
    other.writeDraft(at(LAYLA, 'comment', 't1'), { text: 'Ask Dana', files: [] });
    await one.clearLocalData({ signedOut: true });
    expect([...device.keys()].filter((key) => key.includes('draft'))).toEqual([]);
    for (const tab of [one, other]) {
      expect(tab.draftAt(at())).toBeUndefined();
      expect(tab.draftAt(at(LAYLA, 'comment', 't1'))).toBeUndefined();
    }
    // A file that was on its way.
    other.writeDraft(at(LAYLA, 'comment', 't1'), { text: '', files: [{ id: 'f1' }] });
    expect(words()).toEqual([]);
  });

  it('waits on the device for the same person where their session ran out by itself, and for nobody else', async () => {
    const before = await openTab();
    await before.keepFor('layla');
    before.writeDraft(at(), RISK);
    before.writeDraft(at(LAYLA, 'review', 'r1'), 'I should have asked for the date first');
    await before.clearLocalData();
    // Nothing of it is shown while nobody is signed in.
    expect(before.draftAt(at())).toBeUndefined();
    const after = await openTab();
    await after.keepFor('layla');
    expect(after.draftAt(at())).toEqual(RISK);
    // The device never had what is private.
    expect(after.draftAt(at(LAYLA, 'review', 'r1'))).toBeUndefined();
    await after.clearLocalData();
    await (await openTab()).keepFor('yousef');
    expect(words()).toEqual([]);
  });

  it('is nobody else’s on the same device', async () => {
    const tab = await openTab();
    await tab.keepFor('layla');
    tab.writeDraft(at(), RISK);
    const next = await openTab();
    await next.keepFor('yousef');
    expect(next.draftAt(at({ ...LAYLA, person: 'yousef' }))).toBeUndefined();
    expect(next.draftAt(at())).toBeUndefined();
  });

  it('that the device can’t take stays in memory, and says that it would be lost', async () => {
    const tab = await openTab();
    await tab.keepFor('layla');
    full = true;
    tab.writeDraft(at(), RISK);
    expect(tab.draftAt(at())).toEqual(RISK);
    expect(tab.draftsAlone()).toBe(true);
    expect(tab.asks()).toBe(true);
    full = false;
    tab.writeDraft(at(), RISK);
    expect(tab.draftsAlone()).toBe(false);
    expect(tab.asks()).toBe(false);
  });

  it('written by nothing the app knows is as good as none', async () => {
    const tab = await openTab();
    await tab.keepFor('layla');
    device.set(`almodeer.${at()}`, '{"title":');
    expect(tab.draftAt(at())).toBeUndefined();
  });
});

describe('what stays in memory alone', () => {
  it('is the private review, what is begun from somebody’s message, how sure somebody is, and the words that go with that', () => {
    expect(Object.entries(DRAFTS).flatMap(([kind, { on }]) => (on === 'memory' ? [kind] : []))).toEqual(['review', 'fromMessage', 'ownAnswer', 'habit', 'checkIn', 'landing']);
  });

  it.each(['review', 'fromMessage', 'ownAnswer', 'habit', 'checkIn', 'landing'] as const)('%s: never on the device, there again in this tab, and gone with the person', async (kind) => {
    const tab = await openTab();
    await tab.keepFor('layla');
    const name = at(LAYLA, kind, 'x1');
    tab.writeDraft(name, 'I should have asked for the date first');
    expect([...device.values()].join()).not.toContain('asked for the date');
    expect(tab.draftAt(name)).toBe('I should have asked for the date first');
    expect([tab.draftsAlone(), tab.asks()]).toEqual([true, true]);
    await tab.clearLocalData();
    expect(tab.draftAt(name)).toBeUndefined();
    expect([tab.draftsAlone(), tab.asks()]).toEqual([false, false]);
  });

  it('is also all that is written where nobody is signed in', async () => {
    const tab = await openTab();
    tab.writeDraft(at(null, 'packAnswer', 'p1'), { exceptions: 'The manuals' });
    expect(words()).toEqual([]);
    expect(tab.draftAt(at(null, 'packAnswer', 'p1'))).toEqual({ exceptions: 'The manuals' });
  });
});
