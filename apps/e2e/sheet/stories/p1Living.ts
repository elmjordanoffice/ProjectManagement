import type { Matter } from '@almodeer/domain';
import type { AppRouterOutputs } from '@almodeer/server/router';
import captured from '../answers/p1-today.json';
import { Refused, type Answers } from '../served';
import { afterAsking } from './p1Asks';

type Matters = AppRouterOutputs['matters']['list'];
type Decision = AppRouterOutputs['decisions']['get'];
type Entry = AppRouterOutputs['registers']['entry']['entry'];
type Request = AppRouterOutputs['changes']['get']['request'];
type Delivery = AppRouterOutputs['acceptance']['forTask'];

/** The decision the demo looks back on, as its manager reads it. */
const decided = (captured as unknown as { 'decisions.get': Decision })['decisions.get'];

/** What the demo's contract has come to, which its answers hold in sums that JSON can't. */
export const BUDGET = { money: { currency: 'SAR', digits: 2 }, forecast: { case: 'forecast', plannedMinor: 360_000_000n, spentMinor: 40_650_000n, atRateMinor: 390_865_385n } };

/** What there is to choose from, by the decision, and what each leads to as whoever wrote it said. */
const CHOICES: Record<string, readonly (readonly [string, string | null])[]> = {
  host: [
    ['Bayan Hosting', 'The environment can be ready on 13 May, as in the contract. SAR 96,000 a year.'],
    ['The hospital’s own data centre', 'No yearly cost. Rami expects the environment on 3 June, 21 days after the contract’s date.'],
  ],
  train: [['On site, in each branch', null], ['Online', null]],
  sla: [['The clinic’s own reception', null], ['A call centre', null]],
};

/** An open decision by its question, as whoever makes it reads it. */
const toMake = (id: string, question: string, decideBy: string | null): Decision => ({
  ...decided,
  readers: ['Yousef Karim'],
  canDecide: true,
  decision: { ...decided.decision, id, question, status: 'open', decideBy, chosen: null, reason: null, decidedOn: null, decidedBy: null, lookBackOn: null, toLookBack: false, taskId: null, taskName: null, involved: ['Layla Haddad', 'Rami Aoun', 'Sami Odeh'].map((name) => ({ id: name, name, onProject: true })) },
  options: (CHOICES[id] ?? CHOICES.host!).map(([label, consequence]) => ({ id: label, label, consequence, origin: 'manager', coded: false })),
  task: null,
  changed: [],
});

/** What the sponsor was asked, as the manager who asked reads it. */
const askedOf = (id: string, question: string, decideBy: string | null, remindedOn: string | null): Decision => {
  const made = toMake(id, question, decideBy);
  return { ...made, canDecide: false, decision: { ...made.decision, raisedOn: '2027-03-02' }, options: made.options, ask: { person: { id: 'hana', name: 'Hana Aziz' }, asks: 'decision', askedAt: new Date('2027-03-02T08:00:00Z'), askedOn: '2027-03-02', askedBy: 'Layla Haddad', askedByMe: true, remindedOn, mine: false } as unknown as NonNullable<Decision['ask']> };
};

/** Who has an entry, what is done about it and on whom it waits. */
const HELD: Record<string, { owner: string; fields: object; on?: string }> = {
  r4: { owner: 'Rami Aoun', fields: { likelihood: 3, impact: 4, response: 'Rami builds a sign-in of our own for the first release, and the client’s takes its place later.' } },
  i2: { owner: 'Sami Odeh', fields: { action: 'Sami moves the test server to another machine.', impact: null } },
  d3: { owner: 'Rami Aoun', fields: { direction: 'we_wait', neededBy: '2027-03-08', needed: null, onPartyId: null, onPersonId: 'noura' }, on: 'Noura Saleh' },
};
const entryOf = ({ entryId: id, kind, label, title, dueOn }: Extract<Matter, { kind: 'entry' }>['entry']): Entry => {
  const { owner, fields, on } = HELD[id] ?? HELD[{ risk: 'r4', issue: 'i2', dependency: 'd3' }[kind]]!;
  return { id, kind, label, title, dueOn, version: 1, status: 'open', open: true, reviewOn: kind === 'dependency' ? null : dueOn, owner: { id: owner, name: owner, onProject: true }, onPerson: on ? { id: on, name: on, onProject: true } : null, fields, canSetStatus: true } as unknown as Entry;
};

/** A delivery whose review ended in silence: the project manager may count it as accepted, by the clause that says so. */
const silent = ({ taskId, taskName, deliveredOn, reviewDue, round }: Extract<Matter, { kind: 'delivery' }>['delivery'], today: string): Delivery =>
  ({
    today,
    task: { id: taskId, name: taskName, partyId: 'client', partyName: 'Qamar Health Cluster' },
    rules: [],
    presetRuleId: null,
    paymentTerms: [],
    isProjectManager: true,
    delivery: {
      id: 'delivery', version: 1, status: 'delivered', round, deliveredOn, reviewRuleId: 'review', reviewDue, reviewState: 'ended', shared: false,
      acceptedOn: null, deemedOn: null, defectsOn: null, defectsNote: null, evidence: null, evidenceNote: null, answeredBy: null, instalment: null, request: null, unrequested: null,
      silence: { state: 'current', clause: '7.2', quotes: [] },
      actions: { share: true, record: true, countAsAccepted: true, remove: false, deliverAgain: false, takeBack: null },
    },
  }) as unknown as Delivery;

/** The day as it goes: what is asked, answered, decided or put off leaves the list the next time it is read. */
export function living(start: Matters): Answers {
  let open = start.matters;
  let asked: readonly string[] = [];
  /** The version of the change request whose day is moved. */
  let requested = 1;
  /** When the sponsor was reminded of what they were asked. */
  let reminded: string | null = null;
  const settle = (gone: (m: Matter) => boolean) => {
    open = open.filter((m) => !gone(m));
  };
  /** Put back where they stood. */
  const back = (these: (m: Matter) => boolean) => {
    open = start.matters.filter((m) => these(m) || open.some((one) => one.key === m.key));
  };
  return {
    'matters.list': () => ({ ...start, matters: open }),
    'notHeard.askForDate': ({ taskIds }: { taskIds: string[] }) => {
      asked = [...asked, ...taskIds];
      open = afterAsking(open, asked, start.today);
      return { asked: taskIds, answerIds: taskIds, notReached: [], yours: [] };
    },
    'notHeard.askedForDate': () => asked.map((taskId) => ({ taskId, askedOn: start.today, answerId: taskId })),
    'notHeard.takeBack': ({ answerIds }: { answerIds: string[] }) => {
      asked = asked.filter((id) => !answerIds.includes(id));
      back((m) => m.kind === 'chain' || m.kind === 'late');
      open = afterAsking(open, asked, start.today);
      return { takenBack: answerIds };
    },
    'matters.putOff': ({ parts, until }: { parts: string[]; until: string | null }) => {
      const these = (m: Matter) => m.parts.length > 0 && m.parts.every((p) => parts.includes(p));
      if (until) settle(these);
      else back(these);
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
    'decisions.get': ({ id }: { id: string }) => {
      const one = start.matters.find((m) => (m.kind === 'decision' || m.kind === 'sponsor') && m.decision.decisionId === id);
      if (one?.kind === 'sponsor') return askedOf(id, one.decision.question, one.decision.decideBy, reminded);
      return one?.kind === 'decision' ? toMake(id, one.decision.question, one.decision.decideBy) : decided;
    },
    'decisions.decide': ({ id }: { id: string }) => {
      settle((m) => m.kind === 'decision' && m.decision.decisionId === id);
      return { version: 2 };
    },
    'decisions.recordOutcome': () => {
      settle((m) => m.kind === 'look_back');
      return { ok: true };
    },
    'decisions.remind': ({ on }: { on: boolean }) => ((reminded = on ? start.today : null), { ok: true }),
    'registerPages.messageDates': { managed: true, today: start.today, dates: {}, nextReport: '2027-03-17', obligations: [] },
    'registers.entry': ({ entryId }: { entryId: string }) => {
      const one = start.matters.find((m) => m.kind === 'entry' && m.entry.entryId === entryId);
      return one?.kind === 'entry' ? { entry: entryOf(one.entry), links: [], history: [], comments: [] } : new Refused('notFound', 404);
    },
    'registers.setStatus': ({ entryId, version, status }: { entryId: string; version: number; status: string | null }) => {
      const its = (m: Matter) => m.kind === 'entry' && m.entry.entryId === entryId;
      if (status === 'open') back(its);
      else settle(its);
      return { version: version + 1 };
    },
    'registers.change': ({ entryId, version, entry, fields }: { entryId: string; version: number; entry?: { reviewOn: string }; fields?: { neededBy: string } }) => {
      const its = (m: Matter) => m.kind === 'entry' && m.entry.entryId === entryId;
      if ((entry?.reviewOn ?? fields?.neededBy ?? '') < start.today) back(its);
      else settle(its);
      return { version: version + 1 };
    },
    'changes.get': ({ id }: { id: string }) => {
      const one = open.find((m) => m.kind === 'request' && m.request.changeId === id);
      if (one?.kind !== 'request') return new Refused('notFound', 404);
      return { today: start.today, canDecide: true, isPm: true, request: { id, number: 4, label: 'CR-4', origin: 'client', request: one.request.title, from: { id: 'noura', name: 'Noura Saleh', onProject: true }, receivedOn: '2027-03-05', assessBy: one.request.assessBy, assessRule: null, status: 'assessing', decision: null, parts: null, document: null, version: requested } satisfies Request };
    },
    'changes.setAssessBy': ({ id, assessBy }: { id: string; assessBy: string }) => {
      open = open.map((m) => (m.kind === 'request' && m.request.changeId === id ? { ...m, state: assessBy < start.today ? 'late' : 'open', on: assessBy, request: { ...m.request, assessBy } } : m));
      requested += 1;
      return { version: requested };
    },
    'acceptance.forTask': ({ taskId }: { taskId: string }) => {
      const one = start.matters.find((m) => m.kind === 'delivery' && m.delivery.taskId === taskId);
      return one?.kind === 'delivery' ? silent(one.delivery, start.today) : new Refused('notFound', 404);
    },
    'acceptance.record': ({ version }: { version: number }) => {
      settle((m) => m.kind === 'delivery');
      return { version: version + 1, payment: null };
    },
    'acceptance.countAsAccepted': ({ version }: { version: number }) => {
      settle((m) => m.kind === 'delivery');
      return { version: version + 1, payment: { ok: true, id: 'request' } };
    },
    'acceptance.takeBack': ({ version }: { version: number }) => {
      back((m) => m.kind === 'delivery');
      return { version: version + 1 };
    },
    'plan.moveUnfinished': () => {
      settle((m) => m.kind === 'replan');
      return { moved: 24, restore: [], applied: [], versions: [] };
    },
    'plan.restoreMovedWork': () => {
      back((m) => m.kind === 'replan');
      return { versions: [] };
    },
  };
}
