import { afterEach, describe, expect, it } from 'vitest';
import type { PickedFile } from '../lib/files';
import { held } from '../lib/renew';
import type { ReadContract } from './data';
import { draftOf, emptyDraft, keepDraft, read, stop, type Draft, type File } from './draft';
import type { ContractDetail } from './form';

/** The project being started outlives its page, and its contract is read on meanwhile. */
const KEY = 'org person';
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

  it('keeps the app from loading itself again over it, once anything of it is filled in', () => {
    keepDraft(KEY, emptyDraft('Sarab Systems'));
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
