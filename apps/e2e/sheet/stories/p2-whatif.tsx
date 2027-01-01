import { APPLIES_TO_SCHEDULE, changeDates, workOutScenario, type WhatIfBase, type WhatIfChange, type WhatIfPlan } from '@almodeer/domain';
import { whatIfPageWords, type WhatIfPageWords } from '@almodeer/i18n';
import type { AppRouterOutputs } from '@almodeer/server/router';
import type { View } from '@/whatIf/useWhatIf';
import WhatIfScreen from '@/whatIf/WhatIfScreen';
import { whatIfScenarios, type WhatIfKey } from '../../fixtures/what-if';
import project from '../answers/schedule.json';
import captured from '../answers/whatif.json';
import { bare, Pressed, type Name } from '../pressed';
import { Refused, served, type Answers } from '../served';
import type { Stories, Story } from '../story';

type Out = AppRouterOutputs;
type Dates = Out['whatIf']['dates'];
type Page = Out['whatIf']['get'];
type Kept = Dates['kept'][number];

/** The demo project's plan as What if… reads it on 10 March 2027, once its contract and its registers are confirmed. */
const plan = captured as unknown as WhatIfPlan;
const { today } = plan;
const base = project as unknown as { 'me.get': NonNullable<Out['me']['get']>; 'projects.list': Out['projects']['list'] } & Answers;
const taskOf = (name: string) => plan.schedule.tasks.find((t) => t.name === name)!.id;
const linkOf = (from: string, to: string) => plan.schedule.links.find((l) => l.predecessorId === taskOf(from) && l.successorId === taskOf(to))!.id;
const records = { task: taskOf, link: linkOf, dependency: (words: string) => plan.dependencies.find((d) => d.title.includes(words))!.id };
const four = whatIfScenarios(records) as Record<WhatIfKey, { name: string; changes: WhatIfChange[] }>;

/* ---- what the server answers, worked out as it does ---- */

const view = (of: WhatIfPlan, id: string, name: string, changes: WhatIfChange[], over: Partial<Kept> = {}): Kept => ({
  id,
  name,
  changes,
  base: 'plan',
  workedOutOn: today,
  state: 'draft',
  applied: null,
  undone: null,
  version: 1,
  stale: false,
  applies: changes.some((c) => APPLIES_TO_SCHEDULE.has(c.kind)),
  dates: changeDates(of, changes, workOutScenario(of, changes, 'plan', undefined, { chances: false })),
  ...over,
});
const keptOf = (of: WhatIfPlan = plan): Kept[] => (['overlap', 'holidays', 'messaging', 'hosting'] as const).map((key) => view(of, key, four[key].name, four[key].changes));
interface With {
  of?: WhatIfPlan;
  kept?: Kept[];
  applied?: Dates['applied'];
  finished?: boolean;
  record?: Page['applied'];
}
const answers = ({ of = plan, kept = keptOf(of), applied = [], finished = false, record = null }: With = {}): Answers => ({
  ...base,
  'whatIf.dates': { today, paced: of.pace !== null, planAsIs: changeDates(of, [], workOutScenario(of, [], 'plan')), kept, applied, limit: 10, finished } satisfies Dates,
  'whatIf.get': ({ id }: { id: string | null }) => ({ plan: of, scenario: null, result: workOutScenario(of, [], 'plan'), kept: kept.length, limit: 10, applied: id ? record : null }) satisfies Page,
  'whatIf.workOut': ({ changes, base: at }: { changes: WhatIfChange[]; base: WhatIfBase }) => workOutScenario(of, changes, at),
});

/** The same server when it takes its time to keep a change, so that something can be changed meanwhile. */
const slowly = (): Answers => {
  let kept = keptOf();
  return {
    'whatIf.dates': () => ({ ...(answers()['whatIf.dates'] as Dates), kept }),
    'whatIf.save': async ({ id, name, version, changes }: { id: string; name: string; version: number; changes: WhatIfChange[] }) => {
      await new Promise((done) => setTimeout(done, 1500));
      kept = kept.map((k) => (k.id === id ? view(plan, id, name, changes, { version: version + 1 }) : k));
      return { id, version: version + 1 };
    },
  };
};

const page = (scenario: string | undefined, { shown = 'one', press, params, over = {}, ...given }: With & { shown?: View; press?: readonly Name[]; params?: Record<string, string>; over?: Answers } = {}): Story =>
  served({ at: `/plan/what-if${scenario ? `/${scenario}` : ''}`, params: { ...(scenario ? { scenario } : {}), ...params }, answers: { ...answers(given), ...over } }, () =>
    press ? (
      <Pressed each={press}>
        <WhatIfScreen view={shown} />
      </Pressed>
    ) : (
      <WhatIfScreen view={shown} />
    ),
  );
/** One change of its own, kept under a name. */
const alone = (name: string, changes: WhatIfChange[], more: With & { press?: readonly Name[]; over?: Answers } = {}, state: Partial<Kept> = {}): Story => page('one', { ...more, kept: [view(more.of ?? plan, 'one', name, changes, state), ...keptOf(more.of).slice(1)] });

/* ---- other changes, and other days of the project ---- */

const [overlap] = four.overlap.changes;
const REVIEW = taskOf('Client review of the design');
const later: WhatIfChange[] = [{ ...(overlap as Extract<WhatIfChange, { kind: 'overlap' }>), percent: 90 }];
const both: WhatIfChange[] = [overlap!, { kind: 'duration', taskId: REVIEW, days: 15 }];
const counted: WhatIfPlan = { ...plan, penalties: plan.penalties.map((p) => ({ ...p, anchorTaskId: taskOf('Go-live') })) };
const unpaid: WhatIfPlan = { ...plan, penalties: [], payments: [], unread: { payments: 'fee', instalments: [], penalties: 'fee' } };
const slow: WhatIfPlan = { ...plan, pace: null };
const LONG = 'Prepare, translate and have signed the data processing agreement for every clinic that joins after the first release';
const long: WhatIfPlan = { ...plan, schedule: { ...plan.schedule, tasks: plan.schedule.tasks.map((t) => (t.name === 'Build appointment booking' ? { ...t, name: LONG } : t)) } };
const applied = { by: 'Layla Haddad', on: today };
const moved: Dates['applied'] = [{ ...view(plan, 'done', four.overlap.name, four.overlap.changes), state: 'applied', applied }];
const record: Page['applied'] = { names: plan, money: plan.money, payPeriod: plan.payPeriod, result: workOutScenario(plan, four.overlap.changes, 'plan') } as unknown as Page['applied'];
const refused = new Refused('INTERNAL_SERVER_ERROR');

const [en, ar] = [whatIfPageWords('en', today), whatIfPageWords('ar', today)];
const its = (of: (w: WhatIfPageWords) => string): Name => [bare(of(en)), bare(of(ar))];
const TRY = its((w) => w.try);
const MONEY = its((w) => w.money.title);
/** The contract's dates, which unfold in the list of what the change does. */
const missed = (n: number): Name => new RegExp(`^(${[en, ar].map((w) => bare(w.count(w.answer.missed, n))).join('|')})`);
const part = (of: (w: WhatIfPageWords) => string, name: string | ((w: WhatIfPageWords) => string)) => its((w) => `${of(w)}: ${typeof name === 'string' ? name : name(w)}`);

const stories: Stories = {
  overlap: page('overlap'),
  later: alone(four.overlap.name, later),
  pace: page('overlap', { press: [its((w) => w.answer.pace)] }),
  holidays: page('holidays'),
  dates: page('overlap', { press: [missed(3)] }),
  holidaysDates: page('holidays', { press: [missed(6)] }),
  after: page('messaging'),
  hosting: page('hosting'),
  longest: alone('Start the training of the reception teams while the materials are being written', [{ kind: 'start', taskId: taskOf('Prepare the training materials'), on: '2027-05-02' }]),
  duration: alone('A longer review', [{ kind: 'duration', taskId: REVIEW, days: 15 }]),
  start: alone('Start in April', [{ kind: 'start', taskId: taskOf('Build appointment booking'), on: '2027-04-18' }]),
  assumption: alone('The hospital’s test system is late', [{ kind: 'assumption', entryId: plan.assumptions[1]!.id, days: 10 }]),
  duty: alone('Test data on 1 July', [{ kind: 'duty', itemId: plan.clientDuties[2]!.id, taskId: taskOf('User acceptance testing'), on: '2027-07-01' }]),
  week: alone('Six days a week', [{ kind: 'weekdays', workingWeekdays: [0, 1, 2, 3, 4, 6] }]),
  cost: alone('Another reviewer', [{ kind: 'cost', lineId: plan.lines[0]!.id, amountMinor: '4000000' }]),
  two: alone('Early build, longer review', both),
  gone: alone('A task that was deleted', [{ kind: 'start', taskId: '00000000-0000-4000-8000-000000000000', on: '2027-04-18' }]),
  long: page('overlap', { of: long }),
  side: page(undefined, { shown: 'side' }),
  sidePace: page(undefined, { shown: 'side', press: [its((w) => w.answer.pace)] }),
  sideMoney: page(undefined, { shown: 'side', of: counted }),
  swap: page(undefined, { shown: 'side', press: [its((w) => w.side.swap)] }),
  try: page('overlap', { press: [TRY] }),
  shares: page('overlap', { press: [part((w) => w.choose.share, (w) => w.percent(50))] }),
  pair: page('overlap', { press: [part((w) => w.choose.task, 'Build appointment booking')] }),
  arrives: page('hosting', { press: [part((w) => w.hold.arrives, (w) => w.long('2027-05-03'))] }),
  misses: page('overlap', { press: [its((w) => w.count(w.answer.late, 21, { all: 24 }))] }),
  tasks: page('overlap', { press: [its((w) => w.count(w.rest.tasks, 14))] }),
  money: page('overlap', { of: counted, press: [MONEY] }),
  penalty: page('overlap', { press: [MONEY] }),
  more: page('overlap', { press: [its((w) => w.more)] }),
  unpaid: page('overlap', { of: unpaid }),
  noPace: page('overlap', { of: slow }),
  fresh: page('new', { params: { change: 'duration', task: REVIEW } }),
  named: page('new', { params: { change: 'assumption', entry: plan.assumptions[0]!.id } }),
  full: page('new', { params: { change: 'duration', task: REVIEW }, kept: Array.from({ length: 10 }, (_, i) => view(plan, `k${i}`, i ? `Holidays, week ${i}` : four.holidays.name, four.holidays.changes)) }),
  stale: alone(four.overlap.name, four.overlap.changes, {}, { stale: true, workedOutOn: '2027-03-02' }),
  undone: alone(four.overlap.name, four.overlap.changes, {}, { state: 'undone', undone: { by: 'Hana Aziz', on: '2027-03-08' } }),
  slowly: page('overlap', { over: slowly() }),
  offline: page('overlap', { over: { 'whatIf.workOut': refused } }),
  moved: page('done', { kept: keptOf().slice(1), applied: moved, record }),
  movedBare: page('done', { kept: keptOf().slice(1), applied: moved }),
  empty: page(undefined, { kept: [] }),
  finished: page(undefined, { kept: [], finished: true }),
  notKept: page('elsewhere'),
  loading: page('overlap', { over: { 'whatIf.dates': undefined } }),
  failed: page('overlap', { over: { 'whatIf.dates': refused } }),
};

export default stories;
