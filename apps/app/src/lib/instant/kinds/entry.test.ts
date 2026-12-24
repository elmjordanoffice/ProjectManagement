import { describe, expect, it } from 'vitest';
import { emptyFields, type RegisterKind } from '@almodeer/domain';
import type { EntriesData, Entry } from '../../../registers/data';
import { entryChange, sentOf, withChange } from './entry';

const TODAY = '2027-03-10';
const yousef = { id: 'yousef', name: 'Yousef Karim', onProject: true };
const dana = { id: 'dana', name: 'Dana Yassin', onProject: true };

const entry = (id: string, kind: RegisterKind, over: Partial<Entry> = {}, fields: Record<string, unknown> = {}): Entry =>
  ({
    id, kind, number: 1, label: id, title: id, description: null, owner: yousef, named: [], verifier: null, onPerson: null, status: 'open', open: true, raisedOn: '2027-03-01', reviewOn: null, lastReviewedOn: null,
    closedOn: null, note: null, fields: { ...emptyFields(kind), ...fields }, refs: [], state: 'confirmed', origin: 'manager', why: null, sharing: 'internal', version: 3, tags: [], scope: 'project', dueOn: null,
    pastItsDate: false, asksIfHeld: false, needsAttention: null, canSetStatus: true, ...over,
  }) as Entry;
const answer = (...entries: Entry[]) => ({ view: 'raid', canManage: true, today: TODAY, entries, drafts: [] }) as unknown as EntriesData;

const risk = entry('R3', 'risk', { needsAttention: true, reviewOn: '2027-03-01', dueOn: '2027-03-01', pastItsDate: true }, { likelihood: 2, impact: 2, response: 'Ask for it now.', cause: 'Nobody signed.' });

describe('one thing of an entry, changed in its row', () => {
  it('is drawn with what follows from it: a new date is no longer past, and the risk no longer calls for attention', () => {
    const drawn = withChange(risk, { entryId: 'R3', reviewOn: '2027-03-20' }, TODAY);
    expect(drawn).toMatchObject({ reviewOn: '2027-03-20', dueOn: '2027-03-20', pastItsDate: false, needsAttention: false, version: 3 });
    expect(withChange(drawn, { entryId: 'R3', response: null }, TODAY).needsAttention).toBe(true);
  });

  it('moves the date that matters for its kind, and asks no more whether an assumption held once its date is ahead', () => {
    const asked = entry('A1', 'assumption', { asksIfHeld: true, dueOn: '2027-01-10' }, { confirmBy: '2027-01-10' });
    expect(withChange(asked, { entryId: 'A1', confirmBy: '2027-04-01' }, TODAY)).toMatchObject({ dueOn: '2027-04-01', asksIfHeld: false, pastItsDate: false });
    expect(withChange(asked, { entryId: 'A1', confirmBy: '2027-02-01' }, TODAY)).toMatchObject({ asksIfHeld: true, pastItsDate: false });
    expect(withChange(entry('D1', 'dependency'), { entryId: 'D1', neededBy: '2027-03-01' }, TODAY)).toMatchObject({ dueOn: '2027-03-01', pastItsDate: true });
  });

  it('sends people by their ids, and only what was changed', () => {
    expect(sentOf({ entryId: 'R3', owner: dana })).toEqual({ entry: { ownerPersonId: 'dana' }, fields: {} });
    expect(sentOf({ entryId: 'R3', owner: null })).toEqual({ entry: { ownerPersonId: null }, fields: {} });
    expect(sentOf({ entryId: 'A1', verifier: dana })).toEqual({ entry: {}, fields: { whoCanConfirm: 'dana' } });
    expect(sentOf({ entryId: 'R3', cause: null })).toEqual({ entry: {}, fields: { cause: null } });
  });

  it('is put back to what stood there, whatever else has changed since', () => {
    const before = answer(risk, entry('R4', 'risk'));
    const input = { entryId: 'R3', cause: 'The sponsor is away.' };
    expect(entryChange.back(before, input)).toEqual({ entryId: 'R3', cause: 'Nobody signed.' });
    expect(entryChange.back(before, { entryId: 'R3', owner: dana })).toEqual({ entryId: 'R3', owner: yousef });
    const drawn = entryChange.draw(before, input);
    expect(entryChange.see(drawn, input)).toEqual({ version: 3, set: { cause: 'The sponsor is away.' } });
    expect(drawn.entries[1]).toBe(before.entries[1]);
    expect(entryChange.see(before, { entryId: 'gone', cause: null })).toBeNull();
  });
});
