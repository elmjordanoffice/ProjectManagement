/** Go-live while no work leads to it yet, on each page that would give its day (docs/reports-and-sponsor.md section 6.3). */
import { changeDates, workOutScenario, type FinishForecast, type WhatIfPlan } from '@almodeer/domain';
import { scheduleWords } from '@almodeer/i18n';
import type { AppRouterOutputs } from '@almodeer/server/router';
import { PlanHome } from '@/planHome/PlanHome';
import { ScheduleScreen } from '@/schedule/ScheduleScreen';
import WhatIfScreen from '@/whatIf/WhatIfScreen';
import Today from '../../../app/app/(app)/today/index';
import { view } from '../answers/contract';
import captured from '../answers/p1-today.json';
import others from '../answers/p2-plan.json';
import project from '../answers/schedule.json';
import weeks from '../answers/tasks.json';
import scenarios from '../answers/whatif.json';
import { bare, form, Pressed } from '../pressed';
import { served, type Answers } from '../served';
import type { Stories } from '../story';

type Out = AppRouterOutputs;
type Plan = Out['plan']['get'];
type Said = Answers & { 'plan.get': Plan; 'status.read': NonNullable<Out['status']['read']>; 'plan.moveUnfinishedPreview': Out['plan']['moveUnfinishedPreview'] };

/** The day the open work ends, beside the contract's. */
const ENDS = '2027-10-31';
const unlinked = { workEnds: ENDS, work: true } satisfies NonNullable<FinishForecast['unlinked']>;

/** What the server says of the same project where nothing is linked to go-live. */
function apart(said: Said): Answers {
  const plan = said['plan.get'];
  const goLive = plan.keyDate!;
  const { forecast, ...status } = said['status.read'];
  const none = { earliest: null, likely: null, latest: null, pace: null, remaining: null, needed: null, against: null };
  return {
    ...said,
    'plan.get': {
      ...plan,
      tasks: plan.tasks.map((task) => (task.id === goLive.taskId ? { ...task, start: goLive.deadline, finish: goLive.deadline, expected: null, atPace: null, predecessors: '', waiting: false, waitingOn: [] } : task)),
      links: plan.links.filter(({ successorId }) => successorId !== goLive.taskId),
      keyDate: { ...goLive, planned: goLive.deadline, expected: null, unlinked },
    } satisfies Plan,
    'plan.moveUnfinishedPreview': { ...said['plan.moveUnfinishedPreview'], keyDate: null, unlinked: true } satisfies Said['plan.moveUnfinishedPreview'],
    'status.read': { ...status, forecast: { ...forecast!, ...none, case: 'unlinked', unlinked } } as Said['status.read'],
  };
}

/** The same plan with a whole phase linked to go-live, which is no work that leads to it. */
const phased = (of: Plan): Plan => ({ ...of, links: [...of.links, { ...of.links[0]!, id: 'on-a-phase', predecessorId: of.tasks.find(({ summary }) => summary)!.id, successorId: of.keyDate!.taskId }] });

const answers = apart({ ...(others as unknown as { manager: Answers }).manager, ...(project as unknown as Said) });
const budget = { money: { currency: 'SAR', digits: 2 }, forecast: { case: 'forecast', plannedMinor: 360_000_000n, spentMinor: 40_650_000n, atRateMinor: 390_865_385n } };
const today = apart(captured as unknown as Said);
const { matters } = captured['matters.list'];

const whole = scenarios as unknown as WhatIfPlan;
const goLive = whole.schedule.tasks.find(({ name }) => name === 'Go-live')!.id;
const plan: WhatIfPlan = { ...whole, schedule: { ...whole.schedule, links: whole.schedule.links.filter(({ successorId }) => successorId !== goLive) } };
const asIs = workOutScenario(plan, [], 'plan');
const tried: Answers = {
  ...answers,
  'whatIf.dates': { today: plan.today, paced: true, planAsIs: changeDates(plan, [], asIs), kept: [], applied: [], limit: 10, finished: false } satisfies Out['whatIf']['dates'],
  'whatIf.get': { plan, scenario: null, result: asIs, kept: 0, limit: 10, applied: null } satisfies Out['whatIf']['get'],
};

const [en, ar] = [scheduleWords('en', plan.today), scheduleWords('ar', plan.today)];
const FROM_TODAY = [bare(en.reading.today), bare(ar.reading.today)] as const;
/** On a phone the ways to look at the Schedule are in the sheet of its one control. */
const looked = form === 'phone' ? [/^(What is shown|ما يظهر): /, FROM_TODAY, ['Done', 'تم'] as const] : [FROM_TODAY];

const planHome: Answers = { ...tried, 'budget.forecast': budget, 'contractPage.view': view, 'tasks.workload': weeks['tasks.workload'] };

const stories: Stories = {
  plan: served({ at: '/plan', answers: planHome }, PlanHome),
  /** The same, where somebody linked a phase to it, which the Schedule leaves out. */
  'plan-phase': served({ at: '/plan', answers: { ...planHome, 'plan.get': phased(answers['plan.get'] as Plan) } }, PlanHome),
  /** Work fell behind, and moving it says nothing of go-live. */
  today: served({ at: '/today', answers: { ...today, 'matters.list': { ...captured['matters.list'], matters: matters.filter(({ kind }) => kind === 'replan') }, 'budget.forecast': budget, 'ask.offered': { offered: false } } }, Today),
  schedule: served({ at: '/plan/schedule', answers }, () => (
    <Pressed each={looked}>
      <ScheduleScreen />
    </Pressed>
  )),
  whatIf: served({ at: '/plan/what-if', answers: tried }, () => <WhatIfScreen />),
};

export default stories;
