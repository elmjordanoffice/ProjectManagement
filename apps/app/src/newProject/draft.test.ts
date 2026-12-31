import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { draftKey, emptyDraft, type Draft } from './draft';

/** What this device keeps of a project that is being started: its words. Its files are with the server. */
const KEY = draftKey('org', 'person');

describe('a project being started, once the app was closed', () => {
  let device: Map<string, string>;
  let tabs: ((event: { key: string | null }) => void)[][];
  /** The app opened anew in one browser, whose tabs hear what the others store. */
  const open = async () => {
    const heard: (typeof tabs)[number] = [];
    tabs.push(heard);
    const tell = (key: string) => tabs.filter((tab) => tab !== heard).forEach((tab) => tab.forEach((on) => on({ key })));
    vi.resetModules();
    vi.stubGlobal('addEventListener', (kind: string, on: (typeof heard)[number]) => void (kind === 'storage' && heard.push(on)));
    vi.stubGlobal('removeEventListener', () => undefined);
    vi.stubGlobal('localStorage', {
      get length() {
        return device.size;
      },
      key: (i: number) => [...device.keys()][i] ?? null,
      getItem: (key: string) => device.get(key) ?? null,
      setItem: (key: string, value: string) => (device.set(key, value), tell(key)),
      removeItem: (key: string) => (device.delete(key), tell(key)),
    });
    const { keepFor, clearLocalData } = await import('../lib/query');
    await keepFor('person');
    return { ...(await import('./draft')), clearLocalData };
  };
  const clause = { value: '2027-01-03', clause: '2.1', quote: '3 January 2027', text: 'The Agreement starts on 3 January 2027.', document: 'contract' };
  const filled = (over: Partial<Draft> = {}): Draft => {
    const draft = emptyDraft('Sarab Systems');
    const people = [{ key: 'new-1', name: 'Noura Saad', email: '', roleTitle: '', role: 'team' as const }];
    return { ...draft, step: 'people', ...over, form: { ...draft.form, name: 'Refill app', code: 'RA', startsOn: '2027-01-03', people, fromContract: { startsOn: clause } } };
  };
  beforeEach(() => {
    device = new Map();
    tabs = [];
  });
  afterEach(() => vi.unstubAllGlobals());

  it('is there again at the step it was left at, with everything that was written', async () => {
    (await open()).keepDraft(KEY, filled({ taken: ['QPP'], filledBy: 'contract' }));
    expect((await open()).draftOf(KEY)).toEqual(filled({ taken: ['QPP'], filledBy: 'contract' }));
  });

  it('leaves behind what an earlier version of the app kept with it, and has what that didn’t know', async () => {
    const { filledBy: _none, ...known } = filled({ step: 'details' });
    const earlier = { ...known, form: { ...known.form, files: [{ key: 'a' }] }, reading: 'done', ways: [], refused: {}, away: [{ name: 'contract.docx', kind: 'contract' }] } as unknown as Draft;
    (await open()).keepDraft(KEY, earlier);
    expect((await open()).draftOf(KEY)).toEqual(filled({ step: 'details' }));
  });

  it('is gone with its project, with “Start over” and with whoever signs out, on this device as well', async () => {
    const one = await open();
    one.keepDraft(KEY, filled());
    one.keepDraft(KEY, null);
    expect((await open()).draftOf(KEY)).toBeUndefined();
    const two = await open();
    two.keepDraft(KEY, filled());
    // A session that ran out is no such thing: it waits for the same person.
    await two.clearLocalData();
    expect(two.draftOf(KEY)).toBeUndefined();
    const three = await open();
    expect(three.draftOf(KEY)).toEqual(filled());
    await three.clearLocalData({ signedOut: true });
    expect(three.draftOf(KEY)).toBeUndefined();
    expect([...device.keys()].filter((key) => key.includes('draft'))).toEqual([]);
  });

  it('is one draft in two tabs: each has what the other wrote, and lets go once it was sent', async () => {
    const [here, there] = [await open(), await open()];
    here.keepDraft(KEY, filled());
    const theirs = there.draftOf(KEY)!;
    there.keepDraft(KEY, { ...theirs, form: { ...theirs.form, client: 'Wadi Ghaim' } });
    expect(here.draftOf(KEY)).toMatchObject({ step: 'people', form: { client: 'Wadi Ghaim', name: 'Refill app' } });
    there.keepDraft(KEY, null);
    expect(here.draftOf(KEY)).toBeUndefined();
  });
});
