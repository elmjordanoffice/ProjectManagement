import type { Matter } from '@almodeer/domain';
import type { AppRouterOutputs } from '@almodeer/server/router';
import Today from '../../../app/app/(app)/today/index';
import captured from '../answers/p1-today.json';
import { Refused, served, type Answers } from '../served';
import { living } from './p1Living';

type Matters = AppRouterOutputs['matters']['list'];
type Commitments = AppRouterOutputs['commitments']['list'];

/** What the demo project's server said to its manager on 10 March 2027, and a morning's work with it: what is answered leaves the page. */
const said = captured as unknown as Answers & { 'matters.list': Matters; 'commitments.list': Commitments; 'status.read': NonNullable<AppRouterOutputs['status']['read']> };
const BUDGET = { money: { currency: 'SAR', digits: 2 }, forecast: { case: 'forecast', plannedMinor: 360_000_000n, spentMinor: 40_650_000n, atRateMinor: 390_865_385n } };
/** Whom a report can be sent to: one client. */
const OFFER = { parties: [{ id: 'qamar', name: 'Qamar Health Cluster' }] };
/** Readings of the frame that have nothing to say: one left without an answer holds what waits for the whole plan to be read again. */
const EMPTY: Answers = { 'kickoff.state': null, 'commitments.drafts': [], 'drafting.state': null, 'registerPages.reach': null, 'reports.reach': null, 'budget.forecast': BUDGET, 'ask.offered': { offered: true }, 'reports.offer': OFFER };
/** Both late tasks can be asked about in the app, with one press. */
const list: Matters = { ...said['matters.list'], matters: said['matters.list'].matters.map((m) => (m.kind === 'chain' ? { ...m, tasks: m.tasks.map((t) => ({ ...t, reached: t.owners.map(({ name }) => name) })) } : m)) };
const morning = (matters: Matter[], over: Answers = {}) => served({ at: '/today', answers: { ...said, ...EMPTY, ...living({ ...list, matters }), ...over } }, Today);

type Answer = (input: never) => unknown;
/** Comes only once the page is pressed somewhere, so that how it is before that can be looked at for as long as it takes. */
const slowly = (answer: Answer) => async (input: never) => (await new Promise((go) => addEventListener('pointerdown', go, { once: true })), answer(input));

const only = (...kinds: Matter['kind'][]) => list.matters.filter((m) => kinds.includes(m.kind));
const named = (name: string) => said['commitments.list'].commitments.find((c) => c.name === name)!;

type Of<K extends Matter['kind']> = Extract<Matter, { kind: K }>;
const one = <K extends Matter['kind']>(kind: K, key: string, on: string, rest: Omit<Of<K>, 'kind' | 'key' | 'state' | 'on' | 'parts'>) => ({ kind, key: `${kind}:${key}`, parts: [`${kind}:${key}`], state: on < list.today ? 'late' : 'open', on, ...rest }) as unknown as Matter;
const decision = (key: string, question: string, on: string) => one('decision', key, on, { decision: { decisionId: key, question, decideBy: on } } as never);
const entry = (key: string, kind: 'risk' | 'issue' | 'dependency', label: string, title: string, on: string) => one('entry', key, on, { entry: { entryId: key, kind, label, title, dueOn: on } } as never);
const request = (key: string, title: string, on: string) => one('request', key, on, { request: { changeId: key, title, assessBy: on } } as never);
const wont = (name: string, on: string) => one('will_miss', name, on, { decisionId: null, by: 'Sami Odeh', holds: 0, tasks: [{ taskId: named(name).taskId, name, milestone: false, due: on, otherDue: null, daysLate: 0, percent: 40, owners: [{ name: 'Sami Odeh', side: 'internal' }], reached: ['Sami Odeh'], askedOn: null, expectedOn: null, needsDay: false }] } as never);

const HOST = decision('host', 'Which hosting company runs the production environment?', '2027-03-15');
/** The sponsor was asked, and the day they were asked for has passed. */
const ASKED = one('sponsor', 'second', '2027-03-09', { decision: { decisionId: 'second', question: 'Add a second developer to the integration for eight weeks.', decideBy: '2027-03-09' } } as never);

const RISK = entry('r4', 'risk', 'R4', 'The client’s identity service may not be ready for the first release', '2027-03-04');
const ISSUE = entry('i2', 'issue', 'I2', 'The test server restarts by itself at night', '2027-03-06');
const NEEDED = entry('d3', 'dependency', 'D3', 'The hospital’s test accounts for the integration', '2027-03-08');
const CHANGE = request('family', 'Add family accounts to the portal', '2027-03-09');
/** The client had the design for its fourteen days, and didn't answer. */
const design = named('Solution design accepted');
const SILENT = one('delivery', 'design', '2027-03-08', { delivery: { id: 'delivery', taskId: design.taskId, taskName: design.name, round: 1, deliveredOn: '2027-02-22', reviewDue: '2027-03-08' } } as never);

/** A project manager who was away for two weeks: twenty things. */
const TWENTY: Matter[] = [
  ...only('chain', 'questions'),
  HOST,
  wont('Build secure messaging', '2027-03-21'),
  RISK,
  request('family', 'Add family accounts to the portal', '2027-03-20'),
  ISSUE,
  decision('train', 'Do we train the clinic staff on site or online?', '2027-03-18'),
  ...only('replan'),
  NEEDED,
  request('dark', 'Show the portal in the hospital’s own colours', '2027-03-22'),
  decision('sla', 'Who answers the patients’ calls in the first month?', '2027-03-24'),
  wont('Build appointment booking', '2027-04-11'),
  entry('r7', 'risk', 'R7', 'Two of the seven branches have no wireless network', '2027-03-09'),
  request('fhir', 'Send the prescriptions to the central pharmacy', '2027-03-25'),
  decision('pen', 'Which company tests the portal’s security?', '2027-03-28'),
  entry('i5', 'issue', 'I5', 'The clinic’s printers can’t print the new labels', '2027-03-09'),
  request('pdf', 'Let patients download a year of results', '2027-03-29'),
  ...only('look_back'),
  decision('name', 'What is the portal called in Arabic?', '2027-03-31'),
];

export default {
  /** A whole morning, each thing dealt with where it stands: late work, a decision, the client's questions, the dates to move, and how a decision turned out. */
  whole: morning([...only('chain'), HOST, ...only('questions', 'replan', 'look_back')]),
  /** The server doesn't answer: the thing stays in hand and says so. */
  fails: morning([...only('chain'), ...only('questions')], { 'notHeard.askForDate': new Refused('INTERNAL_SERVER_ERROR') }),
  /** Yousef has said meanwhile, so what he was asked for can't be taken back, and the line says why. */
  answered: morning(only('chain', 'questions'), { 'notHeard.askedForDate': () => [{ taskId: named('UX design and clickable prototype').taskId, askedOn: list.today, answerId: 'a' }] }),
  one: morning(only('chain')),
  two: morning(only('chain', 'questions')),
  /** The decision in hand, and its panel: what each option leads to, why, and who can read it. */
  decision: morning([HOST, ...only('questions', 'replan')]),
  undecided: morning([HOST], { 'decisions.decide': new Refused('INTERNAL_SERVER_ERROR') }),
  /** Reminded, the sponsor's question lets the others go before it. */
  sponsor: morning([ASKED, ...only('questions', 'look_back')]),
  /** What the registers hold past its day: over, or looked at again on another day. */
  risk: morning([RISK, ...only('questions', 'look_back')]),
  issue: morning([ISSUE, NEEDED, RISK, CHANGE]),
  dependency: morning([NEEDED, ISSUE]),
  /** A change somebody asked for, whose day can be moved here, and one whose day a clause sets. */
  request: morning([CHANGE, ...only('questions')]),
  /** A delivery that wasn't answered: what they said, or that silence counts, is written down over the page. */
  silent: morning([SILENT, ...only('questions')]),
  /** The same, before the server has said what can be done with it. */
  slow: morning([SILENT, ...only('questions')], { 'acceptance.forTask': slowly(living({ ...list, matters: [SILENT] })['acceptance.forTask'] as Answer) }),
  /** The project's client is known a moment after the rest. */
  client: morning(only('chain', 'questions', 'look_back'), { 'reports.offer': slowly(() => OFFER) }),
  /** Three late tasks, of which the tile shows two: the list has each with what can be asked about it. */
  three: morning(only('chain').map((m) => (m.kind === 'chain' ? { ...m, tasks: [...m.tasks, { ...m.tasks[0]!, taskId: named('Set up development and test environments').taskId, name: 'Set up development and test environments', daysLate: 6, owners: [{ name: 'Tariq Habib', side: 'internal' }], reached: [], expectedOn: null }] } : m) as Matter)),
  twenty: morning(TWENTY),
  /** Nothing needs the manager, while go-live lands after its day. */
  behind: morning([]),
};
