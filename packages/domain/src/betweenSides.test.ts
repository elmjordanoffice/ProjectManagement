import { describe, expect, it } from 'vitest';
import { betweenSides, type SidesRow } from './betweenSides';

const row = (taskId: string, relation: SidesRow['relation'], over: Partial<SidesRow> = {}): SidesRow => ({
  taskId, name: taskId, due: '2027-03-20', agreed: true, otherDue: null, relation, kept: false, doneOn: null, overdue: false, waitsToStart: false, ...over,
});
const link = (predecessorId: string, successorId: string) => ({ predecessorId, successorId });

describe('what two sides owe each other, as the other side reads it', () => {
  const rows = [
    row('prototype', 'waits_on', { due: '2027-02-10', overdue: true }),
    row('design', 'waits_on', { due: '2027-02-14', overdue: true }),
    row('review', 'owes', { due: '2027-02-28', waitsToStart: true }),
    row('accepted', 'owed', { due: '2027-03-07', agreed: false, waitsToStart: true }),
    row('go-live', 'owed', { due: '2027-08-31', agreed: false, otherDue: '2027-09-14' }),
  ];
  const links = [link('prototype', 'review'), link('design', 'review'), link('review', 'accepted')];

  it('says how much of our work theirs needs first, and never which', () => {
    const told = betweenSides(rows, links);
    expect(told.youOwe).toEqual([{ taskId: 'review', name: 'review', due: '2027-02-28', agreed: true, otherDue: null, kept: false, doneOn: null, overdue: false, waitsToStart: true, needs: 2 }]);
    expect(JSON.stringify(told)).not.toMatch(/prototype|design/);
  });

  it('says what they are owed as it was promised, both dates while the contract gives two, without our lateness, and whether it needs them first', () => {
    expect(betweenSides(rows, links).youAreOwed).toEqual([
      { taskId: 'accepted', name: 'accepted', due: '2027-03-07', agreed: false, otherDue: null, kept: false, doneOn: null, needsYou: true },
      { taskId: 'go-live', name: 'go-live', due: '2027-08-31', agreed: false, otherDue: '2027-09-14', kept: false, doneOn: null, needsYou: false },
    ]);
  });

  it('says what was delivered and waits for their answer, which needs nothing of theirs first', () => {
    const delivered = { on: '2027-03-05', daysAfter: 0, answerBy: '2027-03-19' };
    const told = betweenSides([row('review', 'owes'), row('accepted', 'owed', { due: '2027-03-07', delivered }), row('data', 'owes', { delivered: { on: null, daysAfter: null, answerBy: null } }), row('design', 'waits_on')], [link('review', 'accepted'), link('design', 'data')]);
    expect(told.youAreOwed).toEqual([expect.objectContaining({ taskId: 'accepted', kept: false, needsYou: false, delivered })]);
    expect(told.youOwe.map((r) => [r.taskId, r.needs, r.delivered])).toEqual([
      ['review', 0, undefined],
      ['data', 0, { on: null, daysAfter: null, answerBy: null }],
    ]);
  });

  it('counts neither what is done nor their own earlier work', () => {
    const { youOwe, youAreOwed } = betweenSides(
      [row('design', 'owed', { kept: true }), row('names', 'owes'), row('review', 'owes'), row('approval', 'owes', { kept: true }), row('accepted', 'owed')],
      [link('design', 'review'), link('names', 'review'), link('approval', 'accepted'), link('design', 'approval')],
    );
    expect(youOwe.map((r) => [r.taskId, r.needs])).toEqual([['names', 0], ['review', 0], ['approval', 0]]);
    expect(youAreOwed.map((r) => [r.taskId, r.needsYou])).toEqual([['design', false], ['accepted', false]]);
  });
});
