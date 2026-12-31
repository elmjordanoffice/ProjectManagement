import { scheduleWords, type ScheduleWords } from '@almodeer/i18n';
import { ScheduleScreen } from '@/schedule/ScheduleScreen';
import type { AppRouterOutputs } from '@almodeer/server/router';
import captured from '../answers/schedule.json';
import task from '../answers/task.json';
import settings from '../answers/p5-settings.json';
import { bare, form, Pressed, type Name } from '../pressed';
import { Refused, served, type Answers } from '../served';
import type { Stories, Story } from '../story';

type Plan = AppRouterOutputs['plan']['get'];
/** What the demo project's server said on 10 March 2027. */
const said = captured as unknown as { 'me.get': NonNullable<AppRouterOutputs['me']['get']>; 'plan.get': Plan; 'projects.list': AppRouterOutputs['projects']['list'] } & Answers;
const plan = said['plan.get'];
const me = said['me.get'];

interface With {
  over?: { [name: string]: unknown };
  press?: readonly Name[];
  params?: Record<string, string>;
}
const page = ({ over = {}, press, params }: With = {}): Story =>
  served({ at: '/plan/schedule', params, answers: { ...said, ...over } }, () => (press ? <Pressed each={press}><ScheduleScreen /></Pressed> : <ScheduleScreen />));

const [en, ar] = [scheduleWords('en', plan.today), scheduleWords('ar', plan.today)];
/** A control by its words in either language. */
const its = (of: (w: ScheduleWords) => string) => [bare(of(en)), bare(of(ar))] as const;
const FROM_TODAY = its((w) => w.reading.today);
/** On a phone the ways to look at it are in the sheet of its one control, which stays until it is closed. */
const looked = (...each: (typeof FROM_TODAY)[]) =>
  form === 'phone' ? [['What is shown: By date, All 28', 'ما يظهر: حسب التاريخ، الكل 28'] as const, ...each, ['Done', 'تم'] as const] : each;
/** A phone has no table. */
const TABLE = form === 'phone' ? [] : [its((w) => w.table)];
const ADD = its((w) => w.add);
/** Only a phone asks whether to go by date or by phase: elsewhere the phases always stand over their tasks. */
const PHASE = form === 'phone' ? [its((w) => w.byPhase)] : [];
const MORE = its((w) => w.more);
/** What can be laid over the bars has a menu of its own on a computer, and is in the other menu on a tablet. On a phone there is nothing of it. */
const laid = (layer: Name) => (form === 'phone' ? [] : [form === 'tablet' ? MORE : its((w) => w.show), layer]);
const KEYS = form === 'phone' ? [] : [MORE, its((w) => w.shortcuts)];
const ring = (row: number) => its((w) => w.fill(w.choose, { name: plan.tasks[row - 1]!.name }));
/** On a phone the whole row is the ring, and says after its name what it shows. */
const choose = (row: number): Name => (form === 'phone' ? new RegExp(`^(${ring(row).join('|')})`) : ring(row));

/** Two rows chosen by their rings; on a touch screen the rings come once several are being chosen. */
const CHOSEN = [...(form !== 'desktop' ? [MORE, its((w) => w.chooseSeveral)] : []), choose(13), choose(14)];

const empty: Plan = { ...plan, tasks: [], links: [], criticalPath: [], keyDate: null, counts: { ...plan.counts, tasks: 0, late: 0, behind: 0, critical: 0, datesMissed: 0, datesExpectedMissed: 0, done: 0 }, baseline: null };

/** What the contract dates, once a person has confirmed it, before any of it is in the plan. */
const contracted: AppRouterOutputs['newProject']['contractMilestones'] = {
  client: { id: 'client', name: 'Qamar Health Cluster' },
  offered: plan.tasks.filter((t) => t.milestone && t.deadline).map((t) => ({ factId: t.id, name: t.name, date: t.deadline!, clause: 'Annex B', added: false })),
  needsRule: [],
};

/** A milestone the client was handed today and has still to answer (E168), as the server gives it. */
const given: Plan = {
  ...plan,
  tasks: plan.tasks.map((t) => (t.name === 'Solution design accepted' ? { ...t, delivered: { on: plan.today, daysAfter: 3, to: 'client' }, late: false, behind: false, waiting: false, deadlineMissed: false, expected: null, left: null, canStartOn: null } : t)),
  counts: { ...plan.counts, late: plan.counts.late - 1, datesMissed: 0, datesMetLate: 1 },
};
/** Beside it, another of the contract's dates that was missed. */
const missedToo: Plan = {
  ...given,
  tasks: given.tasks.map((t) => (t.name === 'Integration complete' ? { ...t, deadline: '2027-03-04', due: '2027-03-04', deadlines: [{ date: '2027-03-04', source: 'Annex B, M3' }], deadlineMissed: true, late: true } : t)),
  counts: { ...given.counts, late: plan.counts.late, datesMissed: 1, datesExpectedMissed: plan.counts.datesExpectedMissed - 1 },
};
/** The contract gives everything until the end of the year. */
const inTime: Plan = {
  ...plan,
  tasks: plan.tasks.map((t) => (t.deadline ? { ...t, deadline: '2027-12-30', due: '2027-12-30', deadlines: [{ date: '2027-12-30', source: 'Annex B' }], deadlineMissed: false, late: false } : t)),
  keyDate: { ...plan.keyDate!, deadline: '2027-12-30', late: false },
  contractFinish: '2027-12-30',
  counts: { ...plan.counts, late: plan.counts.late - 1, datesMissed: 0, datesExpectedMissed: 0, noDatePassed: true },
};

/** The same project with its building run in sprints, on the dates that work has in the plan. */
const build = plan.tasks.find((t) => t.name === 'Build and integrate')!;
const sprint = (number: number, startsOn: string, endsOn: string, state: 'closed' | 'active' | 'planned') => ({ id: `sprint-${number}`, number, name: null, startsOn, endsOn, state, phaseId: build.id });
const SPRINTS = [sprint(1, '2027-02-08', '2027-02-18', 'closed'), sprint(2, '2027-02-21', '2027-03-04', 'closed'), sprint(3, '2027-03-07', '2027-03-18', 'active'), sprint(4, '2027-03-21', '2027-04-01', 'planned'), sprint(5, '2027-04-04', '2027-04-25', 'planned')];
const POINTS: Record<string, readonly [number, points: number]> = { 'Set up development and test environments': [1, 3], 'Build secure messaging': [2, 5], 'Build appointment booking': [3, 8], 'Build test results and prescription renewals': [4, 5] };
const inSprints: Plan = {
  ...plan,
  tasks: plan.tasks.map((t) => {
    if (t.id === build.id) return { ...t, inSprints: true, plannedSprints: SPRINTS.length };
    const [number, points] = POINTS[t.name] ?? [];
    const own = SPRINTS.find((x) => x.number === number);
    return own ? { ...t, kind: 'story' as const, sprintId: own.id, estimate: points!, sprintDated: true, start: own.startsOn, finish: own.endsOn } : t;
  }),
  agile: { approach: 'hybrid', cadence: 'sprints', sprintWeeks: 2, estimates: 'points', runsSprints: true, sprints: SPRINTS, notInSprint: 9, releases: [] },
};

/** A row of each kind that today asks something of, beside late work, work that waits, what is done and the phases. */
const on = plan.today;
const free = { waiting: false, waitingOn: [], late: false, canStartOn: null, predecessors: '' };
const missed = { ...free, late: true, deadlineMissed: true, status: 'not_started' as const, progress: 'late' as const, percentComplete: 0, expected: plan.today, left: { start: plan.today, finish: plan.today } };
const finished = { ...free, status: 'done' as const, progress: 'done' as const, percentComplete: 100, expected: null, left: null };
const KINDS: Record<string, Partial<Plan['tasks'][number]>> = {
  'Write the solution design document': { ...finished, actualFinishOn: '2027-02-14', doneOn: '2027-02-14' },
  'Client review of the design': { ...finished, actualFinishOn: '2027-02-28', doneOn: '2027-02-28' },
  'Solution design accepted': { ...free, start: on, finish: on, due: on, deadline: on, deadlines: [{ date: on, source: 'Annex B, M2' }], deadlineMissed: false, expected: on, left: { start: on, finish: on }, progress: 'not_started' },
  'Set up development and test environments': { ...free, start: '2027-03-01', finish: '2027-03-21', due: '2027-03-21', expected: '2027-03-21', left: { start: on, finish: '2027-03-21' }, status: 'in_progress', progress: 'on_track', percentComplete: 60, actualStartOn: '2027-03-01' },
  'Build appointment booking': { ...free, progress: 'behind', ready: true, expected: '2027-04-20', left: { start: on, finish: '2027-04-20' } },
  'Build test results and prescription renewals': { ...free, start: on, finish: '2027-04-20', due: '2027-04-20', expected: '2027-04-20', left: { start: on, finish: '2027-04-20' }, progress: 'not_started', ready: true },
  'Build secure messaging': { ...free, status: 'in_progress', progress: 'behind', behind: true, percentComplete: 20, expected: '2027-04-01', left: { start: on, finish: '2027-04-01' }, actualStartOn: '2027-02-24' },
};
const kinds: Plan = {
  ...plan,
  // What nothing holds any more keeps its days by a rule of its own, so that it stays where it is when another is moved.
  tasks: plan.tasks.map((t) => {
    const own = KINDS[t.name];
    return own ? { ...t, constraint: { type: 'SNET', date: own.start ?? t.start }, ...own } : t;
  }),
  links: plan.links.filter((x) => !KINDS[plan.tasks.find((t) => t.id === x.successorId)!.name]),
  counts: { ...plan.counts, late: 1, behind: 1, done: 6, datesMissed: 0 },
};

/** A contract's milestone that was missed on the project's first day, with its others still to come. */
const FIRST = '2026-12-14';
const missedFirst: Plan = {
  ...plan,
  projectStart: FIRST,
  tasks: plan.tasks
    .filter((t) => t.milestone && t.deadline)
    .map((t, i) => ({ ...t, parentId: null, level: 1, row: i + 1, wbs: String(i + 1), waiting: false, waitingOn: [], predecessors: '', ...(i ? null : { ...missed, start: FIRST, finish: FIRST, due: FIRST, deadline: FIRST, deadlines: [{ date: FIRST, source: 'Annex B, M1' }] }) })),
  links: [],
  criticalPath: [],
};

/** A plan that takes what is added to it, where it is asked for, until a name is refused. */
type Added = { name: string; afterTaskId?: string | null; milestone?: boolean; start?: string };
const adding = (from: Plan): Answers => {
  let now = from;
  const some = plan.tasks.find((t) => !t.summary && !t.milestone)!;
  return {
    'plan.get': () => now,
    'plan.addTask': ({ name, afterTaskId, milestone = false, start = now.projectStart }: Added) => {
      if (name === REFUSED) return new Refused('INTERNAL_SERVER_ERROR');
      const at = now.tasks.findIndex((t) => t.id === afterTaskId);
      const { level, parentId } = now.tasks[at] ?? { level: 1, parentId: null };
      let next = at < 0 ? now.tasks.length : at + 1;
      while (at >= 0 && next < now.tasks.length && now.tasks[next]!.level > level) next += 1;
      const id = `added-${now.tasks.length}`;
      const one = { ...some, ...free, id, name, level, parentId, milestone, duration: milestone ? 0 : 1, start, finish: start, due: start, expected: start, assignees: [], status: 'not_started' as const, progress: 'not_started' as const, percentComplete: 0, commentCount: 0, baseline: null, variance: null, version: 1 };
      now = { ...now, tasks: [...now.tasks.slice(0, next), one, ...now.tasks.slice(next)].map((t, i) => ({ ...t, row: i + 1 })), counts: { ...now.counts, tasks: now.counts.tasks + 1 } };
      return { id, version: 1, removedLinks: 0 };
    },
    // Read again with the plan, before the change is told.
    'briefs.list': [],
    'commitments.list': (task as unknown as Answers)['commitments.list'],
    'commitments.drafts': [],
    'plans.list': new Refused('FORBIDDEN', 403),
    'drafting.state': new Refused('FORBIDDEN', 403),
  };
};
/** The one name that the server says no to. */
const REFUSED = 'Refused';

const stories: Stories = {
  missedFirst: page({ over: { 'plan.get': missedFirst } }),
  adding: page({ over: adding(plan) }),
  addingFirst: page({ over: adding(empty) }),
  naming: page({ over: adding(plan), press: [ADD] }),
  namingTable: page({ over: adding(plan), press: [...TABLE, ADD] }),
  namingFirst: page({ over: adding(empty), press: [ADD] }),
  namingMilestone: page({ over: adding(plan), press: [MORE, its((w) => w.addMilestone)] }),
  kinds: page({ over: { 'plan.get': kinds } }),
  kindsToday: page({ over: { 'plan.get': kinds }, press: looked(FROM_TODAY) }),
  kindsTable: page({ over: { 'plan.get': kinds }, press: TABLE }),
  kindsPhase: page({ over: { 'plan.get': kinds }, press: looked(...PHASE) }),
  kindsChosen: page({ over: { 'plan.get': kinds }, press: CHOSEN }),
  sprints: page({ over: { 'plan.get': inSprints } }),
  sprintsTable: page({ over: { 'plan.get': inSprints }, press: TABLE }),
  sprintsPhase: page({ over: { 'plan.get': inSprints }, press: looked(...PHASE) }),
  plan: page(),
  delivered: page({ over: { 'plan.get': given } }),
  deliveredToday: page({ over: { 'plan.get': given }, press: looked(FROM_TODAY) }),
  deliveredTable: page({ over: { 'plan.get': given }, press: TABLE }),
  deliveredPhase: page({ over: { 'plan.get': given }, press: looked(...PHASE) }),
  missedToo: page({ over: { 'plan.get': missedToo } }),
  inTime: page({ over: { 'plan.get': inTime } }),
  today: page({ press: looked(FROM_TODAY) }),
  moves: page({ press: [...looked(FROM_TODAY), its((w) => w.foot.see)] }),
  table: page({ press: TABLE }),
  tableToday: page({ press: [...TABLE, ...(TABLE.length ? [FROM_TODAY] : [])] }),
  phase: page({ press: looked(...PHASE) }),
  phaseToday: page({ press: looked(...PHASE, FROM_TODAY) }),
  path: page({ press: laid(its((w) => w.layers.path)) }),
  chosen: page({ press: CHOSEN }),
  late: page({ params: { filter: 'late' } }),
  empty: page({ over: { 'plan.get': empty } }),
  emptyOffer: page({ over: { 'plan.get': empty, 'newProject.contractMilestones': contracted } }),
  emptyOffered: page({ over: { 'plan.get': empty, 'newProject.contractMilestones': contracted }, press: [its((w) => w.count(w.offer.go, 5))] }),
  emptyReader: page({ over: { 'plan.get': { ...empty, canEdit: false, myRole: 'team' } } }),
  more: page({ press: [MORE] }),
  // A phone draws no weeks, and has no keys.
  weeks: page({ press: form === 'phone' ? [] : [its((w) => `${w.zoomSaid}: ${w.zoom.fit}`), its((w) => w.zoom.weeks)] }),
  baseline: page({ press: laid(its((w) => w.layers.baseline)) }),
  links: page({ press: laid(its((w) => w.layers.links)) }),
  assign: page({ press: [...CHOSEN, its((w) => w.bulk.assign)] }),
  shift: page({ press: [...CHOSEN, its((w) => w.bulk.shift)] }),
  remove: page({ press: [...CHOSEN, its((w) => w.bulk.delete)] }),
  keys: page({ press: KEYS }),
  keysQuiet: page({ over: { 'me.get': { ...me, user: { ...me.user, oneKeyShortcuts: false } } }, press: KEYS }),
  days: page({ press: [MORE, its((w) => w.workingDays)] }),
  // A working day fewer, with what it moves, before it is made.
  daysMoved: page({ over: { 'whatIf.get': settings.qamar['whatIf.get'] }, press: [MORE, its((w) => w.workingDays), /(Thursday|الخميس)$/] }),
  export: page({ press: [MORE, its((w) => w.export)] }),
  import: page({ press: [MORE, its((w) => w.import)] }),
  loading: page({ over: { 'plan.get': undefined } }),
  failed: page({ over: { 'plan.get': new Refused('INTERNAL_SERVER_ERROR') } }),
  reader: page({ over: { 'plan.get': { ...plan, canEdit: false, myRole: 'team' }, 'projects.list': [{ ...said['projects.list'][0]!, myRole: 'team' }] } }),
};

export default stories;
