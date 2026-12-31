import { tasksWords, type TasksWords } from '@almodeer/i18n';
import type { AppRouterOutputs } from '@almodeer/server/router';
import TasksScreen from '@/tasks/TasksScreen';
import project from '../answers/schedule.json';
import task from '../answers/task.json';
import captured from '../answers/tasks.json';
import { bare, form, inColumn, Pressed, type Name } from '../pressed';
import { Refused, served, type Answers } from '../served';
import type { Stories, Story } from '../story';

type Out = AppRouterOutputs;
type Plan = Out['plan']['get'];
type PlanTask = Plan['tasks'][number];
type Commitments = Out['commitments']['list'];
type Activity = Out['tasks']['activity'];
type Said = Extract<Activity['items'][number], { kind: 'checkin' }>;

/** What the demo project's server said on 10 March 2027. */
const base = project as unknown as { 'me.get': NonNullable<Out['me']['get']>; 'plan.get': Plan; 'projects.list': Out['projects']['list']; 'projects.get': Out['projects']['get'] } & Answers;
const said = task as unknown as { 'commitments.list': Commitments; activity: Record<string, Activity> };
const weeks = captured as unknown as { 'tasks.workload': Out['tasks']['workload']; own: { 'tasks.workload': Out['tasks']['workload']; mine: Commitments['mine']; drafts: Out['commitments']['drafts'] } };
const plan = base['plan.get'];
const today = plan.today;
const idOf = (name: string) => plan.tasks.find((t) => t.name === name)!.id;
const person = (name: string) => plan.people.find((p) => p.name === name)!;
const ACCEPTED = idOf('Solution design accepted');
const LAYLA = person('Layla Haddad');
const YOUSEF = person('Yousef Karim');

const manager: Answers = {
  ...base,
  'commitments.list': said['commitments.list'],
  'commitments.drafts': [],
  'tasks.workload': weeks['tasks.workload'],
  'tasks.activity': (input: { taskId: string }) => said.activity[input.taskId] ?? { items: [], files: [] },
  'notHeard.askedForDate': [],
};
/** Yousef reads the same project: he keeps no plan, and answers for his work. */
const member: Answers = {
  ...manager,
  'me.get': { ...base['me.get'], user: { ...base['me.get'].user, name: YOUSEF.name, email: 'yousef@sarab.example' } },
  'projects.list': [{ ...base['projects.list'][0]!, myRole: 'team' }],
  'projects.get': { ...base['projects.get'], myRole: 'team', can: { ...base['projects.get'].can, manage: false } },
  'plan.get': { ...plan, canEdit: false, myRole: 'team', myPersonId: YOUSEF.id, workload: 'mine' },
  'commitments.list': { ...said['commitments.list'], myPersonId: YOUSEF.id, canRecordFor: false, mine: weeks.own.mine },
  'commitments.drafts': weeks.own.drafts,
  'tasks.workload': weeks.own['tasks.workload'],
};
/** The sponsor has no work of his own here, and nobody's weeks are his to read. */
const sponsor: Answers = {
  ...member,
  'projects.list': [{ ...base['projects.list'][0]!, myRole: 'sponsor' }],
  'plan.get': { ...plan, canEdit: false, myRole: 'sponsor', myPersonId: null, workload: null },
  'commitments.list': { ...said['commitments.list'], myPersonId: null, canRecordFor: false, mine: null },
};

/* ---- other days of the same project ---- */

const changed = (how: (t: PlanTask) => Partial<PlanTask> | null, over: Partial<Plan> = {}): Plan => ({ ...plan, ...over, tasks: plan.tasks.map((t) => ({ ...t, ...how(t) })) });
const delivery = { on: today, daysAfter: 3, to: 'client' } as const;
/** The solution design handed to the client today, who has still to answer (E168), as the server then gives it. */
const given: Answers = {
  'plan.get': changed((t) => (t.id === ACCEPTED ? { delivered: delivery, late: false, behind: false, waiting: false, deadlineMissed: false, expected: null, left: null, canStartOn: null } : null), { counts: { ...plan.counts, late: plan.counts.late - 1 } }),
  'commitments.list': { ...said['commitments.list'], commitments: said['commitments.list'].commitments.map((c) => (c.taskId === ACCEPTED ? { ...c, heldUp: false, heldUpBy: [], overdue: false, lateBy: 0, expectedOn: null, delivered: delivery } : c)) },
};
/** The day Layla gave for it. */
const day = '2027-04-04';
const item: Said = { kind: 'checkin', id: 'today', at: new Date(`${today}T09:00:00Z`), personName: LAYLA.name, confidence: 'will_miss', percent: null, note: null, noteSource: null, checkedOn: today, recordedOn: null, recordedBy: null, expectedOn: day, on: today };
const told: Answers = {
  'commitments.list': {
    ...said['commitments.list'],
    commitments: said['commitments.list'].commitments.map((c) => (c.taskId === ACCEPTED ? { ...c, expectedOn: day, owners: c.owners.map((o) => ({ ...o, checkedOn: today, confidence: 'will_miss', expectedOn: day, stale: false })) } : c)),
  },
  'tasks.activity': (input: { taskId: string }) => (input.taskId === ACCEPTED ? { items: [item], files: [] } : { items: [], files: [] }),
};
/** Three pieces whose day to start came and went with nothing before them. */
const START = ['Build appointment booking', 'Build test results and prescription renewals', 'Build secure messaging'].map(idOf);
const toStart = changed((t) => (START.includes(t.id) ? { waiting: false, ready: true, waitingOn: [], start: '2027-03-07' } : null));
/** Two pieces that ended in the last seven days stand on the board. */
const lately = changed((t) => (t.row === 6 ? { doneOn: '2027-03-09' } : t.row === 7 ? { status: 'done', late: false, percentComplete: 100, doneOn: '2027-03-05' } : null));
/** Nothing of the project has begun, so all but one of the board's columns are empty. */
const unbegun = changed((t) => (t.summary ? null : { status: 'not_started', percentComplete: 0, doneOn: null }));
const nobody = changed((t) => (t.id === START[0] ? { assignees: [] } : null));
const all = changed((t) => (t.assignees.some((a) => a.personId === LAYLA.id) ? { status: 'done', late: false, percentComplete: 100, doneOn: '2027-03-09' } : null));
/** A plan of several hundred tasks, with names of every length. */
const LONG = 'Prepare, translate and have signed the data processing agreement for every clinic that joins after the first release';
const many: Plan = {
  ...plan,
  tasks: [
    ...plan.tasks,
    ...Array.from({ length: 400 }, (_, i): PlanTask => {
      const from = plan.tasks.filter((t) => !t.summary)[i % 28]!;
      return { ...from, id: `${from.id}-${i}`, row: plan.tasks.length + i + 1, name: i % 9 ? `${from.name} ${i + 1}` : `${LONG} ${i + 1}`, waitingOn: from.waitingOn };
    }),
  ],
};
const empty: Plan = { ...plan, tasks: [], links: [], criticalPath: [], keyDate: null, counts: { ...plan.counts, tasks: 0, late: 0, behind: 0, critical: 0, done: 0 }, baseline: null };

/** The work ran in sprints before, and the project keeps what they were. */
type KeptSprint = Out['flow']['keptSprints']['sprints'][number];
const kept = (number: number, over: Partial<KeptSprint>): KeptSprint => ({
  id: `sprint-${number}`,
  number,
  name: null,
  goal: null,
  startsOn: '2027-01-17',
  endsOn: '2027-01-28',
  state: 'closed',
  count: { unit: 'points', done: 15, total: 20, added: 2, planned: 18 },
  cancelReason: null,
  started: true,
  cancelledOn: null,
  accepted: 3,
  returned: 1,
  items: [],
  review: null,
  retrospective: null,
  ...over,
});
const inFlow: Answers = { 'projects.get': { ...base['projects.get'], keptSprints: true } };
const sprints: Out['flow']['keptSprints'] = {
  sprints: [
    kept(1, { goal: 'Patients can see their next appointment' }),
    kept(2, { startsOn: '2027-01-31', endsOn: '2027-02-11', count: { unit: 'points', done: 20, total: 20, added: 0, planned: 20 }, returned: 0 }),
    // Two that the change ended before they started: one row, with nothing to open.
    ...[['2027-02-14', '2027-02-25'], ['2027-02-28', '2027-03-11']].map(([startsOn, endsOn], i) =>
      kept(3 + i, { startsOn: startsOn!, endsOn: endsOn!, state: 'cancelled', started: false, count: null, accepted: 0, returned: 0, cancelReason: 'The work changed to Step by step.', cancelledOn: '2027-02-12' }),
    ),
  ],
};

/** As many weeks as are asked for, as the server answers: those after the eight it was asked for that day have no work in them. */
const asMany = ({ weeks: count }: { weeks: number }): Out['tasks']['workload'] => {
  const kept = weeks['tasks.workload'];
  const later = Array.from({ length: Math.max(0, count - kept.weeks.length) }, (_, i) => i + 1);
  const free = { assignedDays: 0, waitingDays: 0, percent: 0, peakPercent: 0, taskIds: [] };
  const on = (day: string, days: number) => new Date(Date.parse(day) + days * 86_400_000).toISOString().slice(0, 10);
  const last = kept.weeks.at(-1)!;
  return {
    ...kept,
    weeks: [...kept.weeks, ...later.map((n) => ({ ...last, start: on(last.start, n * 7), end: on(last.end, n * 7) }))].slice(0, count),
    people: kept.people.map((who) => ({ ...who, cells: [...who.cells, ...later.map(() => ({ ...who.cells.at(-1)!, ...free }))].slice(0, count) })),
  };
};

/* ---- what is pressed ---- */

const [en, ar] = [tasksWords('en', today), tasksWords('ar', today)];
const its = (of: (w: TasksWords) => string): Name => [bare(of(en)), bare(of(ar))];
const MORE = its((w) => w.more);
/** On a phone everything the list can be narrowed by is a step further in, in the sheet of its one control. */
const FILTER: readonly Name[] =
  form === 'phone'
    ? [
        ['What is shown: List, All 28', 'ما يظهر: القائمة، الكل 28'],
        ['By person, phase or due date', 'حسب الشخص أو المرحلة أو الموعد'],
      ]
    : [its((w) => w.filter)];

const column = (id: 'not_started' | 'done') => inColumn([bare(en.schedule.statuses[id]), bare(ar.schedule.statuses[id])]);

interface With {
  who?: Answers;
  over?: Answers;
  press?: readonly Name[];
  params?: Record<string, string>;
}
const page = (view: string, { who = manager, over = {}, press, params }: With = {}): Story =>
  served({ at: '/run/tasks', params: { view, ...params }, answers: { ...who, ...over } }, () =>
    press ? (
      <Pressed each={press}>
        <TasksScreen />
      </Pressed>
    ) : (
      <TasksScreen />
    ),
  );

const stories: Stories = {
  board: page('board'),
  stack: page('board', { press: [...column('not_started'), its((w) => w.count(w.board.more, 16))] }),
  // Where a phone shows what is done it shows all of it.
  olddone: page('board', { press: form === 'phone' ? column('done') : [its((w) => w.count(w.board.show, 4))] }),
  unbegun: page('board', { over: { 'plan.get': unbegun } }),
  recent: page('board', { over: { 'plan.get': lately } }),
  toStart: page('board', { over: { 'plan.get': toStart } }),
  move: page('board', { press: [its((w) => w.named(w.move, 'Write the solution design document'))] }),
  byPerson: page('board', { params: { group: 'person' } }),
  byPhase: page('board', { params: { group: 'phase' } }),
  boardMany: page('board', { over: { 'plan.get': many } }),
  boardMember: page('board', { who: member }),
  deliveredBoard: page('board', { over: given }),
  list: page('list'),
  late: page('list', { params: { filter: 'late' } }),
  person: page('list', { params: { people: person('Tariq Habib').id } }),
  can: page('list', { params: { start: 'can' } }),
  listToStart: page('list', { over: { 'plan.get': toStart }, params: { start: 'should' } }),
  several: page('list', { press: [MORE, its((w) => w.schedule.chooseSeveral), its((w) => w.named(w.schedule.choose, 'Write the solution design document')), its((w) => w.named(w.schedule.choose, 'UX design and clickable prototype'))] }),
  // On a phone a task is added by the page's own button alone.
  adding: page('list', { press: form === 'phone' ? [] : [its((w) => w.named(w.list.addTo, 'Design'))] }),
  add: page('list', { press: [its((w) => w.schedule.add)] }),
  filter: page('list', { press: FILTER }),
  none: page('list', { params: { people: LAYLA.id, status: 'in_progress' } }),
  allGiven: page('list', { params: { people: 'none' } }),
  unassigned: page('list', { over: { 'plan.get': nobody }, params: { people: 'none' } }),
  listMany: page('list', { over: { 'plan.get': many }, params: { filter: 'late' } }),
  deliveredList: page('list', { over: given }),
  listReader: page('list', { who: sponsor }),
  kept: page('list', { over: { ...inFlow, 'flow.keptSprints': sprints }, params: { filter: 'late' } }),
  keptComing: page('list', { over: { ...inFlow, 'flow.keptSprints': undefined }, params: { filter: 'late' } }),
  keptFailed: page('list', { over: { ...inFlow, 'flow.keptSprints': new Refused('INTERNAL_SERVER_ERROR') }, params: { filter: 'late' } }),
  mine: page('mine'),
  told: page('mine', { over: told }),
  minePerson: page('mine', { who: member }),
  deliveredMine: page('mine', { over: given }),
  mineDone: page('mine', { over: { 'plan.get': all } }),
  mineFree: page('mine', { who: { ...member, 'plan.get': { ...(member['plan.get'] as Plan), myPersonId: person('Hana Aziz').id } } }),
  mineNobody: page('mine', { who: sponsor }),
  mineWaits: page('mine', { over: { 'commitments.list': undefined } }),
  load: page('workload'),
  week: page('workload', { press: [its((w) => `${w.fill(w.load.week, { date: w.long('2027-03-21'), days: w.count(w.load.days, 10) })}${w.fill(w.load.weekOver, { over: w.count(w.load.over, 5) })}`)] }),
  weeksFit: page('workload', { over: { 'tasks.workload': asMany } }),
  loadMine: page('workload', { who: member }),
  loadFailed: page('workload', { over: { 'tasks.workload': new Refused('INTERNAL_SERVER_ERROR') } }),
  more: page('board', { press: [MORE] }),
  empty: page('board', { over: { 'plan.get': empty } }),
  emptyReader: page('board', { over: { 'plan.get': { ...empty, canEdit: false, myRole: 'team' } } }),
  loading: page('board', { over: { 'plan.get': undefined } }),
  failed: page('board', { over: { 'plan.get': new Refused('INTERNAL_SERVER_ERROR') } }),
};

export default stories;
