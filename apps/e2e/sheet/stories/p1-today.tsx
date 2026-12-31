import type { Matter, MatterTask } from '@almodeer/domain';
import type { AppRouterOutputs } from '@almodeer/server/router';
import Today from '../../../app/app/(app)/today/index';
import captured from '../answers/p1-today.json';
import { Refused, served, type Answers } from '../served';
import { sprintDays, sprintsNear } from '../answers/sprintDays';
import { toCheck } from '../answers/toCheck';
import { afterAsking } from './p1Asks';

type Matters = AppRouterOutputs['matters']['list'];
type Status = NonNullable<AppRouterOutputs['status']['read']>;
type Commitments = AppRouterOutputs['commitments']['list'];
type Commitment = Commitments['commitments'][number];

/** What the demo project's server said to its manager on 10 March 2027. */
const said = captured as unknown as Answers & { 'matters.list': Matters; 'commitments.list': Commitments; 'projects.get': object; 'status.read': Status };
const BUDGET = { money: { currency: 'SAR', digits: 2 }, forecast: { case: 'forecast', plannedMinor: 360_000_000n, spentMinor: 40_650_000n, atRateMinor: 390_865_385n } };
const matters = said['matters.list'];
const work = said['commitments.list'];
const page = (over: Answers = {}) => served({ at: '/today', answers: { ...said, 'budget.forecast': BUDGET, 'ask.offered': { offered: true }, ...over } }, Today);
/** When the project lands, as it was known on that day. */
const landing = (today: string, over: Partial<NonNullable<Status['forecast']>>): Status => ({ ...said['status.read'], forecast: { ...said['status.read'].forecast!, today, ...over } });

/** The day as it goes: what is asked, answered or put off leaves the list the next time it is read. */
function living(start: Matters): Answers {
  let open = start.matters;
  let asked: readonly string[] = [];
  const settle = (gone: (m: Matter) => boolean) => {
    open = open.filter((m) => !gone(m));
  };
  return {
    'matters.list': () => ({ ...start, matters: open }),
    'notHeard.askForDate': ({ taskIds }: { taskIds: string[] }) => {
      asked = [...asked, ...taskIds];
      open = afterAsking(open, asked, start.today);
      return { asked: taskIds, answerIds: taskIds, notReached: [], yours: [] };
    },
    'notHeard.takeBack': ({ answerIds }: { answerIds: string[] }) => {
      asked = asked.filter((id) => !answerIds.includes(id));
      open = afterAsking(start.matters, asked, start.today);
      return { takenBack: answerIds };
    },
    'matters.putOff': ({ parts, until }: { parts: string[]; until: string | null }) => {
      open = until ? open.filter((m) => !m.parts.every((p) => parts.includes(p))) : start.matters.filter((m) => open.includes(m) || m.parts.some((p) => parts.includes(p)));
      return { ok: true };
    },
    'matters.answer': ({ key }: { key: string }) => {
      open = open.flatMap((m): Matter[] => (m.kind !== 'questions' ? [m] : m.questions.length > 1 ? [{ ...m, questions: m.questions.filter((q) => q.key !== key) }] : []));
      return { sourceId: 's', documentId: 'd', findingsSettled: 1, dependenciesMet: 0, dated: null };
    },
    'tasks.updateProgress': ({ status, version }: { status: string; version: number }) => {
      if (status === 'done') settle((m) => m.kind === 'accepted');
      else open = start.matters.filter((m) => open.includes(m) || m.kind === 'accepted').map((m) => (m.kind === 'accepted' ? { ...m, milestone: { ...m.milestone, version: version + 1 } } : m));
      return { version: version + 1 };
    },
    'decisions.recordOutcome': () => {
      settle((m) => m.kind === 'look_back');
      return { ok: true };
    },
  };
}

const only = (...kinds: Matter['kind'][]) => matters.matters.filter((m) => kinds.includes(m.kind));
const named = (name: string) => work.commitments.find((c) => c.name === name)!;

/** The same project on another day: what is done by then, and how far the rest is. */
function on(today: string, { matters: open = [], coming = [], later = [], done = {}, part = {} }: { matters?: Matter[]; coming?: Matters['comingUp']; later?: Matters['later']; done?: Record<string, string>; part?: Record<string, number> }): Answers {
  const commitments = work.commitments.map((c): Commitment => {
    const doneOn = c.doneOn ?? done[c.name] ?? null;
    if (doneOn) return { ...c, kept: true, doneOn, percentComplete: 100, overdue: false, heldUp: false, waitsToStart: false };
    return { ...c, overdue: false, heldUp: false, percentComplete: part[c.name] ?? 0, waitsToStart: c.waitsOn.some((id) => !work.commitments.some((o) => o.taskId === id && (o.kept || o.name in done))) };
  });
  return { 'matters.list': { ...matters, today, matters: open, comingUp: coming, later } satisfies Matters, 'commitments.list': { ...work, today, commitments } satisfies Commitments, 'status.read': landing(today, { earliest: '2027-08-22', likely: '2027-08-25' }) };
}

const DESIGNED = { 'UX design and clickable prototype': '2027-02-10', 'Write the solution design document': '2027-02-14', 'Client review of the design': '2027-02-28', 'Solution design accepted': '2027-02-28' };
const BUILT = { ...DESIGNED, 'Set up development and test environments': '2027-02-21', 'Build secure messaging': '2027-03-18', 'Build appointment booking': '2027-04-11' };

const coming = (name: string, when: string, or: string | null = null): Matters['comingUp'][number] => {
  const c = named(name);
  const people = new Map(work.people.map((p) => [p.id, p.name]));
  return { kind: 'commitment', on: when, other: or, taskId: c.taskId, name, milestone: c.milestone, confidence: null, waits: false, owners: c.owners.map((o) => ({ name: people.get(o.personId) ?? '', side: 'internal' as const })) };
};

const good = on('2027-02-28', {
  matters: only('look_back'),
  coming: [{ kind: 'entry', on: '2027-03-15', entryId: 'd1', entryKind: 'dependency', title: 'Written approval of the hosting company' }, coming('Integration complete', '2027-04-30')] as Matters['comingUp'],
  done: DESIGNED,
});

const quiet = {
  coming: [coming('Production environment ready', '2027-05-13'), coming('Anonymised test data from the client', '2027-05-23'), coming('Release for user acceptance testing', '2027-06-15', '2027-06-22')],
  done: BUILT,
  part: { 'Integrate with the hospital information system': 70, 'Build test results and prescription renewals': 60, 'Production environment ready': 40 },
};

const SPARE: Matters['later'] = [{ key: 'approach', kind: 'approach', count: 1 }, { key: 'second-charter', kind: 'secondOpinion', count: 3, plan: 'charter' }, { key: 'lessons', kind: 'lessons', count: 5 }];

/** Accepted milestones whose payment request waits for the project manager: they choose the sum, or something is missing in the contract. */
const toAskFor = (kind: 'sum' | 'payment', name: string): Matters['later'][number] => ({ key: `payment-${named(name).taskId}`, kind, count: 1, milestone: { taskId: named(name).taskId, name } });

type Released = AppRouterOutputs['acceptance']['forProject'];
/** The deliveries the client accepted, each with the payment request that it released, and those that still need one begun. */
const released = (requests: readonly (readonly [name: string, id: string, status: string])[], toPrepare: Released['toPrepare'] = []): Released => ({
  today: '2027-02-28',
  deliveries: requests.map(([name, id, status], i) => ({
    id: `delivery-${i}`,
    task: { id: named(name).taskId, name, done: true },
    partyName: 'Qamar Health Group',
    round: 1,
    status: 'accepted' as const,
    deliveredOn: '2027-02-14',
    reviewDue: '2027-02-28',
    reviewState: 'answered' as const,
    shared: false,
    acceptedOn: '2027-02-28',
    deemedOn: null,
    request: { id, sequence: i + 1, status },
  })),
  unansweredInTime: 0,
  acceptedStillOpen: [],
  toPrepare: [...toPrepare],
});

const KINDS = { scope: 4, deliverable: 5, acceptance_criterion: 2, milestone: 7, payment_term: 6, penalty: 1, obligation: 8 };
/** Before any work: a budget and a contract date, and no forecast of either. */
const UNBEGUN: Answers = { 'status.read': landing('2027-01-11', { case: 'too_early', earliest: null, likely: null }), 'budget.forecast': { ...BUDGET, forecast: { ...BUDGET.forecast, case: 'no_costs', spentMinor: 0n, atRateMinor: null } } };

const fresh: Answers = {
  ...on('2027-01-11', {
    matters: [{ kind: 'facts', key: 'facts', state: 'open', on: null, parts: ['facts:1'], count: 33 }],
    coming: [coming('Project kick-off', '2027-01-17'), coming('Solution design accepted', '2027-03-07'), coming('Integration complete', '2027-04-30')],
    later: [{ key: 'issues', kind: 'issues', count: 4 }, { key: 'questions', kind: 'questions', count: 3 }, { key: 'drafts', kind: 'drafts', count: 7 }] as Matters['later'],
  }),
  ...UNBEGUN,
  'reading.items': Object.entries(KINDS).flatMap(([kind, n]) => Array.from({ length: n }, (_, i) => ({ id: `${kind}${i}`, kind, reviewStatus: 'proposed' }))),
};

const LONG = 'Integrate the appointment, prescription and test-result services with the hospital information system of every one of the seven branches and their laboratories';
const one = <K extends Matter['kind']>(kind: K, key: string, state: Matter['state'], when: string | null, rest: Omit<Extract<Matter, { kind: K }>, 'kind' | 'key' | 'state' | 'on' | 'parts'>) => ({ kind, key, state, on: when, parts: [key], ...rest }) as unknown as Matter;
/** Every matter with no drawing of its own, with nothing late that holds work up. */
const asides: Matter[] = [
  one('delivery', 'delivery:1', 'late', '2027-03-08', { delivery: { id: '1', taskId: named('Client review of the design').taskId, taskName: 'Solution design document', round: 2, deliveredOn: '2027-02-22', reviewDue: '2027-03-08' } }),
  one('will_miss', 'will_miss:1', 'open', '2027-03-21', { tasks: [{ taskId: named('Build secure messaging').taskId, name: LONG, milestone: false, due: '2027-03-21', otherDue: null, daysLate: 0, percent: 20, owners: [{ name: 'Sami Odeh', side: 'internal' }], reached: [], askedOn: null, expectedOn: '2027-03-29', needsDay: false }], decisionId: null }),
  one('sponsor', 'sponsor:1', 'late', '2027-03-09', { decision: { decisionId: '1', question: 'Add a second developer to the integration for eight weeks.', decideBy: '2027-03-09' } }),
  one('request', 'request:1', 'open', '2027-03-20', { request: { changeId: '1', title: 'Add family accounts to the portal', assessBy: '2027-03-20' } }),
  one('decision', 'decision:1', 'open', '2027-03-15', { decision: { decisionId: '2', question: 'Which hosting company runs the production environment?', decideBy: '2027-03-15' } }),
  one('entry', 'entry:1', 'late', '2027-03-04', { entry: { entryId: '1', kind: 'risk', label: 'R4', title: 'The client’s identity service may not be ready for the first release', dueOn: '2027-03-04' } }),
  ...only('look_back'),
];

/** The client accepted it, or it counts as accepted under the contract, and nobody has marked it met in the Schedule. */
const accepted = (name: string, acceptedOn: string, deemed = false) => one('accepted', 'accepted:1', 'open', null, { milestone: { taskId: named(name).taskId, name, acceptedOn, deemed, version: 4, recorded: { status: 'not_started', percent: 0 } } });

/** The design was delivered today, three days after its date, and the client hasn't accepted it yet; the next date of the contract came in early and waits too. */
const handedIn = (name: string, delivered: NonNullable<Commitment['delivered']>) => (c: Commitment): Commitment => (c.name === name ? { ...c, delivered, overdue: false, heldUp: false, waitsToStart: false, lateBy: 0 } : c);
const delivered = page({
  ...living({ ...matters, comingUp: [coming('Integration complete', '2027-03-18'), ...matters.comingUp] }),
  'commitments.list': { ...work, commitments: work.commitments.map(handedIn('Solution design accepted', { on: '2027-03-10', daysAfter: 3, to: 'client' })).map(handedIn('Integration complete', { on: '2027-03-09', daysAfter: 0, to: 'client' })) },
});

/** More of everything than the demo has: five late pieces, long names, and eight days ahead. */
const many = (() => {
  const chain = matters.matters.find((m) => m.kind === 'chain')!;
  const [first] = chain.tasks;
  const names = ['Anonymised test data from the client', 'Build test results and prescription renewals', 'Prepare the training materials'];
  const tasks = [...chain.tasks, ...names.map((name, i) => ({ ...first!, taskId: named(name).taskId, name: i === 1 ? LONG : name, daysLate: 3 + i * 4, percent: i * 10, due: `2027-03-0${7 - i * 2}` }))];
  const rows = matters.comingUp;
  return page({
    'matters.list': { ...matters, matters: [{ ...chain, tasks, holds: 41 }, ...matters.matters.filter((m) => m.kind !== 'chain')], comingUp: [...rows, ...rows.map((r) => ({ ...r, on: '2027-03-28', ...('taskId' in r ? { taskId: 'x', name: LONG } : { decisionId: `${r.on}x` }) }))] as Matters['comingUp'] },
  });
})();

/** A project's first days, where a rehearsal is offered: put away it is offered no more, until that is undone. */
function offering(others: Matters['later']): Answers {
  const day = { ...on('2027-01-11', { later: [...others!, { key: 'rehearse', kind: 'rehearse', count: 1 }] }), ...UNBEGUN };
  const list = day['matters.list'] as Matters;
  let offered = true;
  const set = (to: boolean) => () => {
    offered = to;
    return { ok: true };
  };
  return { ...day, 'matters.list': () => ({ ...list, later: list.later!.filter((row) => offered || row.kind !== 'rehearse') }), 'rehearsal.dismissOffer': set(false), 'rehearsal.offerAgain': set(true) };
}

/** Work that runs with no sprints, four weeks after the last time the team looked back on it. */
const flowing: Answers = {
  'projects.get': { ...said['projects.get'], approachChoice: { choice: 'flow', chosen: true }, agile: { phaseInSprints: false, teamLead: true, productOwner: false, sharedWithParty: false } },
  'flow.retrospectives': { today: '2027-03-10', retrospectives: [{ id: 'r1', number: 1, heldOn: '2027-02-10' }], due: true, since: '2027-02-10', canStart: true },
  'flow.startRetrospective': { number: 2 },
};

/** The contract's date for go-live, and where the pace lands it ten weeks from today. */
const overdue = (date: string): Status => landing('2027-03-10', { contract: { ...said['status.read'].forecast!.contract!, date }, earliest: '2027-05-06', likely: '2027-05-20', latest: '2027-05-20' });

/** The two late tasks, with what is known of the first of them. */
const first = (known: Partial<MatterTask>): Matters => ({ ...matters, matters: matters.matters.map((m) => (m.kind === 'chain' ? { ...m, tasks: m.tasks.map((t, i) => (i ? t : { ...t, ...known })) } : m)) });

/** Both of them can be asked in the app, with one press. */
const reachable: Matters = { ...matters, matters: matters.matters.map((m) => (m.kind === 'chain' ? { ...m, tasks: m.tasks.map((t) => ({ ...t, reached: t.owners.map(({ name }) => name) })) } : m)) };

export default {
  trouble: page(living(matters)),
  ask: page(living(reachable)),
  /** Yousef gave a day two days ago, or was asked for one and hasn't answered: it stands beside his name, and Dana is left, whom the app can't ask. */
  given: page(living(first({ expectedOn: '2027-03-24', needsDay: false }))),
  waiting: page(living(first({ askedOn: '2027-03-08', needsDay: false }))),
  good: page(good),
  /** Go-live's date in the contract is over, last week and today: the word for today stands clear of the late days it is among. */
  past: page({ ...living(matters), 'status.read': overdue('2027-03-04') }),
  dueToday: page({ ...living(matters), 'status.read': overdue('2027-03-10') }),
  clear: page(on('2027-04-18', quiet)),
  /** A quiet day has the time for what has no date: after what is under way, or alone where nothing is. */
  spare: page(on('2027-04-18', { ...quiet, later: SPARE })),
  sums: page(on('2027-04-18', { ...quiet, later: [toAskFor('payment', 'Integration complete'), toAskFor('sum', 'Solution design accepted'), ...SPARE] })),
  /** The milestone that was just met has two sums in its clause, and the dark tile says so itself; another one's request stands in the list. */
  metSum: page({
    ...good,
    'matters.list': { ...(good['matters.list'] as Matters), later: [toAskFor('sum', 'Solution design accepted'), toAskFor('payment', 'Project kick-off'), ...SPARE] },
    'acceptance.forProject': released([], [{ taskId: named('Solution design accepted').taskId, name: 'Solution design accepted', sum: true }]),
  }),
  /** Its own request is a draft, and so is another milestone's: the dark tile leads to its own. */
  metDraft: page({ ...good, 'acceptance.forProject': released([['Project kick-off', 'request-kickoff', 'draft'], ['Solution design accepted', 'request-design', 'draft']]) }),
  /** Its own request went out, and only another milestone's is a draft: nothing is left to prepare for it. */
  metSent: page({ ...good, 'acceptance.forProject': released([['Project kick-off', 'request-kickoff', 'draft'], ['Solution design accepted', 'request-design', 'sent']]) }),
  idle: page({ ...on('2027-01-11', { later: SPARE.slice(0, 1) }), ...UNBEGUN, 'commitments.list': { ...work, commitments: [] } }),
  /** Nothing of Starting up is missing, so the project manager can start Planning. */
  stage: page(offering([{ key: 'stage', kind: 'stage', count: 1, stage: 'planning' }, ...SPARE.slice(1, 2)])),
  /** The rehearsal that is offered can be put away, in the tile and in the panel of all that can wait. */
  offered: page(offering(SPARE.slice(0, 2))),
  offeredMany: page(offering([...SPARE, { key: 'gaps', kind: 'gaps', count: 2 }, { key: 'drafts', kind: 'drafts', count: 7 }])),
  new: page(fresh),
  /** The contract read while two pieces of work are late: the facts to check stand among the other matters. */
  facts: page({ ...living({ ...matters, matters: [...matters.matters.filter((m) => m.kind !== 'questions'), ...(fresh['matters.list'] as Matters).matters] }), 'reading.items': fresh['reading.items'] }),
  /** What was said in the conversation and isn't recorded is among what can wait. */
  said: page({ ...living(matters), 'conversation.marks': { channelId: 'c', mentions: { count: 1, first: 'm' }, announcements: [], fresh: true, waiting: 2 } }),
  /** So is what a colleague asked them to check in Knowledge. */
  check: page({ ...living(matters), ...toCheck(1) }),
  sprints: page(living({ ...matters, comingUp: [...matters.comingUp.slice(0, 1), ...sprintDays] })),
  /** What is still to do before a sprint begins and ends stands beside its card, whether it leads the page or not. */
  sprintsNear: page(living({ ...matters, matters: [...only('chain'), ...sprintsNear], comingUp: sprintDays.slice(2) })),
  sprintsLead: page(living({ ...matters, matters: sprintsNear, comingUp: sprintDays.slice(2) })),
  due: page({ 'matters.list': { ...matters, matters: only('questions', 'look_back') } }),
  /** An answer that the server refuses. */
  refused: page({ 'matters.list': { ...matters, matters: only('questions', 'look_back') }, 'matters.answer': new Refused('INTERNAL_SERVER_ERROR') }),
  asides: page(living({ ...matters, matters: asides })),
  /** A matter that has a row to itself: how a decision turned out, the late dates to move, one with its record alone, and several in one tile. */
  alone: page(living({ ...matters, matters: only('chain', 'replan', 'look_back') })),
  aloneMoves: page(living({ ...matters, matters: only('chain', 'questions', 'replan') })),
  aloneAside: page(living({ ...matters, matters: [...only('chain', 'questions'), asides[1]!] })),
  aloneOthers: page({ ...living(matters), ...flowing, 'matters.list': { ...matters, matters: [...only('chain', 'questions'), ...asides] } }),
  contract: page({ ...on('2027-01-11', {}), 'projects.documents': [], 'commitments.list': { ...work, commitments: [] }, 'status.read': landing('2027-01-11', { case: 'no_schedule', key: null, contract: null, earliest: null, likely: null }), 'budget.forecast': { ...BUDGET, forecast: { ...BUDGET.forecast, case: 'no_lines' } } }),
  /** An accepted milestone is marked met where it stands: in a tile of its own, and in front of the others in one tile. */
  accepted: page({ ...good, ...living({ ...(good['matters.list'] as Matters), matters: [accepted('Solution design accepted', '2027-02-28'), ...only('look_back')] }) }),
  acceptedOthers: page(living({ ...matters, matters: [...only('chain', 'questions'), accepted('Project kick-off', '2027-03-01', true), ...asides.slice(1, 4)] })),
  delivered,
  many,
  retrospective: page({ ...living(matters), ...flowing }),
  loading: page({ 'matters.list': undefined }),
  failed: page({ 'matters.list': new Refused('INTERNAL_SERVER_ERROR') }),
  /** The page is there, and the plan behind its drawings isn't. */
  half: page({ 'commitments.list': new Refused('INTERNAL_SERVER_ERROR'), 'plan.moveUnfinishedPreview': new Refused('INTERNAL_SERVER_ERROR'), 'briefs.forCall': undefined, 'budget.forecast': undefined }),
};
