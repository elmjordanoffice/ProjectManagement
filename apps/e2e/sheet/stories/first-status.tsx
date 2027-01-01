/**
 * A project before it has had a status, while something builds up against it, and the contract's milestones that no work leads to
 * (docs/reports-and-sponsor.md sections 6.3 and 9.3), on the project's Today, the sponsor's page, the portfolio and the Schedule; and Report's page where the status last changed two weeks ago (section 9.5).
 */
import { milestoneDates, type Matter } from '@almodeer/domain';
import { partsWords } from '@almodeer/i18n';
import type { AppRouterOutputs } from '@almodeer/server/router';
import ContractPage from '@/contract/ContractPage';
import { seenOf } from '@/health/test/portal';
import { withDates } from '@/lib/instant/kinds/taskDates';
import { calendarOf, fromToday } from '@/plan/engine';
import { ReportHome } from '@/reportHome/ReportHome';
import { ScheduleScreen } from '@/schedule/ScheduleScreen';
import { checksOf } from '@/stages/test/portal';
import Portfolio from '../../../app/app/(app)/organisation/projects';
import Sponsor from '../../../app/app/(app)/sponsor';
import Today from '../../../app/app/(app)/today/index';
import { said as contracted } from '../answers/contract';
import captured from '../answers/p1-sponsor.json';
import manager from '../answers/p1-today.json';
import others from '../answers/p2-plan.json';
import portfolio from '../answers/p5-portfolio.json';
import { listed, lists, project as reported, rules } from '../answers/reports';
import project from '../answers/schedule.json';
import { bare, Pressed, type Name } from '../pressed';
import { served, type Answers } from '../served';
import type { Stories } from '../story';

type Out = AppRouterOutputs;
type Home = Out['sponsor']['home'];
type Plan = Out['plan']['get'];

const PAST = 'Solution design accepted';
const APART = ['Integration complete', 'Release for user acceptance testing', 'User acceptance testing complete'];

/* ---- the sponsor's page ---- */

const said = captured as unknown as Answers & { 'sponsor.home': Home; 'matters.list': object };
const home = said['sponsor.home'];
/** Sums travel as whole numbers of the currency's smallest part, which a file of answers can only hold as text. */
const whole = <T extends object>(of: T): T => Object.fromEntries(Object.entries(of).map(([k, v]) => [k, k.endsWith('Minor') && typeof v === 'string' ? BigInt(v) : v])) as T;
const { contract: asked, likely } = home.status.forecast!;
const TODAY = home.today;

/** Go-live lands after its contract date since today: ten working days on, that counts. */
const status: Home['status'] = {
  ...home.status,
  status: 'on_track',
  shown: null,
  noStatus: 'building',
  since: TODAY,
  reasons: [],
  first: [{ on: '2027-03-24', status: 'off_track', reasons: [{ key: 'likely_after_contract', since: TODAY, counting: false, countsFrom: '2027-03-24', held: null, count: 1, firstOn: TODAY, likely, contract: asked!.date, back: null }] }],
};
/** The design is on time, so that what keeps the status back is go-live alone. */
const milestones = (apart: readonly string[]): Home['milestones'] =>
  home.milestones.map((m) => ({
    ...m,
    ...(m.name === 'Solution design accepted' ? { due: '2027-04-18', late: false, after: false } : {}),
    ...(apart.includes(m.name) ? milestoneDates({ done: false, doneOn: null, deliveredOn: null, deliveredTo: null, due: m.due, source: m.source, other: m.other, moved: m.due!, unlinked: true, release: null, finish: null }, TODAY) : {}),
  }));
const sponsor = (apart: readonly string[], of: Partial<Home> = {}) =>
  served({ at: '/sponsor', params: { project: home.status.projectId }, answers: { ...said, 'matters.list': { ...said['matters.list'], matters: [] }, 'sponsor.home': { ...home, budget: { ...home.budget!, forecast: whole(home.budget!.forecast) }, status, milestones: milestones(apart), ...of } satisfies Home } }, Sponsor);

/* ---- the Schedule ---- */

/** What the server says of the same plan where nothing leads to these milestones: the days are the engine's own. */
function apart(plan: Plan, names: readonly string[]): Plan {
  const ids = new Set(plan.tasks.filter(({ name }) => names.includes(name)).map(({ id }) => id));
  const bare: Plan = {
    ...plan,
    links: plan.links.filter(({ successorId }) => !ids.has(successorId)),
    tasks: plan.tasks.map((task) => (ids.has(task.id) ? { ...task, predecessors: '', waiting: false, waitingOn: [] } : task)),
  };
  const planned = new Map(withDates(bare, { taskId: '' }).tasks.map((task) => [task.id, task]));
  const next = new Map(fromToday(bare, calendarOf(bare), null).tasks.map((task) => [task.id, task.finish]));
  const tasks = bare.tasks.map((task) => ({
    ...task,
    start: planned.get(task.id)!.start,
    finish: planned.get(task.id)!.finish,
    ...(ids.has(task.id) ? { unlinked: true, expected: null, atPace: null } : { unlinked: false, expected: task.status === 'done' ? null : next.get(task.id)! }),
  }));
  const goLive = tasks.find(({ id }) => id === plan.keyDate!.taskId)!;
  return {
    ...bare,
    tasks,
    keyDate: { ...plan.keyDate!, planned: goLive.finish, expected: goLive.expected },
    counts: { ...plan.counts, datesUnlinked: ids.size, datesExpectedMissed: tasks.filter((task) => task.expected && task.contractDate && task.expected > task.deadlines[0]!.date).length },
  };
}
const answers = { ...(others as unknown as { manager: Answers }).manager, ...(project as unknown as Answers & { 'plan.get': Plan }) };
const schedule = (names: readonly string[]) => served({ at: '/plan/schedule', answers: { ...answers, 'plan.get': apart(answers['plan.get'], names) } }, ScheduleScreen);

/* ---- the contract ---- */

const contract = (press: readonly Name[] = []) =>
  served({ at: '/plan/contract', answers: { ...contracted, 'plan.get': apart(answers['plan.get'], APART) } }, () => (
    <Pressed each={press}>
      <ContractPage />
    </Pressed>
  ));
const AS_LIST = [bare(partsWords('en').asList), bare(partsWords('ar').asList)] as const;

/* ---- Report ---- */

const day = manager as unknown as Answers & { 'status.read': NonNullable<Out['status']['read']>; 'plan.get': Plan; 'matters.list': Out['matters']['list'] };
/** The status last changed two weeks ago, and what the sponsor was asked was due two days ago: the page counts both from today. */
const report = served(
  {
    at: '/report',
    answers: {
      ...day,
      ...reported,
      'status.read': { ...day['status.read'], updated: { on: '2027-02-24', at: '2027-02-24T06:00:00.000Z' } } satisfies Out['status']['read'],
      'status.warning': null,
      'status.health': seenOf(),
      'sponsor.home': { ...home, preview: true, asks: home.asks.slice(0, 1).map((ask) => ({ ...ask, decideBy: '2027-03-08', late: true })) } satisfies Home,
      'readiness.get': { ...checksOf(), visible: true },
      'reports.rules': rules,
      ...listed(lists.scheduled, { waiting: [] }),
    },
  },
  ReportHome,
);

/* ---- Today ---- */

/** What waits for the manager of a new project: the milestones that no work leads to, before what the day already had of these kinds. */
function today(names: readonly string[], kinds: readonly Matter['kind'][] = []) {
  const plan = apart(day['plan.get'], names);
  const milestones = plan.tasks.filter((task) => task.unlinked).map(({ id, name, deadlines: [due, other] }) => ({ taskId: id, name, due: due!.date, otherDue: other?.date ?? null, source: due!.source, goLive: id === plan.keyDate!.taskId }));
  const [late] = milestones.map(({ due }) => due).filter((due) => due < TODAY);
  const unlinked: Matter = { kind: 'unlinked', key: 'unlinked', state: late ? 'late' : 'open', on: late ?? null, parts: milestones.map(({ taskId, due }) => `unlinked:${taskId}${due < TODAY ? ':late' : ''}`), milestones };
  const { matters } = day['matters.list'];
  return served(
    {
      at: '/today',
      answers: {
        ...day,
        'plan.get': plan,
        'matters.list': { ...day['matters.list'], matters: [...matters.filter(({ kind }) => kind === 'questions' && kinds.includes(kind)), unlinked, ...matters.filter(({ kind }) => kind !== 'questions' && kinds.includes(kind))] },
        'status.read': { ...day['status.read'], status: 'on_track', shown: null, noStatus: 'building', since: TODAY, reasons: [], first: status.first },
        'ask.offered': { offered: false },
        'budget.forecast': { money: { currency: 'SAR', digits: 2 }, forecast: { case: 'no_lines' } },
      },
    },
    Today,
  );
}

/* ---- the portfolio ---- */

const { faris } = portfolio as unknown as { faris: Answers & { 'portfolio.list': Out['portfolio']['list'] } };
const [risk, ...rows] = faris['portfolio.list'].rows;
/** Beside two that have a status: a project begun last week, whose go-live lands 61 days after its contract date. */
const card = served({ at: '/organisation/projects', answers: { ...faris, 'portfolio.list': { ...faris['portfolio.list'], rows: [{ ...risk!, status: null, since: null, startsOn: '2027-03-01', contract: '2027-09-30', likely: '2027-11-30' }, ...rows] } } }, Portfolio);

const stories: Stories = {
  today: today(APART, ['replan']),
  /** One that a task fits by its name. */
  'today-one': today([APART[1]!]),
  /** Past its date with nobody on it: alone, and before others that are still to come. */
  'today-late': today([PAST]),
  'today-late-first': today([PAST, ...APART]),
  'today-late-behind': today([PAST, APART[1]!], ['questions', 'replan']),
  /** Behind what is in hand. */
  'today-behind': today(APART, ['questions', 'replan']),
  portfolio: card,
  sponsor: sponsor([]),
  'sponsor-apart': sponsor(APART),
  schedule: schedule(APART),
  'schedule-one': schedule([APART[0]!]),
  contract: contract(),
  'contract-dates': contract([AS_LIST]),
  report,
};

export default stories;
