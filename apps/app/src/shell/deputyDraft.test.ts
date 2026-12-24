import { describe, expect, it } from 'vitest';
import type { EntryDetail } from '../registers/data';
import { aboutOf, before, corrected, holds, nextOf, ownersOf, saidBy, waitsFor, type WaitingDraft } from './deputyDraft';

const DANA = { id: 'dana', name: 'Dana Yassin', onProject: true };
const entry = {
  id: 'e1',
  kind: 'issue',
  title: 'The booking flow needs a further design round with the clinicians.',
  description: null,
  owner: DANA,
  named: [{ id: 'salma', name: 'Salma Rahman', onProject: true }],
  onPerson: null,
  reviewOn: '2027-04-01',
  sharing: 'internal',
  fields: { impact: null, action: null },
  refs: [],
  status: 'open',
  closedOn: null,
  version: 3,
} as unknown as EntryDetail['entry'];
const detail = (over: Partial<EntryDetail>) => ({ entry, links: [], quotes: [], checkin: null, comment: null, proposals: [], ...over }) as EntryDetail;
const parties = [
  { id: 'us', name: 'Waha Digital', kind: 'internal', people: [{ id: 'dana', name: 'Dana Yassin', onProject: true }, { id: 'yousef', name: 'Yousef Karim', onProject: true }, { id: 'hana', name: 'Hana Aziz', onProject: false }] },
  { id: 'them', name: 'Qamar Health Cluster', kind: 'client', people: [{ id: 'salma', name: 'Salma Rahman', onProject: true }] },
] as unknown as Parameters<typeof ownersOf>[0];

describe('changing a draft in Deputy’s panel', () => {
  it('sends the whole entry, with that one thing changed', () => {
    expect(corrected(entry, { title: 'New words' })).toEqual({
      entryId: 'e1',
      version: 3,
      entry: { title: 'New words', description: null, ownerPersonId: 'dana', namedPersonIds: ['salma'], reviewOn: '2027-04-01', sharing: 'internal' },
      fields: { impact: null, action: null },
      status: 'open',
      closedOn: null,
    });
    expect(corrected(entry, { ownerId: null }).entry).toMatchObject({ title: entry.title, ownerPersonId: null });
  });

  it('is put back only where nobody has changed the same thing since', () => {
    const change = { ownerId: 'yousef' };
    expect(before(entry, change)).toEqual({ ownerId: 'dana' });
    expect(before(entry, { title: 'x' })).toEqual({ title: entry.title });
    expect(holds({ ...entry, owner: { ...DANA, id: 'yousef' } }, change)).toBe(true);
    expect(holds(entry, change)).toBe(false);
  });
});

describe('where a draft comes from', () => {
  const checkin = { id: 'c', taskId: 't1', task: 'UX design', person: 'Dana Yassin', note: 'It needs another round.', checkedOn: '2027-03-04' };
  const comment = { taskId: 't2', task: 'Write the design', person: 'Yousef Karim', body: 'نحتاج إلى المواصفة.', saidOn: '2027-03-08' };
  const quote = { citationId: 'q' } as unknown as EntryDetail['quotes'][number];

  it('is the person’s own words before the contract’s, in the language they were written in', () => {
    expect(saidBy(detail({ checkin, quotes: [quote] }))).toEqual({ kind: 'checkin', person: 'Dana Yassin', on: '2027-03-04', words: 'It needs another round.', language: 'en' });
    expect(saidBy(detail({ comment }))).toMatchObject({ kind: 'comment', language: 'ar' });
    expect(saidBy(detail({ quotes: [quote] }))).toEqual({ kind: 'quote', quote });
  });

  it('is only named where there are no words to read, and not said where nothing is held', () => {
    expect(saidBy(detail({ checkin: { ...checkin, note: null }, entry: { ...entry, refs: [{ kind: 'plan', id: 'p', label: 'Clause 2.1' }] } as unknown as EntryDetail['entry'] }))).toEqual({ kind: 'named', label: 'Clause 2.1' });
    expect(saidBy(detail({}))).toBeNull();
  });

  it('names the task it was said on', () => {
    expect(aboutOf(detail({ checkin }))).toEqual({ id: 't1', name: 'UX design' });
    expect(aboutOf(detail({ comment }))).toEqual({ id: 't2', name: 'Write the design' });
    expect(aboutOf(detail({}))).toBeNull();
  });
});

describe('who owns a draft, and who it waits for', () => {
  it('offers our own people who are on the project, and keeps whoever owns it already', () => {
    expect(ownersOf(parties, DANA).flat().map((o) => o.id)).toEqual(['dana', 'yousef']);
    expect(ownersOf(parties, { id: 'gone', name: 'Rania Aziz', onProject: false }).flat().map((o) => o.words)).toEqual(['Rania Aziz', 'Dana Yassin', 'Yousef Karim']);
    expect(ownersOf(parties, { id: 'hana', name: 'Hana Aziz', onProject: false }).flat().map((o) => o.id)).toEqual(['dana', 'yousef', 'hana']);
  });

  it('says who a dependency waits for, and nothing where they wait for us', () => {
    const waits = (fields: object) => waitsFor({ ...entry, kind: 'dependency', fields } as unknown as EntryDetail['entry'], parties);
    expect(waits({ onPartyId: 'them', direction: 'we_wait' })).toBe('Qamar Health Cluster');
    expect(waits({ onPartyId: 'them', direction: null })).toBe('Qamar Health Cluster');
    expect(waits({ onPartyId: 'them', direction: 'they_wait' })).toBeNull();
    expect(waitsFor(entry, parties)).toBeNull();
  });
});

describe('the next draft', () => {
  const [a, b, c] = ['a', 'b', 'c'].map((id) => ({ id, kind: 'risk', title: id })) as [WaitingDraft, WaitingDraft, WaitingDraft];
  it('is the one that stood after it, then the first that is left', () => {
    expect(nextOf([a, b, c], 'a', ['a', 'b', 'c'])).toBe(b);
    expect(nextOf([a, c], 'b', ['a', 'b', 'c'])).toBe(c);
    expect(nextOf([a, b], 'c', ['a', 'b', 'c'])).toBe(a);
    expect(nextOf([], 'a', ['a'])).toBeNull();
  });
});
