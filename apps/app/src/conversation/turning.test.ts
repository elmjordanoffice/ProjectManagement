import { describe, expect, it } from 'vitest';
import type { RecordDraft } from '@almodeer/domain';
import { daysOffered, draftOf, shownOf } from './turning';

const place = { in: 'plan', phase: null, backlog: false } as never;
const commitment = (over: Partial<Extract<RecordDraft, { kind: 'commitment' }>['fields']> = {}): RecordDraft => ({
  kind: 'commitment',
  fields: { title: 'Send the test results', ownerPersonId: 'yousef', due: '2027-03-11', dateWords: 'tomorrow', ...over } as Extract<RecordDraft, { kind: 'commitment' }>['fields'],
});
const decision = (over: Partial<Extract<RecordDraft, { kind: 'decision' }>['fields']> = {}): RecordDraft => ({
  kind: 'decision',
  fields: { question: 'Which vendor?', decided: false, decideBy: null, chosen: null, reason: null, ...over } as Extract<RecordDraft, { kind: 'decision' }>['fields'],
});
const from = (draft: RecordDraft, at = place) => ({ draft, place: at, date: null }) as Parameters<typeof draftOf>[0];

describe('What “Turn into…” would save', () => {
  it('is what the server filled in while nothing was changed', () => {
    expect(draftOf(from(commitment()), {}, true)).toEqual({ draft: commitment(), missing: null });
  });

  it('keeps the words a day was read from with that day alone', () => {
    expect(draftOf(from(commitment()), { due: '2027-03-14' }, true).draft).toEqual(commitment({ due: '2027-03-14', dateWords: null }));
    expect(draftOf(from(commitment()), { due: '2027-03-11' }, true).draft).toEqual(commitment());
  });

  it('asks for one thing at a time: what, whom, when', () => {
    expect(draftOf(from(commitment()), { what: '  ' }, true).missing).toBe('what');
    expect(draftOf(from(commitment({ ownerPersonId: null as never, due: null })), {}, true).missing).toBe('whom');
    expect(draftOf(from(commitment({ due: null })), {}, true).missing).toBe('when');
  });

  it('asks for no day of work in the backlog, and shows none', () => {
    const backlog = { in: 'backlog' } as never;
    expect(shownOf(from(commitment(), backlog), {}).dated).toBe(false);
    expect(draftOf(from(commitment({ due: null }), backlog), {}, true).missing).toBeNull();
  });

  it('needs what was chosen and why of a decision made, and only from whoever decides', () => {
    expect(draftOf(from(decision()), { decided: true, chosen: 'Jawda' }, true).missing).toBe('why');
    expect(draftOf(from(decision()), { decided: true, chosen: 'Jawda' }, false).missing).toBeNull();
    expect(draftOf(from(decision()), { decided: true, chosen: 'Jawda', reason: 'Price' }, true).draft).toEqual(decision({ decided: true, chosen: 'Jawda', reason: 'Price' }));
  });

  it('keeps no day to decide by once it was decided, and nothing chosen while it wasn’t', () => {
    expect(draftOf(from(decision({ decideBy: '2027-03-20' })), { decided: true, chosen: 'Jawda', reason: 'Price' }, true).draft).toMatchObject({ fields: { decideBy: null } });
    expect(draftOf(from(decision({ decided: true, chosen: 'Jawda', reason: 'Price' })), { decided: false }, true).draft).toMatchObject({ fields: { chosen: null, reason: null } });
  });
});

describe('The days a panel offers', () => {
  // Sunday to Thursday; 10 March 2027 is a Wednesday.
  const calendar = { isWorkday: (day: string) => ![5, 6].includes(new Date(`${day}T00:00:00Z`).getUTCDay()) };

  it('are the one the words name, the last of this week, the first of the next, and a week from today', () => {
    expect(daysOffered('2027-03-10', '2027-03-11', calendar)).toEqual(['2027-03-11', '2027-03-14', '2027-03-17']);
    expect(daysOffered('2027-03-10', null, calendar)).toEqual(['2027-03-11', '2027-03-14', '2027-03-17']);
    expect(daysOffered('2027-03-10', '2027-04-01', calendar)).toEqual(['2027-03-11', '2027-03-17', '2027-04-01']);
  });

  it('are three, each once and after today, with a named day that has passed left out', () => {
    expect(daysOffered('2027-03-10', '2027-03-08', calendar)).toHaveLength(3);
    const seven = daysOffered('2027-03-10', null, { isWorkday: () => true });
    expect(seven).toHaveLength(3);
    expect(new Set(seven).size).toBe(3);
  });
});
