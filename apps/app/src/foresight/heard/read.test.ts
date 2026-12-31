import { describe, expect, it } from 'vitest';
import type { NotHeardLine } from '../data';
import { canAsk, opensOf, quietOf, saysOf, silencesOf, standAgain, withSettled } from './read';

const today = '2027-03-10';
const line = (key: string, neededOn: string, over: Partial<NotHeardLine> = {}): NotHeardLine => ({
  key,
  kind: 'commitment',
  recordId: key,
  taskId: key,
  name: key,
  neededOn,
  lastWordOn: null,
  parentKey: null,
  party: null,
  due: neededOn,
  sentOn: null,
  clause: null,
  silenceAccepts: false,
  documentKind: null,
  sequence: null,
  heard: null,
  asked: null,
  messageId: null,
  ask: 'owner',
  ...over,
});
const qamar = { id: 'qamar', name: 'Qamar Health Cluster' };
const party = line('party:qamar', '2027-02-28', { kind: 'party', recordId: 'qamar', taskId: null, party: qamar, lastWordOn: '2027-02-17', ask: 'party' });
const review = line('review:r', '2027-02-28', { kind: 'review', recordId: 'r', taskId: 'design', party: qamar, parentKey: 'party:qamar' });
const messaging = line('commitment:m', '2027-03-21');
const keys = (silences: readonly { line: NotHeardLine }[]) => silences.map((s) => s.line.key);

describe('the silences', () => {
  it('stands a company’s things under its own line, and brings the one asked for to the front', () => {
    const all = silencesOf([messaging, party, review]);
    expect(keys(all)).toEqual(['commitment:m', 'party:qamar']);
    expect(all[1]!.beneath).toEqual([review]);
    expect(keys(silencesOf([messaging, party, review], 'qamar'))).toEqual(['party:qamar', 'commitment:m']);
    expect(keys(silencesOf([messaging, party, review], 'nobody'))).toEqual(['commitment:m', 'party:qamar']);
  });

  it('keeps one that was settled where it stood', () => {
    const [a, b, c] = [line('a', '2027-03-01'), line('b', '2027-03-02'), line('c', '2027-03-03')].map((l) => ({ line: l, beneath: [] }));
    expect(keys(withSettled([a!, c!], [{ ...b!, at: 1 }]))).toEqual(['a', 'b', 'c']);
    expect(keys(withSettled([], [{ ...c!, at: 2 }, { ...a!, at: 0 }]))).toEqual(['a', 'c']);
    // Before the list has been read again it still holds it.
    expect(keys(withSettled([a!, b!, c!], [{ ...b!, at: 1 }]))).toEqual(['a', 'b', 'c']);
  });

  it('has one that was taken back again where it stood, with all beneath it, before the list is read again', () => {
    const whole = [line('a', '2027-02-01'), party, review, messaging];
    const settled = { line: party, beneath: [review], at: 1 };
    expect(standAgain([whole[0]!, messaging], settled)).toEqual(whole);
    // What was asked of the company stood alone while its own line was away, and a list that was not read yet has all of it.
    expect(standAgain([whole[0]!, { ...review, parentKey: null }, messaging], settled)).toEqual(whole);
    expect(standAgain(whole, settled)).toEqual(whole);
    expect(standAgain([], { ...settled, at: 0 })).toEqual([party, review]);
  });
});

describe('what the page says first', () => {
  const says = (lines: NotHeardLine[], clientId: string | null = 'qamar') => saysOf(silencesOf(lines), { today, clientId });

  it('says how long the client has been silent, where all that is due is theirs', () => {
    expect(says([party, review, messaging])).toEqual({ is: 'silent', days: 21 });
    expect(says([party, review], 'another')).toEqual({ is: 'waits', n: 1, more: 0 });
    expect(says([party, review, line('commitment:late', '2027-03-04')])).toEqual({ is: 'waits', n: 2, more: 0 });
    expect(says([{ ...party, lastWordOn: null }])).toEqual({ is: 'waits', n: 1, more: 0 });
  });

  it('counts what was needed by today, and apart from it what is needed later; and says when nothing is due', () => {
    expect(says([messaging])).toEqual({ is: 'clear' });
    expect(says([line('commitment:t', today), messaging])).toEqual({ is: 'waits', n: 1, more: 1 });
    expect(says([line('commitment:t', today), messaging, line('commitment:u', '2027-03-15')])).toEqual({ is: 'waits', n: 1, more: 2 });
    expect(says([])).toEqual({ is: 'clear' });
  });
});

describe('a line', () => {
  it('counts its days from the last word, or from the day a document went out, or from the day it was needed', () => {
    expect(quietOf(party, today)).toEqual({ since: '2027-02-17', sent: false, needed: '2027-02-28', days: 21, late: 10 });
    expect(quietOf(line('reply:q', '2027-03-08', { kind: 'reply', lastWordOn: '2027-02-24', sentOn: '2027-02-24' }), today)).toMatchObject({ since: '2027-02-24', sent: true, days: 14 });
    expect(quietOf(messaging, today)).toMatchObject({ since: null, days: 11, late: 0 });
  });

  it('opens its own record', () => {
    expect(opensOf(review)).toEqual({ is: 'review', taskId: 'design' });
    expect(opensOf(party)).toBeNull();
    const reply = (documentKind: NotHeardLine['documentKind']) => opensOf(line('x', today, { kind: 'reply', recordId: 'x', taskId: null, documentKind }));
    expect(reply('question')).toEqual({ is: 'question', href: '/run/decisions/x' });
    expect(reply('change_request')).toEqual({ is: 'request', href: '/plan/scope/changes/x' });
    expect(reply('payment_request')).toEqual({ is: 'document', href: '/plan/documents/outgoing/x' });
  });

  it('can’t be asked about twice', () => {
    expect(canAsk(party)).toBe('party');
    expect(canAsk({ ...party, asked: { prepared: today } })).toBeNull();
  });
});
