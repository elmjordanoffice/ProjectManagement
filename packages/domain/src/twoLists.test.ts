import { describe, expect, it } from 'vitest';
import { buildCommitments, type CommitmentLinkInput, type CommitmentTaskInput } from './commitments';
import { dayIsAsked, twoListsOf, type OwedByNobody, type WaitRow } from './twoLists';
import { waitingOnOf } from './trouble';

const TODAY = '2027-03-10';

function task(id: string, over: Partial<CommitmentTaskInput> = {}): CommitmentTaskInput {
  return { id, name: `Task ${id}`, row: id.charCodeAt(0), summary: false, milestone: false, start: '2027-03-01', finish: '2027-03-20', deadline: null, baselineFinish: null, percentComplete: 0, status: 'not_started', progress: 'on_track', critical: false, totalSlack: 5, waitingOn: [], assignees: [], owedToPartyId: null, notes: null, ...over };
}

type Link = readonly [before: string, after: string, type?: CommitmentLinkInput['type']];

/** The lists of one person, from a plan as the server builds it. `ends`: where the plan has a piece land. */
function lists(who: string, tasks: CommitmentTaskInput[], between: readonly Link[], ends: Record<string, string> = {}, given: readonly string[] = [], withheld: readonly string[] = [], owed: readonly OwedByNobody[] = []) {
  const links = between.map(([predecessorId, successorId, type = 'FS']) => ({ predecessorId, successorId, type }));
  const status = new Map(tasks.map((t) => [t.id, t.status]));
  const all = buildCommitments({ today: TODAY, links, checkins: [], managerPersonId: 'layla', tasks: tasks.map((t) => ({ ...t, waitingOn: waitingOnOf(links.filter((l) => l.successorId === t.id), (id) => status.get(id)) })) });
  return twoListsOf(all.filter((c) => !withheld.includes(c.taskId)), links, new Map(Object.entries(ends)), who, TODAY, new Set(given), owed);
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
    // The one that is later stands first.
    expect(said(waitsFor)).toEqual(['b late', 'a late']);
    // The review and the build she waits for are told with what holds them up.
    expect(waitsFor[0]).toMatchObject({ told: ['c', 'e'], behind: ['c', 'd', 'e'], waiting: ['salma'] });
  });

  it('puts the latest first of the late pieces that hold up the same work, whichever of them holds the most', () => {
    const more = task('f', { assignees: ['sami'], finish: '2027-04-20' });
    expect(said(lists('layla', [...PLAN, more], [...LINKS, ['a', 'f']]).waitsFor)).toEqual(['b late', 'a late']);
    expect(said(lists('layla', [...PLAN, more], [...LINKS, ['b', 'f']]).waitsFor)).toEqual(['b late', 'a late']);
  });

  it('keeps the late pieces that hold up the same work together, those that hold the most first, as Today asks about them', () => {
    // The document and the prototype hold up four between them and three each; the licence (s), alone, holds two.
    const more = [task('s', { assignees: ['rami'], finish: '2027-01-10', ...late }), task('t', { assignees: ['sami'], finish: '2027-04-20' }), task('u', { assignees: ['sami'], finish: '2027-04-21' })];
    const all = [...PLAN, ...more];
    expect(said(lists('layla', all, [...LINKS, ['s', 't'], ['s', 'u']]).waitsFor)).toEqual(['b late', 'a late', 's late']);
    // It holds as many as each of them, and the two together still more.
    const v = task('v', { assignees: ['hana'], finish: '2027-04-22' });
    const w = task('w', { assignees: ['lina'], finish: '2027-04-23' });
    const between: Link[] = [...LINKS, ['a', 'w'], ['s', 't'], ['s', 'u'], ['s', 'v']];
    expect(said(lists('layla', [...all, v, w], between).waitsFor)).toEqual(['b late', 'a late', 's late']);
  });

  it('leaves out what waits for the reader’s own late work: that is in the other list', () => {
    const { waitsFor, waitedOn } = lists('yousef', [PLAN[0]!, task('g', { assignees: ['tariq'] }), task('h', { assignees: ['yousef'], finish: '2027-03-08' })], [['a', 'g'], ['g', 'h']]);
    expect(waitsFor).toEqual([]);
    expect(waitedOn).toEqual([{ taskId: 'a', stands: 'late', told: ['h'], behind: ['h', 'g'], waiting: ['tariq', 'layla'] }]);
  });

  it('orders what isn’t late by its day: expected to miss it, the next two weeks, and what has time', () => {
    const tasks = [task('a', { assignees: ['rami'], finish: '2027-06-01' }), task('b', { assignees: ['dana'], finish: '2027-03-24' }), task('c', { assignees: ['lina'], finish: '2027-03-25' }), task('d', { assignees: ['hana'], finish: '2027-05-01' })];
    expect(said(lists('layla', tasks, [], { d: '2027-05-09' }).waitsFor)).toEqual(['d miss', 'b soon', 'c later', 'a later']);
  });

  it('asks nobody about what late work moves without holding it up', () => {
    // The handbook (e) can be written now; it only can't end before the milestone does.
    const { waitsFor } = lists('layla', PLAN, [['a', 'c'], ['b', 'c'], ['c', 'd'], ['d', 'e', 'FF']], { d: '2027-04-04', e: '2027-05-16' });
    expect(said(waitsFor)).toEqual(['b late', 'a late', 'e moved']);
    expect(waitsFor[0]!.behind).not.toContain('e');
  });

  it('waits for the party’s answer once a milestone is delivered, whoever delivered it', () => {
    const tasks = PLAN.map((t) => (t.id === 'd' ? { ...t, deadline: '2027-03-07', deliveredOn: '2027-03-09', deliveredTo: 'client' as const } : t.id === 'e' ? t : { ...t, status: 'done' as const, percentComplete: 100, progress: 'done' as const }));
    expect(said(lists('layla', tasks, LINKS).waitsFor)).toEqual(['d miss', 'e later']);
    expect(said(lists('tariq', tasks, LINKS).waitsFor)).toEqual(['d miss']);
    expect(lists('layla', tasks, LINKS).waitedOn).toEqual([]);
  });

  it('has a row for a piece whose day was given to them, beside whoever holds it up', () => {
    // Tariq's build waits for the milestone, and that for the document and the prototype.
    expect(said(lists('tariq', PLAN, LINKS).waitsFor)).toEqual(['b late', 'a late']);
    const { waitsFor } = lists('tariq', PLAN, LINKS, {}, ['d']);
    expect(said(waitsFor)).toEqual(['b late', 'a late', 'd late']);
    expect(waitsFor[2]).toMatchObject({ told: [], behind: ['e'] });
    // One they don't wait for, their own and one that is done make no row.
    expect(said(lists('sami', PLAN, LINKS, {}, ['d']).waitsFor)).toEqual([]);
    expect(said(lists('layla', PLAN, LINKS, {}, ['d']).waitsFor)).toEqual(['b late', 'a late']);
  });

  it('names whoever is late, and not whoever comes later, where work that nobody has stands between them', () => {
    // The document (a) is late; the screens (n) are nobody's; the build (e) and then the client's milestone (m), which nobody has, come after them.
    const plan = [
      task('a', { assignees: ['yousef'], finish: '2027-02-28', ...late }),
      task('n', { start: '2027-03-01', finish: '2027-04-04' }),
      task('e', { assignees: ['tariq'], start: '2027-04-05', finish: '2027-07-06' }),
    ];
    const owed: OwedByNobody = { taskId: 'm', name: 'm', row: 9, due: '2027-08-31', otherDue: null, overdue: false, waitedOnBy: [] };
    const { waitsFor } = lists('layla', plan, [['a', 'n'], ['n', 'e']], { e: '2027-08-03' }, [], [], [owed]);
    expect(said(waitsFor)).toEqual(['a late']);
    expect(waitsFor[0]).toMatchObject({ behind: ['e'] });
  });

  it('names nobody for whoever has nothing before their work', () => {
    expect(lists('lina', [...PLAN, task('f', { assignees: ['lina'], finish: '2027-05-20' })], LINKS).waitsFor).toEqual([]);
  });

  it('says nobody where all is done', () => {
    const done = PLAN.map((t) => ({ ...t, status: 'done' as const, percentComplete: 100, progress: 'done' as const }));
    expect(lists('layla', done, LINKS)).toEqual({ waitsFor: [], waitedOn: [] });
  });
});

describe('a list that names pieces it doesn’t hold', () => {
  const ENDS = { d: '2027-04-04', e: '2027-05-16' };
  const PEOPLE = ['layla', 'yousef', 'dana', 'salma', 'tariq'];

  it('is read without them, whichever pieces are left out, in the lists of everybody', () => {
    for (let left = 0; left < 2 ** PLAN.length; left++) {
      const withheld = PLAN.filter((_, i) => left & (1 << i)).map((t) => t.id);
      for (const who of PEOPLE) {
        const { waitsFor, waitedOn } = lists(who, PLAN, LINKS, ENDS, ['e'], withheld);
        const named = [...waitsFor, ...waitedOn].flatMap((r) => [r.taskId, ...r.told, ...r.behind]);
        expect([who, withheld, named.filter((id) => withheld.includes(id))]).toEqual([who, withheld, []]);
      }
    }
  });

  it('keeps the rows of the pieces it holds as they were, and counts none of the others behind them', () => {
    const { waitsFor } = lists('layla', PLAN, LINKS, ENDS, [], ['b', 'e']);
    expect(waitsFor).toEqual([{ taskId: 'a', stands: 'late', told: ['c'], behind: ['c', 'd'], waiting: ['salma'] }]);
    expect(said(lists('layla', PLAN, LINKS, ENDS, [], ['e']).waitsFor)).toEqual(['b late', 'a late']);
  });

  it('asks nobody about work whose only cause is left out: it stands by its date alone', () => {
    const { waitsFor } = lists('layla', PLAN, LINKS, ENDS, [], ['a', 'b']);
    expect(said(waitsFor)).toEqual(['c moved', 'e moved']);
  });
});

describe('whether its owner can be asked for a day', () => {
  const asked = (ends: Record<string, string> = {}, tasks = PLAN) => {
    const links = LINKS.map(([predecessorId, successorId]) => ({ predecessorId, successorId, type: 'FS' as const }));
    const status = new Map(tasks.map((t) => [t.id, t.status]));
    const all = buildCommitments({ today: TODAY, links, checkins: [], managerPersonId: 'layla', tasks: tasks.map((t) => ({ ...t, waitingOn: waitingOnOf(links.filter((l) => l.successorId === t.id), (id) => status.get(id)) })) });
    return all.filter((c) => dayIsAsked(c, new Map(Object.entries(ends)), TODAY)).map((c) => c.taskId);
  };

  it('is so of late work that can move, and not of what it holds up', () => {
    expect(asked()).toEqual(['a', 'b']);
  });

  it('is so of work that is expected to miss its day, and not once it keeps it, is done or waits for an answer', () => {
    const x = task('x', { assignees: ['rami'], milestone: true, deadline: '2027-04-11', finish: '2027-04-11', owedToPartyId: 'client' });
    const misses = { x: '2027-05-16' };
    expect(asked(misses, [x])).toEqual(['x']);
    expect(asked({ x: '2027-04-11' }, [x])).toEqual([]);
    expect(asked(misses, [{ ...x, status: 'done', percentComplete: 100, progress: 'done' }])).toEqual([]);
    expect(asked(misses, [{ ...x, deliveredOn: '2027-03-09', deliveredTo: 'client' }])).toEqual([]);
    // What waits for late work is asked about there.
    expect(asked({ e: '2027-05-16' })).toEqual(['a', 'b']);
  });
});

describe('who waits for somebody', () => {
  it('is said of each piece of theirs that others need, or that a party is owed', () => {
    expect(said(lists('layla', PLAN, LINKS).waitedOn)).toEqual(['d late']);
    expect(said(lists('salma', PLAN, LINKS).waitedOn)).toEqual(['c late']);
  });

  it('tells their work that waits for another piece of theirs with that one', () => {
    const { waitedOn } = lists('yousef', [...PLAN, task('f', { assignees: ['yousef'], finish: '2027-05-01' }), task('g', { assignees: ['lina'], finish: '2027-05-20' })], [...LINKS, ['e', 'f'], ['f', 'g']], { d: '2027-04-04', e: '2027-05-16', f: '2027-06-05' });
    expect(waitedOn).toEqual([{ taskId: 'a', stands: 'late', told: ['f'], behind: ['c', 'd', 'e', 'f', 'g'], waiting: ['salma', 'lina'] }]);
  });

  it('is said of what a party is owed and nobody has, where they answer for it, among their own by the same order', () => {
    const nobodys = (id: string, over: Partial<OwedByNobody> = {}): OwedByNobody => ({ taskId: id, name: `Task ${id}`, row: id.charCodeAt(0), due: '2027-03-05', otherDue: null, overdue: false, waitedOnBy: [], ...over });
    // The handover (x) is late and the lab (y) and the ward (z) wait for it, one behind the other; the site (v) lands after its date; the last two keep theirs.
    const tasks = [...PLAN, task('x', { owedToPartyId: 'client', finish: '2027-03-05', progress: 'late' }), task('y', { assignees: ['lina'], finish: '2027-04-01' }), task('z', { assignees: ['layla'], finish: '2027-04-09' })];
    const owed = [nobodys('v', { due: '2027-04-30' }), nobodys('t', { due: '2027-05-30' }), nobodys('u', { due: '2027-03-20' }), nobodys('x', { overdue: true, waitedOnBy: ['y'] })];
    const { waitsFor, waitedOn } = lists('layla', tasks, [...LINKS, ['x', 'y'], ['y', 'z']], { v: '2027-05-02' }, [], [], owed);
    expect(said(waitedOn)).toEqual(['x late', 'd late', 'v miss', 'u soon', 't later']);
    expect(waitedOn[0]).toEqual({ taskId: 'x', stands: 'late', told: [], behind: ['y', 'z'], waiting: ['lina'] });
    // Nobody has it, so there is nobody to wait for.
    expect(said(waitsFor)).toEqual(said(lists('layla', tasks, [...LINKS, ['x', 'y'], ['y', 'z']], { v: '2027-05-02' }).waitsFor));
  });

  it('runs on through work nobody has: whoever comes after it waits for what came before it', () => {
    // Nobody has the milestone (d) any more, and nobody the delivery (n) between the build (e) and the handbook (h).
    const tasks = [...PLAN.map((t) => (t.id === 'd' ? { ...t, assignees: [] } : t)), task('n'), task('h', { assignees: ['hana'], finish: '2027-05-01' })];
    const links: Link[] = [...LINKS, ['e', 'n'], ['n', 'h']];
    expect(lists('salma', tasks, links).waitedOn).toEqual([{ taskId: 'c', stands: 'late', told: [], behind: ['e', 'h'], waiting: ['tariq'] }]);
    // The build she waits for is told with what holds it up.
    expect(lists('hana', tasks, links).waitsFor).toMatchObject([{ taskId: 'b', told: ['e'], behind: ['c', 'e', 'h'] }, { taskId: 'a', told: ['e'], behind: ['c', 'e', 'h'] }]);
  });
});
