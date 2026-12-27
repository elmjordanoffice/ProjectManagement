import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { PickedFile } from '../lib/files';
import { held } from '../lib/renew';
import type { ReadContract } from './data';
import { draftKey, draftOf, emptyDraft, keepDraft, read, stop, type Draft, type File } from './draft';
import type { ContractDetail } from './form';

/** The project being started outlives its page, and its contract is read on meanwhile. */
const KEY = draftKey('org', 'person');
const CODES = new Set<string>();
const file = (key: string, kind: File['kind'] = 'contract'): File => ({ key, kind, name: `${key}.docx`, file: { name: `${key}.docx`, size: 1, uri: '', mimeType: null } satisfies PickedFile });
const at = (clause: string, value: string): ContractDetail => ({ value, clause, quote: value, text: value, document: 'contract' });
const found: ReadContract = { details: { name: at('1.1', 'Refill app'), client: at('1.1', 'Wadi Ghaim Pharmacies'), startsOn: at('2.1', '2027-01-03'), finishesOn: null }, ways: [{ clause: '3.1', quote: 'iterations', text: 'In iterations.', document: 'contract' }], refused: [] };
const begin = (over: Partial<Draft> = {}, files = [file('contract')]) => {
  const draft = emptyDraft('Sarab Systems');
  keepDraft(KEY, { ...draft, form: { ...draft.form, files }, ...over });
};
/** A reader that answers when it is told to. */
const waiting = () => {
  let answer!: (a: ReadContract | null) => void;
  const asked = new Promise<ReadContract | null>((done) => (answer = done));
  return { reader: () => asked, answer: async (a: ReadContract | null) => (answer(a), await asked, await Promise.resolve()) };
};

describe('a project being started', () => {
  afterEach(() => keepDraft(KEY, null));

  it('keeps the app from loading itself again over its files, which are the one thing that wouldn’t come back', () => {
    const empty = emptyDraft('Sarab Systems');
    keepDraft(KEY, { ...empty, form: { ...empty.form, name: 'Refill app' } });
    expect(held()).toBe(false);
    begin();
    expect(held()).toBe(true);
    keepDraft(KEY, null);
    expect(held()).toBe(false);
  });

  it('is read on while its page is closed, and opens at what was found', async () => {
    begin();
    const one = waiting();
    read(KEY, CODES, one.reader);
    expect(draftOf(KEY)).toMatchObject({ reading: 'busy', step: 'contract' });
    await one.answer(found);
    expect(draftOf(KEY)).toMatchObject({ reading: 'done', step: 'details', form: { name: 'Refill app', code: 'RA', startsOn: '2027-01-03' } });
    expect(draftOf(KEY)!.ways.map((w) => w.clause)).toEqual(['3.1']);
  });

  it('moves nobody who has gone on, and leaves what they typed', async () => {
    begin({ step: 'people' });
    keepDraft(KEY, { ...draftOf(KEY)!, form: { ...draftOf(KEY)!.form, client: 'Wadi Ghaim' } });
    const one = waiting();
    read(KEY, CODES, one.reader);
    await one.answer(found);
    expect(draftOf(KEY)).toMatchObject({ step: 'people', form: { client: 'Wadi Ghaim', name: 'Refill app' } });
  });

  it('lets go of an answer for files that were changed since, or that it was told to stop reading', async () => {
    begin();
    const [old, now] = [waiting(), waiting()];
    read(KEY, CODES, old.reader);
    read(KEY, CODES, now.reader);
    await old.answer(found);
    expect(draftOf(KEY)).toMatchObject({ reading: 'busy', form: { name: '' } });
    stop(KEY);
    await now.answer(found);
    expect(draftOf(KEY)).toMatchObject({ reading: 'stopped', step: 'contract', form: { name: '' } });
  });

  it('says of each file why it can’t be read, and stays with the contract when it is one of them', async () => {
    begin({}, [file('contract'), file('annex', 'annex')]);
    const one = waiting();
    read(KEY, CODES, one.reader);
    await one.answer({ ...found, details: { name: null, client: null, startsOn: null, finishesOn: null }, refused: [{ name: 'contract.docx', reason: 'scanned' }] });
    expect(draftOf(KEY)).toMatchObject({ reading: null, step: 'contract', refused: { contract: 'scanned' } });
    const two = waiting();
    read(KEY, CODES, two.reader);
    await two.answer({ ...found, refused: [{ name: 'annex.docx', reason: 'password' }] });
    expect(draftOf(KEY)).toMatchObject({ reading: 'done', step: 'details', refused: { annex: 'password' } });
  });

  it('says so when it couldn’t be read, and reads nothing once the contract is taken out or the draft is cleared', async () => {
    begin();
    const one = waiting();
    read(KEY, CODES, one.reader);
    await one.answer(null);
    expect(draftOf(KEY)).toMatchObject({ reading: 'failed', step: 'contract' });
    begin({ reading: 'done', ways: found.ways }, []);
    read(KEY, CODES, () => Promise.reject(new Error('nothing to read')));
    expect(draftOf(KEY)).toMatchObject({ reading: null, ways: [] });
    begin();
    const two = waiting();
    read(KEY, CODES, two.reader);
    keepDraft(KEY, null);
    await two.answer(found);
    expect(draftOf(KEY)).toBeUndefined();
  });
});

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
  const filled = (over: Partial<Draft> = {}, files: File[] = []): Draft => {
    const draft = emptyDraft('Sarab Systems');
    const people = [{ key: 'new-1', name: 'Noura Saad', email: '', roleTitle: '', role: 'team' as const }];
    return { ...draft, step: 'people', ...over, form: { ...draft.form, name: 'Refill app', code: 'RA', startsOn: '2027-01-03', people, files } };
  };
  beforeEach(() => {
    device = new Map();
    tabs = [];
  });
  afterEach(() => vi.unstubAllGlobals());

  it('is there again at the step it was left at, with everything that was written', async () => {
    (await open()).keepDraft(KEY, filled({ taken: ['QPP'] }));
    expect((await open()).draftOf(KEY)).toEqual(filled({ taken: ['QPP'] }));
  });

  it('opens at its files where it had any, and names those that have to be chosen again', async () => {
    (await open()).keepDraft(KEY, filled({ reading: 'done', ways: found.ways }, [file('contract'), file('annex', 'annex')]));
    const after = await open();
    const away = [{ name: 'contract.docx', kind: 'contract' }, { name: 'annex.docx', kind: 'annex' }];
    expect(after.draftOf(KEY)).toEqual(filled({ step: 'contract', ways: found.ways, away } as Partial<Draft>));
    // Closed once more before they were chosen, it still names them.
    expect((await open()).draftOf(KEY)?.away).toEqual(away);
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

  it('is one draft in two tabs: each has what the other wrote, keeps the files it holds, and lets go once it was sent', async () => {
    const [here, there] = [await open(), await open()];
    here.keepDraft(KEY, filled({}, [file('contract')]));
    const theirs = there.draftOf(KEY)!;
    there.keepDraft(KEY, { ...theirs, form: { ...theirs.form, client: 'Wadi Ghaim' } });
    expect(here.draftOf(KEY)).toMatchObject({ away: [], form: { client: 'Wadi Ghaim', files: [{ name: 'contract.docx' }] } });
    there.keepDraft(KEY, null);
    expect(here.draftOf(KEY)).toBeUndefined();
  });
});
