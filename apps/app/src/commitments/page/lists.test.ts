import { describe, expect, it } from 'vitest';
import { blockedChains, buildCommitments, mergeChains, waitingOnOf, type CommitmentTaskInput } from '@almodeer/domain';
import type { PlanTask } from '../../plan/data';
import { pathOfWork } from '../../today/chain';
import type { CommitmentsData } from '../data';
import { foldOf, leadOf, waitsOf, type Wait, type WaitLink } from './lists';
import { piecesOf } from './view';

const TODAY = '2027-03-10';
const late = { status: 'in_progress', progress: 'late' } as const;
const task = (id: string, name: string, who: string, finish: string, over: Partial<CommitmentTaskInput> = {}): CommitmentTaskInput => ({ id, name, row: id.charCodeAt(0), summary: false, milestone: false, start: '2027-02-01', finish, deadline: null, baselineFinish: null, percentComplete: 0, status: 'not_started', progress: 'on_track', critical: false, totalSlack: 5, waitingOn: [], assignees: [who], owedToPartyId: null, notes: null, ...over });

// Yousef's document and Dana's prototype hold up Salma's review, the review Layla's milestone, the milestone Tariq's build; the document alone holds the handbook too.
const PLAN = [
  task('a', 'Document', 'yousef', '2027-02-14', { percentComplete: 60, ...late }),
  task('b', 'Prototype', 'dana', '2027-02-10', late),
  task('c', 'Review', 'salma', '2027-02-28'),
  task('d', 'Design accepted', 'layla', '2027-03-07', { milestone: true, owedToPartyId: 'qamar' }),
  task('e', 'Build', 'tariq', '2027-04-11'),
  task('f', 'Handbook', 'yousef', '2027-07-25'),
];
const LINKS: WaitLink[] = [['a', 'c'], ['b', 'c'], ['c', 'd'], ['d', 'e'], ['a', 'f']].map(([predecessorId, successorId]) => ({ predecessorId: predecessorId!, successorId: successorId! }));

const PEOPLE = [['layla', 'Layla Haddad', 'internal'], ['yousef', 'Yousef Karim', 'internal'], ['dana', 'Dana Yassin', 'internal'], ['tariq', 'Tariq Habib', 'internal'], ['salma', 'Salma Rahman', 'client']] as const;

function dataOf(tasks: CommitmentTaskInput[], links: readonly WaitLink[]): CommitmentsData {
  const status = new Map(tasks.map((t) => [t.id, t.status]));
  const all = links.map((l) => ({ ...l, type: 'FS' as const }));
  return {
    today: TODAY,
    myPersonId: 'layla',
    commitments: buildCommitments({ today: TODAY, links: all, checkins: [], managerPersonId: 'layla', tasks: tasks.map((t) => ({ ...t, waitingOn: waitingOnOf(all.filter((l) => l.successorId === t.id), (id) => status.get(id)) })) }),
    people: PEOPLE.map(([id, name, partyKind]) => ({ id, name, partyKind, partyId: partyKind === 'internal' ? 'us' : 'qamar', partyName: '', roleTitle: null, hasAccount: true, onProject: true, told: false })),
    parties: [{ id: 'us', name: 'Sarab Systems', kind: 'internal' }, { id: 'qamar', name: 'Qamar Health Cluster', kind: 'client' }],
    told: [],
  } as unknown as CommitmentsData;
}
function waits(who: string, tasks = PLAN, links = LINKS) {
  const data = dataOf(tasks, links);
  return waitsOf(data, piecesOf(data, tasks.map((t) => ({ ...t, expected: null, due: t.finish, deadlines: [] })) as unknown as PlanTask[], { manages: true, dated: false }), links, who);
}
const names = (row: Wait) => [...row.people.map((p) => p.name.split(' ')[0]), ...row.parties.map((p) => p.name)];

describe('the two lists', () => {
  it('lead with the same person as Today, whichever late piece holds the most', () => {
    for (const links of [LINKS, [...LINKS.filter((l) => l.successorId !== 'f'), { predecessorId: 'b', successorId: 'f' }]]) {
      const data = dataOf(PLAN, links);
      const [chain] = mergeChains(blockedChains(data.commitments), data.commitments);
      const byId = new Map(data.commitments.map((c) => [c.taskId, c]));
      const tasks = chain!.roots.map(({ taskId }) => ({ taskId, name: '', owners: [], due: byId.get(taskId)!.due, percent: 0, daysLate: byId.get(taskId)!.lateBy, downstream: 0 }));
      const today = pathOfWork({ tasks, next: [] } as unknown as Parameters<typeof pathOfWork>[0], { list: data, length: () => null, me: 'layla', open: () => ({ onPress: () => undefined }) });
      const { waitsFor } = waits('layla', PLAN, links);
      expect(waitsFor.filter((r) => r.stands === 'late').map((r) => r.id)).toEqual(today.late.map((t) => t.id));
    }
  });

  it('name whoever has the late work, and in the reader’s own list whoever waits for it, a party with them', () => {
    const { waitsFor, waitedOn } = waits('layla');
    expect(waitsFor.slice(0, 2).map((r) => [r.piece.name, names(r)])).toEqual([['Document', ['Yousef']], ['Prototype', ['Dana']]]);
    expect(waitedOn.map((r) => [r.piece.name, names(r)])).toEqual([['Design accepted', ['Tariq', 'Qamar Health Cluster']]]);
  });

  it('wait for the party a milestone was delivered to, and not for whoever delivered it', () => {
    const tasks = PLAN.map((t) => (t.id === 'd' ? { ...t, deadline: '2027-03-07', deliveredOn: '2027-03-09', deliveredTo: 'client' as const } : 'abc'.includes(t.id) ? { ...t, status: 'done' as const, progress: 'done' as const, percentComplete: 100 } : t));
    expect(names(waits('tariq', tasks).waitsFor[0]!)).toEqual(['Qamar Health Cluster']);
  });
});

describe('what a list shows', () => {
  const row = (id: string, stands: Wait['stands']) => ({ id, stands }) as Wait;

  it('folds what has time under what needs a look, and leaves no line for one row alone', () => {
    const rows = [row('a', 'late'), row('b', 'miss'), row('c', 'soon'), row('d', 'moved'), row('e', 'later')];
    expect(foldOf(rows)).toMatchObject({ shown: rows.slice(0, 3), rest: rows.slice(3), calm: false });
    expect(foldOf(rows.slice(0, 4))).toMatchObject({ shown: rows.slice(0, 4), rest: [] });
  });

  it('is calm only where all of it keeps its day, and then names what comes next', () => {
    expect(foldOf([row('a', 'later'), row('b', 'later')])).toMatchObject({ shown: [{ id: 'a' }], rest: [{ id: 'b' }], calm: true });
    expect(foldOf([row('a', 'moved'), row('b', 'later'), row('c', 'later')])).toMatchObject({ shown: [{ id: 'a' }], calm: false });
  });

  it('leads with the first late row its reader can do something about, and with the first of all where there is none', () => {
    const lists = { waitsFor: [row('a', 'late'), row('b', 'late')], waitedOn: [row('c', 'late')] };
    expect(leadOf(lists, ['waitsFor', 'waitedOn'], ({ id }) => id !== 'a')).toEqual({ list: 'waitsFor', id: 'b' });
    expect(leadOf(lists, ['waitedOn', 'waitsFor'], () => false)).toEqual({ list: 'waitedOn', id: 'c' });
    expect(leadOf({ waitsFor: [row('a', 'miss')], waitedOn: [] }, ['waitsFor', 'waitedOn'], () => true)).toBeNull();
  });
});
