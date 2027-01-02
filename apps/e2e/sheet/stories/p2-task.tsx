import { useEffect, type ReactNode } from 'react';
import { taskPanelWords, type TaskPanelWords } from '@almodeer/i18n';
import type { AppRouterOutputs } from '@almodeer/server/router';
import { useTaskSheet } from '@/plan/TaskSheet';
import { ScheduleScreen } from '@/schedule/ScheduleScreen';
import { lists } from '../answers/plans';
import project from '../answers/schedule.json';
import { people } from '../answers/p3Team';
import captured from '../answers/task.json';
import { bare, called, usePresses } from '../pressed';
import { onceRead, Refused, served, type Answers } from '../served';
import type { Stories, Story } from '../story';

type Out = AppRouterOutputs;
type Commitments = Out['commitments']['list'];
type Activity = Out['tasks']['activity'];
type ForTask = Out['acceptance']['forTask'];
type Delivery = NonNullable<ForTask['delivery']>;

/** What the demo project's server said on 10 March 2027. */
const base = project as unknown as { 'me.get': NonNullable<Out['me']['get']>; 'plan.get': Out['plan']['get']; 'projects.list': Out['projects']['list']; 'projects.get': Out['projects']['get'] } & Answers;
const said = captured as unknown as { 'commitments.list': Commitments; 'plan.busy': Out['plan']['busy']; activity: Record<string, Activity> };
const plan = base['plan.get'];
const TODAY = plan.today;

const idOf = (name: string) => plan.tasks.find((t) => t.name === name)!.id;
const DESIGN = idOf('Write the solution design document');
const PROTOTYPE = idOf('UX design and clickable prototype');
const ACCEPTED = idOf('Solution design accepted');
const INTEGRATE = idOf('Integrate with the hospital information system');
const PHASE = plan.tasks.find((t) => t.name === 'Design')?.id ?? plan.tasks.find((t) => t.summary)!.id;
const DONE = plan.tasks.find((t) => t.status === 'done' && !t.summary)!.id;
const YOUSEF = plan.people.find((p) => p.name === 'Yousef Karim')!;

/* ---- who reads it ---- */

type Commitment = Commitments['commitments'][number];
const commitments = (change?: { id: string; owner?: Partial<Commitment['owners'][number]>; with?: Partial<Commitment> }): Commitments => {
  const list = said['commitments.list'];
  if (!change) return list;
  return {
    ...list,
    commitments: list.commitments.map((c) => (c.taskId !== change.id ? c : { ...c, ...change.with, ...(change.owner ? { ...pick(change.owner), owners: c.owners.map((o) => (o.personId === YOUSEF.id || c.owners.length === 1 ? { ...o, ...change.owner } : o)) } : null) })),
  };
};
const pick = (o: Partial<Commitment['owners'][number]>): Partial<Commitment> => ({ ...(o.confidence !== undefined ? { confidence: o.confidence } : {}), ...(o.expectedOn !== undefined ? { expectedOn: o.expectedOn } : {}) });

const manager: Answers = {
  ...base,
  'commitments.list': commitments(),
  'plan.busy': said['plan.busy'],
  'tasks.activity': (input: { taskId: string }) => said.activity[input.taskId] ?? { items: [], files: [] },
  'notHeard.askedForDate': [],
  'commitments.drafts': [],
};
/** Yousef's own reading of the same project: he keeps no plan, and answers for his work. */
const own: Answers = {
  ...manager,
  'me.get': { ...base['me.get'], user: { ...base['me.get'].user, name: YOUSEF.name, email: 'yousef@sarab.example' } },
  'projects.list': [{ ...base['projects.list'][0]!, myRole: 'team' }],
  'projects.get': { ...base['projects.get'], myRole: 'team', can: { ...base['projects.get'].can, manage: false } },
  'plan.get': { ...plan, canEdit: false, myRole: 'team', myPersonId: YOUSEF.id, workload: 'mine' },
};

/** The sponsor's: he reads, and answers for none of it. */
const reader: Answers = { ...manager, 'plan.get': { ...plan, canEdit: false, myRole: 'sponsor', myPersonId: null }, 'commitments.list': { ...commitments(), canRecordFor: false, myPersonId: null } };

/* ---- what the contract says of its acceptance ---- */

type Quote = ForTask['paymentTerms'][number]['quotes'][number];
const quote = (clauseRef: string, page: number, passageText: string, key: string): Quote => ({ citationId: clauseRef, documentKind: 'contract', heading: null, documentId: 'contract', passageId: clauseRef, documentTitle: 'Patient portal agreement', clauseRef, language: 'en', page, quote: key, start: passageText.indexOf(key), end: passageText.indexOf(key) + key.length, passageText });
const review: ForTask['rules'][number] = {
  id: 'review',
  label: 'Acceptance of a deliverable',
  offset: { n: 10, unit: 'working_days', direction: 'after' },
  onSilence: 'deemed_accepted',
  clause: '7.1',
  quotes: [quote('7.1', 14, 'The Client reviews each deliverable within ten working days of its delivery and accepts it in writing or lists the defects found.', 'within ten working days of its delivery')],
};
const term: ForTask['paymentTerms'][number] = { fact: { id: 'term', label: '20% of the fee' } as ForTask['paymentTerms'][number]['fact'], clause: '8.2', quotes: [quote('8.2', 16, 'The Client pays twenty percent of the fee on acceptance of the solution design.', 'twenty percent of the fee on acceptance of the solution design')], namesAnother: null, releasedWith: null, asked: null };
const owed: ForTask = { today: TODAY, task: { id: ACCEPTED, name: 'Solution design accepted', partyId: 'client', partyName: 'Qamar Health Cluster' }, rules: [review], presetRuleId: 'review', presetPayId: 'term', unconfirmed: [], paymentTerms: [term], delivery: null, isProjectManager: true };
const NONE_YET: Delivery['actions'] = { share: false, record: false, deliverAgain: false, countAsAccepted: false, takeBack: null, remove: false };
const delivery = (over: Partial<Delivery>): ForTask => ({
  ...owed,
  delivery: {
    id: 'delivery',
    version: 1,
    status: 'delivered',
    deliveredOn: TODAY,
    round: 1,
    reviewRuleId: 'review',
    reviewDue: '2027-03-24',
    reviewState: 'running' as Delivery['reviewState'],
    shared: false,
    acceptedOn: null,
    deemedOn: null,
    defectsOn: null,
    defectsNote: null,
    evidence: null,
    evidenceNote: null,
    answeredBy: null,
    silence: { state: 'confirmed', clause: '7.2', quotes: [quote('7.2', 14, 'A deliverable not answered within that time counts as accepted.', 'counts as accepted')] },
    instalment: { state: 'confirmed', fact: { id: 'term', label: '20% of the fee' } },
    request: null,
    actions: { ...NONE_YET, share: true, record: true, remove: true },
    ...over,
  } as Delivery,
});
const unasked = (over: Partial<NonNullable<Delivery['unrequested']>>, isProjectManager = true) => {
  const accepted = delivery({ status: 'accepted', acceptedOn: '2027-03-09', evidence: 'letter', deliveredOn: '2027-03-01', actions: NONE_YET, unrequested: { acceptanceId: 'delivery', cancelled: null, problem: null, choice: null, ...over } });
  return { 'acceptance.forTask': { ...accepted, isProjectManager }, 'payments.fromAcceptance': { ok: true, id: 'request' } };
};
/** With both its tasks done, nothing is left before it. */
const clear = commitments({ id: ACCEPTED, with: { heldUp: false, heldUpBy: [] } });
/** Delivered today, and waiting for the client: its plan and its commitment as the server then gives them (E168). */
const waiting = (on: string, daysAfter: number) => {
  const delivered = { on, daysAfter, to: 'client' } as const;
  return {
    'plan.get': { ...plan, tasks: plan.tasks.map((t) => (t.id === ACCEPTED ? { ...t, delivered, late: false, behind: false, waiting: false, deadlineMissed: false, expected: null, left: null, canStartOn: null } : t)) },
    'commitments.list': commitments({ id: ACCEPTED, with: { heldUp: false, heldUpBy: [], overdue: false, lateBy: 0, expectedOn: null, delivered } }),
  };
};
const given = waiting(TODAY, 3);

/* ---- what was said today ---- */

type Said = Extract<Activity['items'][number], { kind: 'checkin' }>;
const today = (over: Partial<Said>): Said => ({ kind: 'checkin', id: 'today', at: new Date(`${TODAY}T09:00:00Z`), personName: YOUSEF.name, confidence: 'at_risk', percent: null, note: null, noteSource: null, checkedOn: TODAY, recordedOn: null, recordedBy: null, expectedOn: null, on: TODAY, ...over });
const activity = (id: string, item: Said) => (input: { taskId: string }) => (input.taskId === id ? { ...(said.activity[id] ?? { files: [] }), items: [...(said.activity[id]?.items ?? []), item] } : { items: [], files: [] });
/** Whoever is asked for a date has been asked from then on, until it is taken back. */
const asking = (): Answers => {
  let asks: { taskId: string; askedOn: string; answerId: string }[] = [];
  return {
    'notHeard.askedForDate': () => asks,
    'notHeard.askForDate': ({ taskIds }: { taskIds: string[] }) => {
      asks = [...asks, ...taskIds.map((taskId) => ({ taskId, askedOn: TODAY, answerId: `ask-${taskId}` }))];
      return { asked: taskIds, unreached: [], answerIds: taskIds.map((id) => `ask-${id}`) };
    },
    'notHeard.takeBack': ({ answerIds }: { answerIds: string[] }) => {
      asks = asks.filter((a) => !answerIds.includes(a.answerId));
      return { takenBack: answerIds };
    },
  };
};

/** The design document was deleted, today or yesterday by the reader's own clock, and is back in the plan once it is asked for. */
const deleted = (day: 'today' | 'yesterday', from: Answers, told: Partial<NonNullable<Out['plan']['deletedTask']>> = {}): Answers => {
  const midnight = new Date().setHours(0, 0, 0, 0);
  // On the hour, so that two readings of the page a minute apart say the same.
  const ago = (hours: number) => new Date(Date.now() - hours * 3_600_000).setMinutes(0, 0, 0);
  const at = day === 'today' ? Math.max(midnight, ago(2)) : Math.min(midnight - 60_000, ago(20));
  const its = from['plan.get'] as Out['plan']['get'];
  let gone = true;
  return {
    'plan.get': () => (gone ? { ...its, tasks: its.tasks.filter((t) => t.id !== DESIGN), links: its.links.filter((l) => l.predecessorId !== DESIGN && l.successorId !== DESIGN) } : its),
    'plan.deletedTask': () => (gone ? { projectId: its.projectId, name: 'Write the solution design document', deletedBy: 'Layla Haddad', deletedAt: new Date(at).toISOString(), trashId: null, ...told } : null),
    'plan.restoreTasks': () => ((gone = false), { tasks: [{ taskId: DESIGN, version: 1 }] }),
    'plan.deleteTasks': () => ((gone = true), { trashId: 'trash', deleted: 1 }),
    // Read again with the plan, before the change is told.
    'briefs.list': [],
    'plans.list': lists['7'],
    'drafting.state': new Refused('FORBIDDEN', 403),
  };
};
/** Two comments, the first the reader's own, removed and put back. */
const commented = (): Answers => {
  const items = [
    { kind: 'comment', id: 'mine', at: new Date('2027-03-08T09:00:00Z'), on: '2027-03-08', authorName: 'Layla Haddad', mine: true, body: 'Please share section 4 first.', editedAt: null, mentions: [], files: [] },
    { kind: 'comment', id: 'his', at: new Date('2027-03-09T09:00:00Z'), on: '2027-03-09', authorName: YOUSEF.name, mine: false, body: 'Section 4 is with the hospital now.', editedAt: null, mentions: [], files: [] },
  ] satisfies Activity['items'];
  let gone = false;
  return {
    'tasks.activity': () => ({ items: items.filter(({ id }) => !(gone && id === 'mine')), files: [] }),
    'tasks.deleteComment': () => ((gone = true), { ok: true }),
    'tasks.putBackComment': () => ((gone = false), { ok: true }),
  };
};
/** The server takes a comment at once, and the panel is a while in reading it. */
const saying = (): Answers => {
  const items: Activity['items'] = [];
  return {
    'tasks.activity': onceRead(() => ({ items: [...items], files: [] })),
    'tasks.addComment': ({ body }: { body: string }) => {
      items.push({ kind: 'comment', id: 'new', at: new Date('2027-03-10T09:00:00Z'), on: TODAY, authorName: 'Layla Haddad', mine: true, body, editedAt: null, mentions: [], files: [] });
      return { id: 'new' };
    },
  };
};
const draft = { id: 'draft', taskId: DESIGN, state: 'ready', percent: 70, note: 'Section 5 is half written and waits for the interface specification of the hospital information system.', cited: [], handWritten: false, version: 1 };

/* ---- the stories ---- */

type Press = readonly [en: string, ar: string];
const [en, ar] = [taskPanelWords('en', TODAY), taskPanelWords('ar', TODAY)];
const its = (of: (w: TaskPanelWords) => string): Press => [bare(of(en)), bare(of(ar))];

/** What is pressed in a task's panel, by its words or by how they begin, or in a menu that it opened. */
const inPanel = (each: Press) => (el: HTMLElement): boolean => {
  if (!el.closest('[role="dialog"], [role="complementary"], [role="menu"]')) return false;
  const words = called(el);
  const chosen = el.role === 'radio' || el.hasAttribute('aria-pressed');
  return each.some((name) => words === name || ['.', ' ', ':'].some((end) => words.startsWith(`${name}${end}`)) || (chosen && words.startsWith(name)));
};

/** Opens the task as a page does, then presses in its panel what a person would, one after the other. */
function Opened({ id, each, children }: { id: string; each: readonly Press[]; children: ReactNode }) {
  const sheet = useTaskSheet();
  useEffect(() => sheet.open(id), []);
  usePresses(each.map((names) => ({ name: names.join(' / '), is: inPanel(names) })));
  return children;
}

const task = (id: string, { by = manager, over = {}, press = [] }: { by?: Answers; over?: { [name: string]: unknown }; press?: readonly Press[] } = {}): Story =>
  served({ at: '/plan/schedule', answers: { ...by, ...over } }, () => (
    <Opened id={id} each={press}>
      <ScheduleScreen />
    </Opened>
  ));

/** The client's answer is recorded in the panel, and the milestone is met by it. */
const accepting = (): Answers => {
  let accepted = false;
  const met = { ...given['plan.get'], tasks: given['plan.get'].tasks.map((t) => (t.id === ACCEPTED ? { ...t, status: 'done' as const, percentComplete: 100, recorded: { status: 'not_started' as const, percent: 0 }, delivered: null, doneOn: TODAY } : t)) };
  return {
    'plan.get': () => (accepted ? met : given['plan.get']),
    'commitments.list': given['commitments.list'],
    'acceptance.forTask': () =>
      accepted ? delivery({ status: 'accepted', acceptedOn: TODAY, evidence: 'letter', actions: { ...NONE_YET, takeBack: 'answer' }, request: { id: 'request', sequence: 2, status: 'draft' } as Delivery['request'] }) : delivery({}),
    'acceptance.record': () => ((accepted = true), { payment: { ok: true, id: 'request' } }),
  };
};
/** One that is promised to nobody else, and is marked as met by hand. */
const marking = (): Answers => {
  const own = (t: (typeof plan)['tasks'][number]) => ({ ...t, owedToPartyId: null, waitingOn: [], delivered: null, late: false, deadlineMissed: false, deadline: null, deadlines: [] });
  let now = { ...plan, tasks: plan.tasks.map((t) => (t.id === ACCEPTED ? own(t) : t)) };
  return {
    'plan.get': () => now,
    'tasks.updateProgress': ({ status }: { status: 'done' | 'not_started' }) => {
      now = { ...now, tasks: now.tasks.map((t) => (t.id === ACCEPTED ? { ...t, status, percentComplete: status === 'done' ? 100 : 0, version: t.version + 1, doneOn: status === 'done' ? TODAY : null } : t)) };
      return { version: now.tasks.find((t) => t.id === ACCEPTED)!.version };
    },
  };
};

const FOLDS = [its((w) => w.said.title), its((w) => w.dates.title), its((w) => w.order.title), its((w) => w.notes.title)];
const MORE: Press = ['More', 'المزيد'];
const landed = { 'commitments.list': commitments({ id: DESIGN, owner: { expectedOn: '2027-03-17', confidence: 'will_miss', checkedOn: TODAY, stale: false } }), 'tasks.activity': activity(DESIGN, today({ confidence: 'will_miss', expectedOn: '2027-03-17' })) };
const risk = { 'commitments.list': commitments({ id: INTEGRATE, owner: { confidence: 'at_risk', checkedOn: TODAY, stale: false } }), 'tasks.activity': activity(INTEGRATE, today({})) };

const stories: Stories = {
  late: task(DESIGN),
  asked: task(DESIGN, { over: { 'notHeard.askedForDate': [{ taskId: DESIGN, askedOn: TODAY }] } }),
  open: task(DESIGN, { press: FOLDS }),
  commented: task(DESIGN, { over: commented(), press: [FOLDS[0]!] }),
  commentReadSlowly: task(DESIGN, { over: saying() }),
  dates: task(DESIGN, { press: [FOLDS[1]!] }),
  length: task(DESIGN, { press: [FOLDS[1]!, its((w) => w.dates.length)] }),
  start: task(INTEGRATE, { press: [FOLDS[1]!, its((w) => w.dates.start)] }),
  placed: task(DESIGN, { press: [FOLDS[1]!, its((w) => w.dates.placed)] }),
  contract: task(DESIGN, { press: [FOLDS[1]!, its((w) => w.dates.contract)] }),
  order: task(DESIGN, { press: [FOLDS[2]!] }),
  waits: task(idOf('Build appointment booking')),
  waitsMine: task(INTEGRATE, { by: own, press: [FOLDS[2]!] }),
  addLink: task(DESIGN, { press: [FOLDS[2]!, its((w) => w.order.add)] }),
  more: task(DESIGN, { press: [MORE] }),
  list: task(DESIGN, { press: [its((w) => w.fill(w.waits.all, { count: w.number(19) }))] }),
  who: task(DESIGN, { press: [its((w) => w.fill(w.who.change, { names: w.names([YOUSEF.name]) }))] }),
  /** Somebody who isn't on the project yet is put onto it from the task. */
  whoNew: task(DESIGN, { press: [its((w) => w.fill(w.who.change, { names: w.names([YOUSEF.name]) })), its((w) => w.who.fresh)], over: { 'projects.people': people, 'invitations.list': [], 'invitations.expired': [] } }),
  name: task(DESIGN, { press: [its((w) => w.named(w.name.press, 'Write the solution design document'))] }),
  recorded: task(PROTOTYPE),
  /** Dana has no account: the letter that asks for a date is written from here, and what was said of it can be taken back. */
  written: task(PROTOTYPE, { over: asking() }),
  milestone: task(ACCEPTED, { over: { 'acceptance.forTask': owed } }),
  delivered: task(ACCEPTED, { over: { ...given, 'acceptance.forTask': delivery({}) } }),
  deliveredRead: task(ACCEPTED, { by: own, over: { ...given, 'plan.get': { ...given['plan.get'], canEdit: false, myRole: 'team', myPersonId: YOUSEF.id } } }),
  deliveredBefore: task(idOf('Client review of the design'), { over: given }),
  ended: task(ACCEPTED, { over: { ...waiting('2027-02-22', 0), 'acceptance.forTask': delivery({ reviewState: 'ended', reviewDue: '2027-03-08', deliveredOn: '2027-02-22', actions: { ...NONE_YET, countAsAccepted: true, record: true, remove: true } }) } }),
  endedUnasked: task(ACCEPTED, { over: { ...waiting('2027-02-22', 0), 'acceptance.forTask': delivery({ reviewState: 'ended', reviewDue: '2027-03-08', deliveredOn: '2027-02-22', actions: { ...NONE_YET, share: true, countAsAccepted: true, record: true, remove: true } }) } }),
  defects: task(ACCEPTED, { over: { 'acceptance.forTask': delivery({ status: 'defects', defectsOn: '2027-03-09', defectsNote: 'Section 5 names no owner for the interface.', deliveredOn: '2027-03-01', actions: { ...NONE_YET, deliverAgain: true } }), 'commitments.list': clear } }),
  accepted: task(ACCEPTED, {
    over: {
      'acceptance.forTask': delivery({ status: 'accepted', acceptedOn: '2027-03-09', evidence: 'letter', deliveredOn: '2027-03-01', actions: NONE_YET, request: { id: 'request', sequence: 2, status: 'draft' } as Delivery['request'] }),
      'commitments.list': clear,
    },
  }),
  /** Accepted, and nothing asks for its payment: the clause gives two sums, the project manager cancelled the request, or it can't be drafted. */
  acceptedSums: task(ACCEPTED, { over: { ...unasked({ problem: 'choose_method', choice: { percent: 20, percentage: '96000000', amount: '90000000', digits: 2, currency: 'SAR' } }), 'commitments.list': clear } }),
  acceptedSumsRead: task(ACCEPTED, { over: { ...unasked({ problem: 'choose_method', choice: { percent: 20, percentage: '96000000', amount: '90000000', digits: 2, currency: 'SAR' } }, false), 'commitments.list': clear } }),
  acceptedCancelled: task(ACCEPTED, { over: { ...unasked({ cancelled: 2 }), 'commitments.list': clear } }),
  acceptedNoFee: task(ACCEPTED, { over: { ...unasked({ problem: 'no_fee' }), 'commitments.list': clear } }),
  deliver: task(ACCEPTED, { over: { 'acceptance.forTask': owed }, press: [its((w) => w.more.deliver)] }),
  answer: task(ACCEPTED, { over: { ...given, 'acceptance.forTask': delivery({}) }, press: [its((w) => w.path.record), its((w) => w.path.form.kinds.accepted)] }),
  meets: task(ACCEPTED, { over: accepting(), press: [its((w) => w.path.record), its((w) => w.path.form.kinds.accepted)] }),
  marks: task(ACCEPTED, { over: marking() }),
  mine: task(INTEGRATE, { by: own }),
  risk: task(INTEGRATE, { by: own, over: risk }),
  notSaved: task(INTEGRATE, { by: own, over: { 'commitments.checkIn': new Refused('INTERNAL_SERVER_ERROR') }, press: [its((w) => w.question.levels.at_risk.words)] }),
  mineLate: task(DESIGN, { by: own }),
  give: task(DESIGN, { by: own, press: [its((w) => w.lands.give)] }),
  why: task(DESIGN, { by: own, over: { 'commitments.drafts': [draft] }, press: [its((w) => w.lands.give), its((w) => w.give.use)] }),
  landed: task(DESIGN, { by: own, over: landed }),
  landedManager: task(DESIGN, { over: { 'commitments.list': landed['commitments.list'] } }),
  done: task(DONE),
  phase: task(PHASE),
  reader: task(DESIGN, { by: reader }),
  deleted: task(DESIGN, { over: deleted('today', manager, { trashId: 'trash' }) }),
  deletedBy: task(DESIGN, { by: own, over: deleted('yesterday', own) }),
  deletedByNobody: task(DESIGN, { by: own, over: deleted('today', own, { deletedBy: null }) }),
  deletedKept: task(DESIGN, { over: { ...deleted('today', manager, { trashId: 'trash' }), 'plan.restoreTasks': new Refused('INTERNAL_SERVER_ERROR') }, press: [its((w) => w.deleted.back)] }),
  deletedAsked: task(DESIGN, { over: { ...deleted('today', manager), 'plan.deletedTask': undefined } }),
  deletedUnread: task(DESIGN, { over: { ...deleted('today', manager), 'plan.deletedTask': new Refused('INTERNAL_SERVER_ERROR') } }),
  deletedUntold: task(DESIGN, { by: reader, over: { ...deleted('today', reader), 'plan.deletedTask': null } }),
  loading: task(DESIGN, { over: { 'plan.get': undefined } }),
  failed: task(DESIGN, { over: { 'plan.get': new Refused('INTERNAL_SERVER_ERROR') } }),
  unheard: task(DESIGN, { over: { 'tasks.activity': new Refused('INTERNAL_SERVER_ERROR') } }),
  filesFailed: task(DESIGN, { over: { 'tasks.activity': new Refused('INTERNAL_SERVER_ERROR') }, press: [FOLDS[3]!] }),
  filesComing: task(DESIGN, { by: reader, over: { 'tasks.activity': undefined }, press: [FOLDS[3]!] }),
};

export default stories;
