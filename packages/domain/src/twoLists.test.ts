import { describe, expect, it } from 'vitest';
import { buildCommitments, type CommitmentLinkInput, type CommitmentTaskInput } from './commitments';
import { twoListsOf, type WaitRow } from './twoLists';
import { waitingOnOf } from './trouble';

const TODAY = '2027-03-10';

function task(id: string, over: Partial<CommitmentTaskInput> = {}): CommitmentTaskInput {
  return { id, name: `Task ${id}`, row: id.charCodeAt(0), summary: false, milestone: false, start: '2027-03-01', finish: '2027-03-20', deadline: null, baselineFinish: null, percentComplete: 0, status: 'not_started', progress: 'on_track', critical: false, totalSlack: 5, waitingOn: [], assignees: [], owedToPartyId: null, notes: null, ...over };
}

type Link = readonly [before: string, after: string, type?: CommitmentLinkInput['type']];

/** The lists of one person, from a plan as the server builds it. `ends`: where the plan has a piece land. */
function lists(who: string, tasks: CommitmentTaskInput[], between: readonly Link[], ends: Record<string, string> = {}) {
  const links = between.map(([predecessorId, successorId, type = 'FS']) => ({ predecessorId, successorId, type }));
  const status = new Map(tasks.map((t) => [t.id, t.status]));
  const all = buildCommitments({ today: TODAY, links, checkins: [], managerPersonId: 'layla', tasks: tasks.map((t) => ({ ...t, waitingOn: waitingOnOf(links.filter((l) => l.successorId === t.id), (id) => status.get(id)) })) });
  return twoListsOf(all, links, new Map(Object.entries(ends)), who, TODAY);
}
const said = (rows: readonly WaitRow[]) => rows.map((r) => `${r.taskId} ${r.stands}`);

// Yousef's document (a) and Dana's prototype (b) are late by themselves. Salma's review (c) waits for both, Layla's milestone (d) for the review, Tariq's build (e) for the milestone.
const late = { status: 'in_progress', progress: 'late' } as const;
const PLAN = [
  task('a', { assignees: ['yousef'], finish: '2027-02-14', ...late }),
  task('b', { assignees: ['dana'], finish: '2027-02-10', ...late }),
  task('c', { assignees: ['salma'], start: '2027-02-15', finish: '2027-02-28' }),
  task('d', { assignees: ['layla'], milestone: true, finish: '2027-03-07', owedToPartyId: 'client' }),
  task('e', { assignees: ['tariq'], finish: '2027-04-11' }),
];
const LINKS: Link[] = [['a', 'c'], ['b', 'c'], ['c', 'd'], ['d', 'e']];

describe('whom somebody waits for', () => {
  it('names whoever holds it up, and not whoever is held up with it', () => {
    const { waitsFor } = lists('layla', PLAN, LINKS);
    expect(said(waitsFor)).toEqual(['a late', 'b late']);
    // The review and the build she waits for are told with what holds them up.
    expect(waitsFor[0]).toMatchObject({ told: ['c', 'e'], behind: ['c', 'd', 'e'] });
  });

  it('puts what the most waits on first among the late, whatever its days', () => {
    expect(said(lists('layla', [...PLAN, task('f', { assignees: ['sami'], finish: '2027-04-20' })], [...LINKS, ['a', 'f']]).waitsFor)).toEqual(['a late', 'b late']);
    expect(said(lists('layla', [...PLAN, task('f', { assignees: ['sami'], finish: '2027-04-20' })], [...LINKS, ['b', 'f']]).waitsFor)).toEqual(['b late', 'a late']);
  });

  it('leaves out what waits for the reader’s own late work: that is in the other list', () => {
    const { waitsFor, waitedOn } = lists('yousef', [PLAN[0]!, task('g', { assignees: ['tariq'] }), task('h', { assignees: ['yousef'], finish: '2027-03-08' })], [['a', 'g'], ['g', 'h']]);
    expect(waitsFor).toEqual([]);
    expect(waitedOn).toEqual([{ taskId: 'a', stands: 'late', told: ['h'], behind: ['g', 'h'] }]);
  });

  it('orders what isn’t late by its day: expected to miss it, the next two weeks, and what has time', () => {
    const tasks = [task('a', { assignees: ['rami'], finish: '2027-06-01' }), task('b', { assignees: ['dana'], finish: '2027-03-24' }), task('c', { assignees: ['lina'], finish: '2027-03-25' }), task('d', { assignees: ['hana'], finish: '2027-05-01' })];
    expect(said(lists('layla', tasks, [], { d: '2027-05-09' }).waitsFor)).toEqual(['d miss', 'b soon', 'c later', 'a later']);
  });

  it('asks nobody about what late work moves without holding it up', () => {
    // The handbook (e) can be written now; it only can't end before the milestone does.
    const { waitsFor } = lists('layla', PLAN, [['a', 'c'], ['b', 'c'], ['c', 'd'], ['d', 'e', 'FF']], { d: '2027-04-04', e: '2027-05-16' });
    expect(said(waitsFor)).toEqual(['a late', 'b late', 'e moved']);
    expect(waitsFor[0]!.behind).not.toContain('e');
  });

  it('waits for the party’s answer once a milestone is delivered, whoever delivered it', () => {
    const tasks = PLAN.map((t) => (t.id === 'd' ? { ...t, deadline: '2027-03-07', deliveredOn: '2027-03-09', deliveredTo: 'client' as const } : t.id === 'e' ? t : { ...t, status: 'done' as const, percentComplete: 100, progress: 'done' as const }));
    expect(said(lists('layla', tasks, LINKS).waitsFor)).toEqual(['d miss', 'e later']);
    expect(said(lists('tariq', tasks, LINKS).waitsFor)).toEqual(['d miss']);
    expect(lists('layla', tasks, LINKS).waitedOn).toEqual([]);
  });

  it('says nobody where all is done', () => {
    const done = PLAN.map((t) => ({ ...t, status: 'done' as const, percentComplete: 100, progress: 'done' as const }));
    expect(lists('layla', done, LINKS)).toEqual({ waitsFor: [], waitedOn: [] });
  });
});

describe('who waits for somebody', () => {
  it('is said of each piece of theirs that others need, or that a party is owed', () => {
    expect(said(lists('layla', PLAN, LINKS).waitedOn)).toEqual(['d late']);
    expect(said(lists('salma', PLAN, LINKS).waitedOn)).toEqual(['c late']);
  });

  it('tells their work that waits for another piece of theirs with that one', () => {
    const { waitedOn } = lists('yousef', [...PLAN, task('f', { assignees: ['yousef'], finish: '2027-05-01' }), task('g', { assignees: ['lina'], finish: '2027-05-20' })], [...LINKS, ['e', 'f'], ['f', 'g']], { d: '2027-04-04', e: '2027-05-16', f: '2027-06-05' });
    expect(waitedOn).toEqual([{ taskId: 'a', stands: 'late', told: ['f'], behind: ['c', 'd', 'e', 'f', 'g'] }]);
  });
});
