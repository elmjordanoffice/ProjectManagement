import { describe, expect, it } from 'vitest';
import { betweenSides, type SidesLink, type SidesRow } from './betweenSides';

const TODAY = '2027-03-10';
const row = (taskId: string, relation: SidesRow['relation'], over: Partial<SidesRow> = {}): SidesRow => ({
  taskId, name: taskId, due: '2027-03-20', agreed: true, otherDue: null, relation, kept: false, doneOn: null, ...over,
});
const link = (predecessorId: string, successorId: string, holds = true): SidesLink => ({ predecessorId, successorId, holds });
const owe = (rows: SidesRow[], links: SidesLink[], id: string) => betweenSides(rows, links, TODAY).youOwe.find((r) => r.taskId === id)!;

describe('what two sides owe each other, as the other side reads it', () => {
  const rows = [
    row('prototype', 'waits_on', { due: '2027-02-10' }),
    row('design', 'waits_on', { due: '2027-02-14' }),
    row('review', 'owes', { due: '2027-02-28' }),
    row('accepted', 'owed', { due: '2027-03-07', agreed: false }),
    row('go-live', 'owed', { due: '2027-08-31', agreed: false, otherDue: '2027-09-14' }),
  ];
  const links = [link('prototype', 'review'), link('design', 'review'), link('review', 'accepted')];

  it('says how much of our work theirs needs first, and never which, nor that any of it is late', () => {
    const told = betweenSides(rows, links, TODAY);
    // Its own date has passed too, and it can't start, so it waits and is not late.
    expect(told.youOwe).toEqual([{ taskId: 'review', name: 'review', due: '2027-02-28', agreed: true, otherDue: null, kept: false, doneOn: null, overdue: false, waitsToStart: true, needs: 2, heldUpBy: [], freed: null }]);
    expect(JSON.stringify(told)).not.toMatch(/prototype|design/);
  });

  it('says what they are owed as it was promised, both dates while the contract gives two, without our lateness, and whether it needs them first', () => {
    expect(betweenSides(rows, links, TODAY).youAreOwed).toEqual([
      { taskId: 'accepted', name: 'accepted', due: '2027-03-07', agreed: false, otherDue: null, kept: false, doneOn: null, needsYou: true },
      { taskId: 'go-live', name: 'go-live', due: '2027-08-31', agreed: false, otherDue: '2027-09-14', kept: false, doneOn: null, needsYou: false },
    ]);
  });

  it('says what was delivered and waits for their answer, never how long after its date, and that needs nothing of theirs first', () => {
    const delivered = { on: '2027-03-09', daysAfter: 2, answerBy: '2027-03-19' };
    const none = { on: null, daysAfter: null, answerBy: null };
    const told = betweenSides(
      [row('review', 'owes'), row('accepted', 'owed', { due: '2027-03-07', delivered }), row('data', 'owes', { due: '2027-03-01', delivered: none }), row('design', 'waits_on')],
      [link('review', 'accepted'), link('design', 'data')],
      TODAY,
    );
    expect(told.youAreOwed).toEqual([expect.objectContaining({ taskId: 'accepted', kept: false, needsYou: false, delivered: { ...delivered, daysAfter: null } })]);
    // What they delivered themselves waits for nothing, and is late to nobody.
    expect(told.youOwe.map((r) => [r.taskId, r.needs, r.waitsToStart, r.overdue, r.delivered])).toEqual([
      ['review', 0, false, false, undefined],
      ['data', 0, false, false, none],
    ]);
  });

  it('counts neither what is done nor their own earlier work', () => {
    const { youOwe, youAreOwed } = betweenSides(
      [row('design', 'owed', { kept: true }), row('names', 'owes'), row('review', 'owes'), row('approval', 'owes', { kept: true }), row('accepted', 'owed')],
      [link('design', 'review', false), link('names', 'review'), link('approval', 'accepted', false), link('design', 'approval', false)],
      TODAY,
    );
    expect(youOwe.map((r) => [r.taskId, r.needs])).toEqual([['names', 0], ['review', 0], ['approval', 0]]);
    expect(youAreOwed.map((r) => [r.taskId, r.needsYou])).toEqual([['design', false], ['accepted', false]]);
  });
});

describe('the order of what they owe', () => {
  it('puts what is late and can move first, then what is due soon, then what waits for our side, then the rest, and what needs nothing more last', () => {
    const rows = [
      row('done', 'owes', { due: '2027-01-20', kept: true }),
      row('review', 'owes', { due: '2027-02-28' }),
      row('late', 'owes', { due: '2027-03-01' }),
      row('delivered', 'owes', { due: '2027-03-02', delivered: { on: null, daysAfter: null, answerBy: null } }),
      row('in two weeks', 'owes', { due: '2027-03-24' }),
      row('after that', 'owes', { due: '2027-03-25' }),
      row('no date', 'owes', { due: null }),
      row('design', 'waits_on'),
    ];
    expect(betweenSides(rows, [link('design', 'review')], TODAY).youOwe.map((r) => r.taskId)).toEqual(['late', 'in two weeks', 'review', 'after that', 'no date', 'done', 'delivered']);
  });

  it('keeps the order of the dates among those that stand alike', () => {
    const rows = [row('first', 'owes', { due: '2027-02-02' }), row('second', 'owes', { due: '2027-02-03' }), row('names', 'owes', { due: '2027-03-12' }), row('approval', 'owes', { due: '2027-03-12' })];
    expect(betweenSides(rows, [], TODAY).youOwe.map((r) => r.taskId)).toEqual(['first', 'second', 'names', 'approval']);
  });
});

describe('their own work', () => {
  it('is late once its date has passed and it can start, and only then', () => {
    const late = row('review', 'owes', { due: '2027-02-28' });
    expect(owe([late], [], 'review')).toMatchObject({ overdue: true, waitsToStart: false });
    expect(owe([late, row('design', 'waits_on')], [link('design', 'review', false)], 'review')).toMatchObject({ overdue: true, waitsToStart: false, needs: 1 });
    expect(owe([late, row('design', 'waits_on')], [link('design', 'review')], 'review')).toMatchObject({ overdue: false, waitsToStart: true, needs: 1 });
    expect(owe([{ ...late, due: null }], [], 'review')).toMatchObject({ overdue: false });
  });

  it('passes over a link to work that isn’t among the rows, whatever it would hold', () => {
    const late = row('review', 'owes', { due: '2027-02-28' });
    const rest = [row('design', 'waits_on'), row('data', 'owes', { due: '2027-03-01' }), row('accepted', 'owed')];
    const links = [link('design', 'review'), link('data', 'review'), link('review', 'accepted'), link('data', 'design')];
    expect(owe([late], links, 'review')).toEqual(owe([late], [], 'review'));
    for (let left = 0; left < 2 ** rest.length; left++) {
      const held = [late, ...rest.filter((_, i) => left & (1 << i))];
      const ids = new Set(held.map((r) => r.taskId));
      expect(betweenSides(held, links, TODAY)).toEqual(betweenSides(held, links.filter((l) => ids.has(l.predecessorId) && ids.has(l.successorId)), TODAY));
    }
  });

  it('names what it waits for on their own side: what is late and can move, however far back, before what only comes first', () => {
    const rows = [row('data', 'owes', { due: '2027-03-01' }), row('names', 'owes'), row('design', 'owed', { due: '2027-03-02' }), row('review', 'owes')];
    // The names are straight before the review; the data comes before our design, which comes before it too.
    const links = [link('names', 'review'), link('design', 'review'), link('data', 'design')];
    expect(owe(rows, links, 'review').heldUpBy).toEqual([{ taskId: 'data', name: 'data', daysLate: 9 }]);
    expect(owe(rows.slice(1), links, 'review').heldUpBy).toEqual([{ taskId: 'names', name: 'names', daysLate: 0 }]);
    // Never ours, late or not.
    expect(owe(rows.slice(2), links, 'review')).toMatchObject({ needs: 1, heldUpBy: [] });
  });

  it('waits for nothing of ours, and is not late, once what it comes before has come to them', () => {
    const rows = (over: Partial<SidesRow>) => [row('design', 'waits_on'), row('review', 'owes', { due: '2027-02-28' }), row('accepted', 'owed', { due: '2027-03-07', ...over })];
    const links = [link('design', 'review'), link('review', 'accepted', false)];
    expect(owe(rows({}), links, 'review')).toMatchObject({ waitsToStart: true, needs: 1, freed: null });
    // Our own plan still holds the design open: that is ours to put right, and the review waits for a delivery that came.
    const came = { waitsToStart: false, overdue: false, needs: 0, heldUpBy: [] };
    expect(owe(rows({ delivered: { on: TODAY, daysAfter: null, answerBy: '2027-03-24' } }), links, 'review')).toMatchObject({ ...came, freed: 'delivered' });
    expect(owe(rows({ kept: true, doneOn: TODAY }), links, 'review')).toMatchObject({ ...came, freed: 'accepted' });
  });

  it('is freed through another piece of theirs, and not while anything else on the page still needs it', () => {
    const accepted = row('accepted', 'owed', { delivered: { on: TODAY, daysAfter: null, answerBy: null } });
    const rows = [row('notes', 'owes', { due: '2027-03-01' }), row('review', 'owes'), accepted, row('go-live', 'owed')];
    const links = [link('notes', 'review'), link('review', 'accepted', false)];
    expect(owe(rows, links, 'notes')).toMatchObject({ freed: 'delivered', overdue: false });
    expect(owe(rows, [...links, link('notes', 'go-live')], 'notes')).toMatchObject({ freed: null, overdue: true });
    // What it waits for of their own no longer holds it either.
    expect(owe(rows, links, 'review').heldUpBy).toEqual([]);
  });

  it('is asked after once, whatever goes round in a circle', () => {
    const rows = [row('a', 'owes', { due: '2027-03-01' }), row('b', 'owes', { due: '2027-03-02' })];
    expect(betweenSides(rows, [link('a', 'b'), link('b', 'a')], TODAY).youOwe.map((r) => r.heldUpBy.map((h) => h.taskId))).toEqual([['b'], ['a']]);
  });
});
