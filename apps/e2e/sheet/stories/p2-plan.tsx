import { changeDates, workOutScenario, type FinishForecast, type WhatIfChange, type WhatIfPlan } from '@almodeer/domain';
import { planHomeWords, type PlanHomeWords } from '@almodeer/i18n';
import type { AppRouterOutputs } from '@almodeer/server/router';
import { PlanHome } from '@/planHome/PlanHome';
import { whatIfScenarios, type WhatIfKey } from '../../fixtures/what-if';
import { view } from '../answers/contract';
import { portal } from '../answers/documents';
import captured from '../answers/p2-plan.json';
import project from '../answers/schedule.json';
import weeks from '../answers/tasks.json';
import scenarios from '../answers/whatif.json';
import { bare, form, Pressed, type Name } from '../pressed';
import { onceAsked, Refused, served, type Answers } from '../served';
import type { Stories, Story } from '../story';

type Out = AppRouterOutputs;
type Plan = Out['plan']['get'];
type Kept = Out['whatIf']['dates']['kept'][number];

/** What the demo project's server said on 10 March 2027: to its manager once the contract and the registers were confirmed, before any of that, and to the others who open Plan. */
const said = project as unknown as { 'me.get': Out['me']['get']; 'projects.list': Out['projects']['list']; 'plan.get': Plan; 'status.read': Out['status']['read'] } & Answers;
const those = captured as unknown as Record<'manager' | 'first' | 'drafts' | 'team' | 'sponsor' | 'observer' | 'client' | 'vendor', Answers>;
const plan = said['plan.get'];
const change = scenarios as unknown as WhatIfPlan;
const { today } = plan;

const taskOf = (name: string) => change.schedule.tasks.find((t) => t.name === name)!.id;
const linkOf = (from: string, to: string) => change.schedule.links.find((l) => l.predecessorId === taskOf(from) && l.successorId === taskOf(to))!.id;
const four = whatIfScenarios({ task: taskOf, link: linkOf, dependency: (words: string) => change.dependencies.find((d) => d.title.includes(words))!.id }) as Record<WhatIfKey, { name: string; changes: WhatIfChange[] }>;
/** Too early to measure a pace: What if… works out the plan alone. */
const slow: WhatIfPlan = { ...change, pace: null };
const datesOf = (changes: WhatIfChange[], of = change) => changeDates(of, changes, workOutScenario(of, changes, 'plan', undefined, { chances: false }));
const keptOf = (key: WhatIfKey, over: Partial<Kept> = {}): Kept => ({
  id: key,
  ...four[key],
  base: 'plan',
  workedOutOn: today,
  state: 'draft',
  applied: null,
  undone: null,
  version: 1,
  stale: false,
  applies: key !== 'messaging',
  dates: datesOf(four[key].changes),
  ...over,
});
const FOUR = (['overlap', 'holidays', 'hosting', 'messaging'] as const).map((key) => keptOf(key));

const whatIf = (kept: Kept[], over: Answers = {}): Answers => ({
  'whatIf.dates': { today, paced: true, planAsIs: datesOf([]), kept, applied: [], limit: 10, finished: false, ...over } satisfies Out['whatIf']['dates'],
  'whatIf.get': { plan: change, scenario: null, result: workOutScenario(change, [], 'plan'), kept: kept.length, limit: 10, applied: null } satisfies Out['whatIf']['get'],
});

/** The money comes with its sums as whole numbers of the smallest coin. */
const budget = those.manager['budget.forecast'] as { money: unknown; forecast: Record<string, unknown> };
const exact = { ...budget, forecast: Object.fromEntries(Object.entries(budget.forecast).map(([key, of]) => [key, /Minor$/.test(key) && of !== null ? BigInt(of as string) : of])) };

const manager: Answers = { ...said, ...those.manager, 'budget.forecast': exact, 'contractPage.view': view, 'tasks.workload': weeks['tasks.workload'], ...whatIf(FOUR) };
/** The files somebody who doesn't keep the documents is shown there. */
const files: Answers = { 'archive.items': portal['archive.items'] };
const at = (answers: Answers, press?: readonly Name[], params?: Record<string, string>): Story =>
  served({ at: '/plan', params, answers }, () =>
    press ? (
      <Pressed each={press}>
        <PlanHome />
      </Pressed>
    ) : (
      <PlanHome />
    ),
  );
const page = (over: Answers = {}, press?: readonly Name[], params?: Record<string, string>) => at({ ...manager, ...over }, press, params);

/* ---- other days of the project ---- */

const forecast = said['status.read'].forecast!;
const status = (over: Partial<FinishForecast>): Answers => ({ 'status.read': { ...said['status.read'], forecast: { ...forecast, ...over } } });
const tasks = (map: (task: Plan['tasks'][number]) => Plan['tasks'][number] | null, over: Partial<Plan> = {}): Answers => ({ 'plan.get': { ...plan, tasks: plan.tasks.flatMap((task) => map(task) ?? []), ...over } });
const goLive = plan.keyDate!.taskId;
/** The contract is read and nothing of it is confirmed: its dates stand there, and no work leads to them yet. */
const dated = (task: Plan['tasks'][number]) => (task.deadlines.length || task.id === goLive ? { ...task, parentId: null, status: 'not_started' as const, doneOn: null, expected: null, atPace: null, late: false } : null);
const NO_TASKS: Plan['counts'] = { tasks: 0, done: 0, late: 0, behind: 0, critical: 0, datesMissed: 0, datesExpectedMissed: 0, datesUnlinked: 0, datesMetLate: 0, noDatePassed: false };
const none = { earliest: null, likely: null, pace: null, chances: null };
const early: Answers = {
  ...tasks((task) => (task.contractDate && task.status !== 'done' && task.deadlines[0] ? { ...task, expected: task.deadlines[0].date > '2027-03-20' ? task.deadlines[0].date : '2027-03-20', atPace: null } : task)),
  ...status({ earliest: '2027-08-20', likely: '2027-08-26' }),
};
const [asPlanned, SOON] = [datesOf([]), '2027-03-20'];
/** Everything on its contract date, and go-live a little before it. */
const inTime: Out['whatIf']['dates']['planAsIs'] = {
  ...asPlanned,
  key: { ...asPlanned.key, dates: { earliest: '2027-08-20', likely: '2027-08-26' } },
  milestones: asPlanned.milestones.map((m) => (m.taskId === asPlanned.key.taskId ? { ...m, dates: { earliest: '2027-08-20', likely: '2027-08-26' } } : { ...m, dates: { earliest: m.deadline > SOON ? m.deadline : SOON, likely: m.deadline > SOON ? m.deadline : SOON } })),
};
const others = plan.tasks.filter((task) => !task.milestone && !task.deadlines.length && task.status !== 'done').slice(-5);
const manyOf = [
  { name: 'Training rooms ready', due: '2027-04-10', plan: '2027-05-03', pace: '2027-05-23' },
  { name: 'Patient records moved', due: '2027-05-11', plan: '2027-06-04', pace: '2027-07-13' },
  { name: 'Security test passed', due: '2027-06-08', plan: '2027-07-05', pace: '2027-08-16' },
  { name: 'Help desk trained', due: '2027-07-13', plan: '2027-08-06', pace: '2027-10-04' },
  { name: 'Staff accounts made', due: '2027-08-12', plan: '2027-09-07', pace: '2027-11-15' },
].map((one, i) => ({ ...one, id: others[i]!.id }));
const many: Answers = {
  ...tasks((task) => {
    const one = manyOf.find(({ id }) => id === task.id);
    return one ? { ...task, name: one.name, parentId: null, contractDate: true, deadlines: [{ date: one.due, source: 'Annex B, 7' }], expected: one.plan } : task;
  }),
  ...whatIf(FOUR, { planAsIs: { ...asPlanned, milestones: [...asPlanned.milestones, ...manyOf.map(({ id, name, due, plan: earliest, pace: likely }) => ({ ...asPlanned.milestones[0]!, taskId: id, name, deadline: due, other: null, dates: { earliest, likely } }))] } }),
};
/** What the project's own calendar holds of the contract's dates. */
const calendar = those.manager['dates.view'] as Out['dates']['view'];
const calendarOf = (groups: Partial<typeof calendar.groups>): Answers => ({ 'dates.view': { ...calendar, toSet: groups.needs_a_date?.length ?? calendar.toSet, groups: { ...calendar.groups, passed: [], ...groups } } });
const LIVE = '2027-09-28';
const live: Answers = { ...tasks((task) => ({ ...task, status: 'done', doneOn: task.doneOn ?? (task.id === goLive ? LIVE : (task.deadlines[0]?.date ?? '2027-08-01')) }), { today: '2027-10-04', counts: { ...plan.counts, done: 28, late: 0, behind: 0, critical: 0, datesMissed: 0, datesExpectedMissed: 0 } }), ...status({ case: 'finished', done: { on: LIVE, days: 28 }, today: '2027-10-04' } as Partial<FinishForecast>), ...whatIf([], { finished: true }), ...calendarOf({ coming_up: [] }) };
const archived: Answers = { 'projects.list': said['projects.list'].map((one) => ({ ...one, archivedOn: '2027-11-30' })), 'plan.get': { ...plan, canEdit: false } };
const first = { ...those.first, ...whatIf([]) };
const day1: Answers = {
  ...first,
  ...tasks(dated, { counts: NO_TASKS, today: '2027-01-12', links: [] }),
  ...status({ case: 'too_early', ...none, today: '2027-01-12' } as Partial<FinishForecast>),
  ...calendarOf({ coming_up: (['passed', 'coming_up'] as const).flatMap((group) => calendar.groups[group]) }),
  'budget.forecast': null,
  'decisions.list': { ...(those.manager['decisions.list'] as object), decisions: [] },
};
const refused = new Refused('INTERNAL_SERVER_ERROR');
const proposal = (over: object) => ({ id: 'p1', subjectTable: 'register_entry', subjectId: 'e1', action: 'update', origin: 'deputy', subject: '', ofReader: false, reason: null, now: null, changes: null, refs: [], outOfDate: false, ...over });
const entry = (those.manager['registers.entries'] as Out['registers']['entries']).entries.find((e) => e.kind === 'risk')!;
const proposals = {
  'registers.proposals': {
    proposals: [
      proposal({ subjectId: entry.id, subject: entry.title, reason: 'Two check-ins in a row say that the approval is still with the hospital.', changes: { likelihood: 'high', reviewOn: '2027-03-17' } }),
      proposal({ id: 'p2', subjectId: 'e2', origin: 'code', action: 'set_aside', subject: 'The hospital’s test system is ready on time.', reason: 'Its work is done.' }),
      proposal({ id: 'p3', subjectTable: 'raci_assignment', subjectId: 'e3', origin: 'plan', action: 'change', subject: 'Solution design · Yousef Karim', now: { letter: 'C' }, changes: { letter: 'R' } }),
    ],
  },
  'registers.entry': { entry, links: [], history: [], comments: [] },
};
/** A change to the reader's own line among the stakeholders, whose name is written in another way than on their account. */
const ofReader = {
  'registers.proposals': {
    proposals: [proposal({ id: 'p4', subjectTable: 'stakeholder', subjectId: 's1', action: 'change', subject: 'Layla M. Haddad', ofReader: true, now: { role: 'Project manager', relationship_owner_id: null }, changes: { role: 'Project manager, until the warranty ends' } })],
  },
};
const lines = [
  { id: 'l1', kind: 'task_done', subject: 'Write the solution design document', at: '2027-03-09T08:00:00.000Z', day: '2027-03-09', by: 'Lina Barakat', detail: null, opens: { kind: 'task', id: goLive } },
];

const [en, ar] = [planHomeWords('en', today), planHomeWords('ar', today)];
const its = (of: (w: PlanHomeWords) => string): Name => [bare(of(en)), bare(of(ar))];
/** A change is chosen by its name, and what it gives is heard after it. */
const pick = (key: WhatIfKey): Name => new RegExp(`^${four[key].name}`);

const stories: Stories = {
  worked: page(),
  hosting: page({}, [pick('hosting')]),
  overlap: page({}, [pick('overlap')]),
  stale: page(whatIf([keptOf('overlap', { stale: true, workedOutOn: '2027-03-02' }), keptOf('holidays')]), [pick('overlap')]),
  list: page({}, [its((w) => w.asList)]),
  sums: page({}, [its((w) => w.sums)]),
  gaps: page({}, [its((w) => w.gaps((those.manager['gaps.list'] as Out['gaps']['list']).open.length, form === 'phone'))]),
  ideas: page(whatIf([])),
  bare: page(first),
  drafts: page({ ...those.drafts, ...proposals }, undefined, { focus: 'drafts-to-confirm' }),
  proposed: page({ ...those.drafts, ...proposals }, [/^Solution design · Yousef Karim/], { focus: 'drafts-to-confirm' }),
  proposedOfReader: page({ ...those.drafts, ...ofReader }, [/^Layla M\. Haddad/], { focus: 'drafts-to-confirm' }),
  drafting: page({ 'drafting.state': { ...(those.drafts['drafting.state'] as object), deputy: { available: true, running: true, failed: false, handWritten: false } } }, undefined, { focus: 'drafts-to-confirm' }),
  day1: page(day1),
  /** The day it was started: its contract is here, and nothing of it is confirmed. */
  written: page({ ...day1, ...calendarOf({ coming_up: [], needs_a_date: [] }), ...tasks(() => null, { counts: NO_TASKS, keyDate: null, links: [] }), ...status({ case: 'no_schedule', ...none, key: null, contract: null } as Partial<FinishForecast>), 'contractPage.missing': [], 'reading.state': { ...(those.first['reading.state'] as object), counts: { ...(those.first['reading.state'] as { counts: object }).counts, proposed: 6 }, stands: false } }),
  noContract: page({ ...day1, ...calendarOf({ coming_up: [], needs_a_date: [] }), ...tasks(() => null, { counts: NO_TASKS, keyDate: null, links: [] }), ...status({ case: 'no_schedule', ...none, key: null, contract: null } as Partial<FinishForecast>), 'projects.documents': [], 'contractPage.missing': [], 'reading.state': { ...(those.first['reading.state'] as object), counts: null, stands: false } }),
  noPace: page({ ...status({ case: 'too_early', likely: null, pace: null } as Partial<FinishForecast>), ...tasks((task) => ({ ...task, atPace: null })), ...whatIf([], { paced: false, planAsIs: datesOf([], slow) }), 'whatIf.get': { plan: slow, scenario: null, result: workOutScenario(slow, [], 'plan'), kept: 0, limit: 10, applied: null } }),
  noGoLive: page({ ...tasks((task) => ({ ...task, deadlines: task.id === goLive ? [] : task.deadlines }), { keyDate: null }), ...status({ key: null, contract: null }) }),
  early: page({ ...early, ...whatIf([], { planAsIs: inTime }) }),
  many: page(many),
  live: page(live),
  archived: page({ ...archived, ...whatIf(FOUR) }),
  moved: page({ 'since.list': { ...(those.manager['since.list'] as object), lines, newest: lines[0]!.at } }),
  team: at({ ...said, ...files, ...those.team, 'projects.people': those.manager['projects.people'], 'since.list': those.manager['since.list'], 'plan.get': { ...plan, ...(those.team['plan.get'] as object) } }),
  sponsor: at({ ...said, ...files, ...those.sponsor, 'projects.people': those.manager['projects.people'], 'since.list': those.manager['since.list'], 'plan.get': { ...plan, ...(those.sponsor['plan.get'] as object) } }),
  observer: at({ ...files, ...those.observer, 'projects.people': those.manager['projects.people'], 'ask.offered': said['ask.offered'] }),
  client: at({ ...files, ...those.client, 'ask.offered': said['ask.offered'] }),
  vendor: at({ ...files, ...those.vendor, 'ask.offered': said['ask.offered'] }),
  loading: at({ 'me.get': said['me.get'], 'projects.list': said['projects.list'] }),
  coming: page({ 'whatIf.dates': onceAsked(() => manager['whatIf.dates']) }),
  failed: page({ 'plan.get': refused }),
  noChanges: page({ 'whatIf.dates': refused, 'dates.view': refused }),
  noWaits: page({ 'gaps.list': refused, 'registers.proposals': refused }),
  /** What one of its pages says of itself never comes. */
  slow: page({ 'contractPage.view': undefined }),
  clientSlow: at({ ...files, ...those.client, 'ask.offered': said['ask.offered'], 'plans.list': undefined }),
};
export default stories;
