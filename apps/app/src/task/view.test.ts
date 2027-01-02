import { describe, expect, it } from 'vitest';
import { taskPanelWords } from '@almodeer/i18n';
import type { Commitment, CommitmentsData } from '../commitments/data';
import type { PlanSnapshot, PlanTask } from '../plan/data';
import type { ActivityItem } from './useTask';
import { after, alsoHolding, canUpdateProgress, doneWords, lastSaid, leadOf, ownersOf, stoneOf, toRecord, troubled, waiterOf, type LeadOf, type Owner } from './view';

const today = '2027-03-10';
const w = taskPanelWords('en', today);
const c = (more: Partial<Commitment>) => ({ taskId: 'a', name: 'Write the design', kept: false, overdue: false, heldUp: false, heldUpBy: [], expectedOn: null, waitedOnBy: [], owners: [], due: '2027-04-18', otherDue: null, lateBy: 0, milestone: false, start: '2027-03-15', ...more }) as unknown as CommitmentsData['commitments'][number];
const lead = (more: Partial<LeadOf>) => leadOf({ task: { summary: false, status: 'in_progress', assignees: [{ personId: 'y', allocation: 100 }] } as LeadOf['task'], c: c({}), today, mine: false, manages: true, path: false, ...more });

describe('what was said of it last', () => {
  const added = { kind: 'change', on: '2027-03-10', actorName: 'Layla Haddad' } as ActivityItem;
  it('is nothing for a task that was only added or changed', () => {
    expect([lastSaid([]), lastSaid([added, added])]).toEqual([null, null]);
  });
  it('is the last comment or answer, whatever was changed after it', () => {
    const comment = { kind: 'comment', on: '2027-03-08', authorName: 'Yousef Karim' } as ActivityItem;
    const answer = { kind: 'checkin', on: '2027-03-09', personName: 'Dana Yassin' } as ActivityItem;
    expect(lastSaid([added, comment, added])).toEqual({ by: 'Yousef Karim', on: '2027-03-08' });
    expect(lastSaid([comment, answer, added])).toEqual({ by: 'Dana Yassin', on: '2027-03-09' });
  });
});

describe('the one thing a task is opened for', () => {
  it('is its owner’s answer while it is ahead, and their date once it is late', () => {
    expect(lead({ mine: true })).toBe('question');
    expect(lead({ mine: true, c: c({ overdue: true }) })).toBe('give');
  });
  it('asks for a date where the reader manages, and only reads for anyone else', () => {
    expect(lead({ c: c({ overdue: true }) })).toBe('ask');
    expect(lead({ c: c({ overdue: true }), manages: false })).toBe('still');
    expect(lead({})).toBe('still');
  });
  it('never asks about late work that waits for other late work', () => {
    expect(lead({ mine: true, c: c({ overdue: true, heldUp: true }) })).toBe('held');
  });
  it('says the day given while it is still to come, and asks again once it has passed', () => {
    expect(lead({ c: c({ overdue: true, expectedOn: '2027-03-17' }) })).toBe('lands');
    expect(lead({ c: c({ overdue: true, expectedOn: '2027-03-01' }) })).toBe('ask');
  });
  it('is the phase, the way to acceptance, done work and work nobody has, before any of those', () => {
    const task = (more: object) => ({ summary: false, status: 'in_progress', assignees: [], ...more }) as unknown as LeadOf['task'];
    expect(lead({ task: task({ summary: true }) })).toBe('phase');
    expect(lead({ path: true, task: task({ status: 'done' }) })).toBe('path');
    expect(lead({ task: task({ status: 'done' }) })).toBe('done');
    expect(lead({ task: task({}) })).toBe('nobody');
  });
  it('asks nothing of anyone once it was delivered and waits for its party', () => {
    const task = { summary: false, status: 'not_started', assignees: [{ personId: 'y', allocation: 100 }], delivered: { on: today, daysAfter: 3, to: 'client' } } as LeadOf['task'];
    for (const mine of [true, false]) expect(lead({ task, mine, c: c({ expectedOn: '2027-04-04' }) })).toBe('delivered');
    expect(lead({ task, path: true })).toBe('path');
  });
});

const people = [
  { id: 'y', name: 'Yousef Karim', partyKind: 'internal', hasAccount: true, onProject: true },
  { id: 'd', name: 'Dana Aziz', partyKind: 'internal', hasAccount: false, onProject: true },
  { id: 'q', name: 'Salma Nasser', partyKind: 'client', hasAccount: true, onProject: true },
] as unknown as PlanSnapshot['people'];
const owner = (more: Partial<Owner>): Owner => ({ id: 'y', name: 'Yousef Karim', side: 'us', me: false, hasAccount: true, share: 100, confidence: null, checkedOn: null, expectedOn: null, stale: false, note: null, recordedBy: null, ...more });

describe('who has it', () => {
  it('is told with their side and the last thing they said', () => {
    const said = { personId: 'q', confidence: 'at_risk', checkedOn: '2027-03-08', expectedOn: null, stale: false, note: 'Two are out', recordedBy: null };
    const list = ownersOf({ assignees: [{ personId: 'y', allocation: 50 }, { personId: 'q', allocation: 100 }, { personId: 'gone', allocation: 100 }] } as unknown as PlanTask, { people, myPersonId: 'y' }, c({ owners: [said] } as unknown as Partial<Commitment>));
    expect(list.map((o) => [o.name, o.side, o.me, o.confidence, o.share])).toEqual([
      ['Yousef Karim', 'you', true, null, 50],
      ['Salma Nasser', 'client', false, 'at_risk', 100],
    ]);
  });
  it('has an answer written down only for someone who can’t sign in', () => {
    const list = [owner({}), owner({ id: 'd', hasAccount: false })];
    expect(toRecord(list, true).map((o) => o.id)).toEqual(['d']);
    expect(toRecord(list, false)).toEqual([]);
  });
  it('turns the stone while their word is fresh', () => {
    expect(stoneOf('open', [owner({ confidence: 'at_risk' })])).toBe('risk');
    expect(stoneOf('open', [owner({ confidence: 'at_risk' }), owner({ confidence: 'will_miss' })])).toBe('late');
    expect(stoneOf('open', [owner({ confidence: 'at_risk', stale: true })])).toBe('open');
    expect(stoneOf('done', [owner({ confidence: 'at_risk' })])).toBe('done');
    const going = { status: 'in_progress' } as const;
    expect(troubled(going, [owner({ confidence: 'likely' }), owner({ confidence: 'at_risk' })])).toBe('at_risk');
    expect(troubled(going, [owner({ confidence: 'sure' })])).toBeNull();
  });
  it('says no trouble of work that is done or delivered, whatever was last said of it', () => {
    expect(troubled({ status: 'done' }, [owner({ confidence: 'will_miss' })])).toBeNull();
    expect(troubled({ status: 'in_progress', delivered: { on: today, daysAfter: 3, to: 'client' } }, [owner({ confidence: 'will_miss' })])).toBeNull();
  });
  it('may tick it only when they have it or manage the plan, and nobody ticks a phase', () => {
    const task = { summary: false, assignees: [{ personId: 'y', allocation: 100 }] } as Pick<PlanTask, 'summary' | 'assignees'>;
    expect(canUpdateProgress({ canEdit: false, myPersonId: 'y' }, task)).toBe(true);
    expect(canUpdateProgress({ canEdit: false, myPersonId: 'd' }, task)).toBe(false);
    expect(canUpdateProgress({ canEdit: false, myPersonId: null }, task)).toBe(false);
    expect(canUpdateProgress({ canEdit: true, myPersonId: 'y' }, { ...task, summary: true })).toBe(false);
  });
});

describe('a finished task', () => {
  const said = (task: Partial<PlanTask>, more: Partial<Commitment>) => doneWords({ milestone: false, doneOn: '2027-03-10', ...task } as PlanTask, c(more), w).replaceAll('\u00A0', ' ');
  it('says the day it was done and how late that was', () => {
    expect(said({}, { due: '2027-02-14' })).toBe('Done on 10 March, 24 days late');
    expect(said({ milestone: true }, { due: '2027-03-07' })).toBe('Met on 10 March, 3 days late');
  });
  it('says only the day where it was in time, or nothing was due', () => {
    expect(said({}, { due: '2027-03-10' })).toBe('Done on 10 March');
    expect(doneWords({ milestone: false, doneOn: '2027-03-10' }, null, w).replaceAll('\u00A0', ' ')).toBe('Done on 10 March');
  });
  it('says only that it is done where nobody kept the day', () => {
    expect(said({ doneOn: null }, { due: '2027-02-14' })).toBe('Done');
    expect(said({ doneOn: null, milestone: true }, {})).toBe('Met');
  });
});

describe('what waits on it', () => {
  const list = [c({ taskId: 'a', waitedOnBy: ['b', 'd'] }), c({ taskId: 'b', waitedOnBy: ['e'], start: '2027-04-02' }), c({ taskId: 'd', waitedOnBy: ['e'], start: '2027-03-20' }), c({ taskId: 'e', waitedOnBy: ['a', 'f'] }), c({ taskId: 'f', kept: true })];
  it('is every open piece after it once, the nearest first', () => {
    expect(after('a', list)).toEqual([{ id: 'd', step: 1 }, { id: 'b', step: 1 }, { id: 'e', step: 2 }]);
  });
  it('counts the other late work that holds the same pieces', () => {
    const held = (...ids: string[]) => c({ heldUpBy: ids.map((taskId) => ({ taskId, name: taskId, owners: [], daysLate: 3 })) } as unknown as Partial<Commitment>);
    expect(alsoHolding('a', [held('a', 'x'), held('a', 'x', 'y')])).toBe(2);
    expect(alsoHolding('a', [held('a')])).toBe(0);
  });
  it('says how late the client’s piece is and that it waits for us, and of our own only how late', () => {
    const data = { commitments: [], parties: [{ id: 'qp', kind: 'client' }, { id: 'us', kind: 'internal' }], people: [{ id: 'q', name: 'Salma Nasser', partyId: 'qp' }, { id: 'y', name: 'Yousef Karim', partyId: 'us' }] } as unknown as CommitmentsData;
    const held = { overdue: true, lateBy: 10, heldUpBy: [{ taskId: 'a' }, { taskId: 'x' }] };
    expect(waiterOf(c({ ...held, owners: [{ personId: 'q' }] } as unknown as Partial<Commitment>), data, w, 'y')).toMatchObject({ end: '10 days late', waits: 'waits for both', late: true, state: 'late', owners: ['Salma Nasser'] });
    // To the client themselves it only waits.
    expect(waiterOf(c({ ...held, owners: [{ personId: 'q' }] } as unknown as Partial<Commitment>), data, w, 'q')).toMatchObject({ end: 'waits for both', waits: null, late: false, state: 'open' });
    expect(waiterOf(c({ ...held, owners: [{ personId: 'y' }] } as unknown as Partial<Commitment>), data, w, 'y')).toMatchObject({ end: '10 days late', waits: null, late: true, state: 'late' });
    expect(waiterOf(c({ owners: [{ personId: 'y' }] } as unknown as Partial<Commitment>), data, w, 'y')).toMatchObject({ end: 'Due 18 Apr', late: false });
    expect(waiterOf(c({ delivered: { on: today, daysAfter: 0 } }), data, w, 'y').end.replaceAll('\u00A0', ' ')).toBe('Delivered on 10 Mar');
  });
});
