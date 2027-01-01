import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { Matter } from '@almodeer/domain';
import type { Commitment } from '../../commitments/data';
import { askedAbout, begunStill, dateOf, heldBy, isBegun, mineLead, NOT_BEGUN, ownOpen, pathOfMine, sharesFrom, shownNext, startsAfter, tilesOf, waitedFor, waitsOfEach, type Begun, type Work } from './mine';

const said = JSON.parse(readFileSync(new URL('../../../../e2e/sheet/answers/p1-mine.json', import.meta.url), 'utf8')) as { 'commitments.list': Work; 'matters.list': { matters: Matter[] } };
const work = said['commitments.list'];
const { matters } = said['matters.list'];
const DOC = 'Write the solution design document';
const withOwn = (change: (c: Commitment) => Partial<Commitment>, of: Work = work): Work => ({ ...of, commitments: of.commitments.map((c) => ({ ...c, ...change(c) })) });
const from = { list: work as never, length: () => null, me: 'Yousef Karim', open: () => ({ onPress: () => undefined }) };

describe('what someone on the team opens on', () => {
  it('is their own late work, while it is a matter and after it was answered today', () => {
    const lead = mineLead(work, matters);
    expect(lead.kind === 'past' && lead.late.map((c) => c.name)).toEqual([DOC]);
    expect(askedAbout(lead).map((c) => c.name)).toEqual([DOC]);
    const answered = withOwn((c) => (c.name === DOC ? { owners: c.owners.map((o) => ({ ...o, checkedOn: work.today, expectedOn: '2027-03-18' })) } : {}));
    expect(mineLead(answered, []).kind).toBe('past');
  });

  it('is not late work they put off, which stands in what comes next', () => {
    const lead = mineLead(work, []);
    // The page doesn't say that nothing is due over a piece it says is late.
    expect(lead).toMatchObject({ kind: 'rest', next: { overdue: false } });
    expect(shownNext(work, askedAbout(lead)).map((c) => c.name)).toContain(DOC);
    const alone = { ...work, commitments: work.commitments.filter((c) => c.name === DOC) };
    expect(mineLead(alone, [])).toMatchObject({ kind: 'rest', next: { name: DOC } });
    // Where it waits for others, nothing is due from them.
    expect(mineLead(withOwn((c) => (c.name === DOC ? { heldUp: true } : {})), []).kind).toBe('clear');
  });

  it('is what they were asked about when it isn’t late, then a moment of the sprint', () => {
    const [own] = matters;
    const asked: Matter = { kind: 'asked', key: 'own:x', state: 'open', on: work.today, parts: ['p'], taskId: ownOpen(work)[1]!.taskId, taskName: 'x', askedBy: 'Layla Haddad', askedOn: work.today };
    const standup = { kind: 'sprint', key: 's', state: 'open', on: null, parts: ['s'], card: { kind: 'standup' }, sprint: 1 } as Matter;
    expect(mineLead(work, [asked, standup])).toMatchObject({ kind: 'word', asked: true });
    expect(mineLead(work, [standup])).toEqual({ kind: 'aside', key: 's' });
    expect(mineLead(work, [asked, own!]).kind).toBe('past');
  });

  it('is nothing yet, all of it done, a first date, one this week, or nothing due', () => {
    const none = { ...work, myPersonId: 'someone' };
    expect(mineLead(none, []).kind).toBe('none');
    expect(mineLead(withOwn(() => ({ kept: true, overdue: false })), []).kind).toBe('done');
    const ahead = withOwn(() => ({ kept: false, overdue: false }));
    expect(mineLead({ ...ahead, today: '2027-01-20' }, []).kind).toBe('first');
    const soon = withOwn((c) => (c.name === DOC ? { due: '2027-03-12', overdue: false } : { overdue: false }));
    expect(mineLead(soon, [])).toMatchObject({ kind: 'next', next: { name: DOC } });
  });
});

describe('a milestone of theirs that was delivered and waits', () => {
  const delivered = { on: '2027-03-09', daysAfter: 0, to: 'client' as const };
  it('is still open, asks nothing of them and stands after what is theirs to do', () => {
    const one = withOwn((c) => (c.name === DOC ? { overdue: false, delivered, due: '2027-03-12' } : { overdue: false }));
    const lead = mineLead(one, []);
    expect('next' in lead && lead.next?.name).not.toBe(DOC);
    expect(ownOpen(one).map((c) => c.name)).toContain(DOC);
    expect(shownNext({ ...one, commitments: one.commitments.slice(0) }, []).findIndex((c) => c.name === DOC)).toBe(-1);
    const few = { ...one, commitments: one.commitments.filter((c) => c.name === DOC || c === ownOpen(one).find((x) => x.name !== DOC)) };
    expect(shownNext(few, []).at(-1)?.name).toBe(DOC);
  });

  it('leads with nothing due when nothing else is open', () => {
    const only = withOwn(() => ({ overdue: false, delivered }));
    expect(mineLead(only, [])).toEqual({ kind: 'clear', next: null });
    expect(askedAbout(mineLead(only, []))).toEqual([]);
  });
});

describe('what stands behind their work', () => {
  it('is the steps to the contract’s date, what starts after them, and what waits on their piece alone', () => {
    const lead = mineLead(work, matters);
    const path = pathOfMine(work, askedAbout(lead), from);
    expect(path.late).toMatchObject([{ name: DOC, alone: 2, who: { side: 'you' } }]);
    expect(path.then.map((s) => s.name)).toEqual(['Client review of the design', 'Solution design accepted']);
    expect(path.waiting).toBe(15);
    expect(path.waits.filter((w) => w.on).length).toBe(2);
  });

  it('is counted the same with the plan and without it, and for several pieces only once the plan is here', () => {
    const doc = work.commitments.find((c) => c.name === DOC)!;
    expect([heldBy([doc], pathOfMine(work, [doc], from)), heldBy([doc], null)]).toEqual([19, 19]);
    const [, other] = work.commitments.filter((c) => c.owners.some((o) => o.personId === work.myPersonId) && !c.kept);
    expect(heldBy([doc, other!], null)).toBe(0);
    // The second waits on the first, and late work isn't among what waits on it.
    expect(heldBy([doc, other!], pathOfMine(work, [doc, other!], from))).toBe(18);
  });

  it('starts after it, once what else it waits for is in', () => {
    const doc = work.commitments.find((c) => c.name === DOC)!;
    expect(startsAfter(work, doc.taskId)).toEqual({ name: 'Client review of the design', others: ['UX design and clickable prototype'] });
  });

  it('starts once what nobody has between them is in too', () => {
    const doc = work.commitments.find((c) => c.name === DOC)!;
    const between = withOwn((c) => (c.name === 'Client review of the design' ? { waitsFor: [{ taskId: 'm', name: 'Design frozen', owners: [] }] } : {}));
    expect(startsAfter(between, doc.taskId)).toEqual({ name: 'Client review of the design', others: ['UX design and clickable prototype', 'Design frozen'] });
  });
});

describe('what their work waits for', () => {
  it('is other people’s, each once, the soonest first, and never their own', () => {
    const list = waitedFor(work);
    expect(list.map((w) => w.piece.name).slice(0, 2)).toEqual(['UX design and clickable prototype', 'Solution design accepted']);
    expect(list.map((w) => w.piece.name)).not.toContain(DOC);
    expect(new Set(list.map((w) => w.piece.taskId)).size).toBe(list.length);
  });

  it('names each piece of theirs once, over all it waits for', () => {
    const list = waitedFor(work).slice(0, 3);
    const each = waitsOfEach(list).map(({ mine, waits }) => [mine.name, waits.map((w) => w.piece.name)]);
    expect(each).toEqual([
      ['Integrate with the hospital information system', ['UX design and clickable prototype', 'Solution design accepted']],
      ['Release for user acceptance testing', ['System testing']],
    ]);
  });
});

describe('an answer that was begun and not sent', () => {
  const begun: Begun = { on: '2027-03-14', level: null, share: '75', help: 'The list of interfaces' };

  it('is offered with its day until that day has passed, and after it with everything but the day', () => {
    expect(begunStill(begun, '2027-03-13')).toEqual(begun);
    expect(begunStill(begun, '2027-03-14')).toEqual(begun);
    expect(begunStill(begun, '2027-03-15')).toEqual({ ...begun, on: null });
  });

  it('is none once the day was all there was of it', () => {
    const day = { ...NOT_BEGUN, on: '2027-03-14' };
    expect([isBegun(day), isBegun(begunStill(day, '2027-03-15')), isBegun({ ...NOT_BEGUN, help: ' ' })]).toEqual([true, false, false]);
  });
});

describe('how far it is', () => {
  it('offers what is recorded and up to three steps on', () => {
    expect([0, 30, 60, 65, 85, 90, 95, 100].map(sharesFrom)).toEqual([[0, 10, 50, 90], [30, 40, 70, 90], [60, 70, 80, 90], [65, 70, 80, 90], [85, 90], [90], [95], []]);
  });
});

describe('a piece whose contract holds two dates', () => {
  it('counts to the second once the first has passed', () => {
    const release = work.commitments.find((c) => c.name === 'Release for user acceptance testing')!;
    expect(dateOf(work, release)).toBe('2027-06-15');
    expect(dateOf({ ...work, today: '2027-06-18' }, release)).toBe('2027-06-22');
    expect(dateOf({ ...work, today: '2027-06-30' }, release)).toBe('2027-06-15');
  });
});

describe('what else needs them', () => {
  const keys = (n: number) => Array.from({ length: n }, (_, i) => `${i}`);

  it('has a tile each while there is room, in the list’s order, and the rest stand together in the last', () => {
    expect(tilesOf(['a', 'b'], 2)).toEqual({ own: ['a', 'b'], stacked: [] });
    expect(tilesOf(['a', 'b', 'c'], 2)).toEqual({ own: ['a'], stacked: ['b', 'c'] });
    expect(tilesOf(['a', 'b', 'c', 'd'], 0)).toEqual({ own: ['a', 'b', 'c', 'd'], stacked: [] });
    // Where four stand there already, the rest are one tile.
    expect(tilesOf(['a', 'b'], 4)).toEqual({ own: [], stacked: ['a', 'b'] });
  });

  it('never loses one, and is never more than four, however many there are', () => {
    for (let n = 0; n <= 12; n++)
      for (let taken = 0; taken <= 3; taken++) {
        const { own, stacked } = tilesOf(keys(n), taken);
        expect([...own, ...stacked]).toEqual(keys(n));
        expect(taken + own.length + Number(stacked.length > 0)).toBeLessThanOrEqual(4);
      }
  });
});
