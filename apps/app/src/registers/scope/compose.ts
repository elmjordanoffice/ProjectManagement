/**
 * Scope and quality as its page draws it (docs/ui/pages/roles.md section 18), put together from the server's own answers:
 * each deliverable with its clause, how it can be accepted, the milestone it hangs on and the share of the fee due with
 * it; the contract's own tests, offered to what they are about; and the rules that a delivery and a request follow.
 */
import type { StoneState } from '@almodeer/charts';
import { answerWithin, deliverablesTested, feeShareWith, missingFiles, withOff, type ChangeStatus, type DayOff, type Delivered, type ItemFields } from '@almodeer/domain';
import { daysPast, type HandedOver } from '@almodeer/i18n';
import type { AppRouterOutputs } from '@almodeer/server/router';
import type { DatesView } from '../../living/data';
import type { ChecksData, DeliverablesData, GapList, Link } from '../data';
import { citedAt, type ClauseAt } from '../clauseAt';
import { deliverableSteps, STEPS, type DeliverableSteps, type StepKey } from '../compute';

export type ReadItem = AppRouterOutputs['reading']['items'][number];
type Kind = ReadItem['kind'];
type Read<K extends Kind & keyof AllFields> = Omit<ReadItem, 'fields'> & { fields: AllFields[K] };
interface AllFields {
  scope: ItemFields<'scope'>;
  deliverable: ItemFields<'deliverable'>;
  acceptance_criterion: ItemFields<'acceptance_criterion'>;
  payment_term: ItemFields<'payment_term'>;
  obligation: ItemFields<'obligation'>;
}
type PlanTask = AppRouterOutputs['plan']['get']['tasks'][number];
export type Within = NonNullable<ReturnType<typeof answerWithin>>['within'];

/** The work a deliverable hangs on, or would. */
export interface DeliverableWork {
  id: string;
  name: string;
  linked: boolean;
  /** The link a person made, which can be taken off; null where the contract's own date rule holds the two together. */
  linkId: string | null;
  /** The day the contract or the plan gives it, and the second while the contract gives two. */
  on: string | null;
  or: string | null;
  /** The contract's own day, where that is a day off and `on` the working day before it. */
  off?: DayOff;
  /** Days past it, while the plan calls it late. */
  late: number;
  /** Its delivery, while it waits for its party: neither late nor done. */
  delivered: Delivered | null;
}

export interface ScopeDeliverable {
  /** Its confirmed fact. */
  id: string;
  key: string;
  name: string;
  at: ClauseAt | null;
  /** The fact itself, and the day that it gives. */
  fact: ReadItem | null;
  due: string | null;
  steps: DeliverableSteps;
  /** Those of the four steps that it goes through: one that needs no criteria is delivered and accepted. */
  needs: readonly StepKey[];
  /** The contract's own test about it, while no check carries it. */
  test: ClauseAt | null;
  /** Someone said that it needs no criteria, and why. */
  excused: Excused | null;
  /** Its checks not passed though it was accepted; 0 once someone said that this is fine. */
  openWhenAccepted: number;
  openFine: Excused | null;
  /** It was delivered, and the client listed its defects. */
  returned: boolean;
  work: DeliverableWork | null;
  /** Percent of the fee; 0 for none, null where nothing says. */
  fee: number | null;
}

export interface Excused {
  reason: string;
  by: string;
  on: string;
}

/** A test of the contract that no check carries yet, with the deliverables it is about. */
export interface ContractTest {
  /** Its confirmed fact. */
  id: string;
  words: string;
  at: ClauseAt | null;
  for: readonly { id: string; name: string }[];
}

export interface ScopeWay {
  /** How long the client has to answer a delivery, and the clause that says so. */
  within: Within | null;
  at: ClauseAt | null;
  /** The clause asks for the answer in writing. */
  written: boolean;
  /** The clause by which no answer counts as accepted, once a manager has confirmed that it does. */
  silence: ClauseAt | null;
  /** What the contract asks of a delivery without naming one of the deliverables, word for word. */
  every: readonly { id: string; words: string; at: ClauseAt | null }[];
}

export interface ScopeSeen {
  today: string;
  /** It is archived: everything is read and nothing changed. */
  readOnly: boolean;
  deliverables: readonly ScopeDeliverable[];
  /** Those with no criteria, and nobody has said that they need none. */
  lacking: number;
  /** Those that somebody said need none. */
  excused: number;
  accepted: number;
  /** None of the four steps has begun for any of them. */
  notBegun: boolean;
  /** Read from the contract and not confirmed. */
  found: number;
  /** What was delivered of the plan's milestones. */
  handed: readonly HandedOver[];
  tests: readonly ContractTest[];
  drafts: ChecksData['drafts'];
  way: ScopeWay;
  /** What a deliverable can be linked to. */
  work: { milestones: readonly { id: string; name: string }[]; tasks: readonly { id: string; name: string; under: boolean }[] };
}

export interface ScopeReads {
  readOnly: boolean;
  deliverables: DeliverablesData;
  checks: ChecksData;
  gaps: GapList;
  items: readonly ReadItem[];
  tasks: readonly PlanTask[];
  dates: DatesView;
  /** What was handed over, and whether it came back. */
  deliveries: readonly { task: { id: string; name: string }; status: HandedOver['status']; deliveredOn: string; acceptedOn: string | null; deemedOn: string | null }[];
  links: readonly Link[];
}

const settled = (item: ReadItem) => item.reviewStatus === 'confirmed' || item.reviewStatus === 'corrected';
const of = <K extends keyof AllFields>(items: readonly ReadItem[], kind: K) => items.filter((item) => item.kind === kind && settled(item)) as unknown as Read<K>[];
/** Where a fact stands: the first of the words that prove it. */
const placeOf = (item: Pick<ReadItem, 'citations'> | null | undefined): ClauseAt | null => (item?.citations[0] ? citedAt(item.citations[0]) : null);
/** A check names its criterion by the first 200 letters of it. */
const carries = (check: { criterion: string | null }, words: string) => check.criterion !== null && check.criterion === words.trim().slice(0, 200);

/** The date rules of the contract, each once. */
const rulesOf = (dates: DatesView) => [...new Map(Object.values(dates.groups).flat().flatMap(({ rule }) => (rule?.status === 'active' ? [[rule.id, rule] as const] : []))).values()];

export function composeScope({ readOnly, deliverables: read, checks, gaps, items, tasks, dates, deliveries, links }: ScopeReads): ScopeSeen {
  const today = read.today ?? dates.today;
  const steps = deliverableSteps(read.deliverables, checks.checks);
  const byId = new Map(items.map((item) => [item.id, item]));
  const byTask = new Map(tasks.map((task) => [task.id, task]));
  const milestones = tasks.filter((task) => task.milestone).map(({ id, name }) => ({ id, name }));
  const terms = of(items, 'payment_term').map(({ fields }) => fields);
  const criteria = of(items, 'acceptance_criterion');
  const carried = [...checks.checks, ...checks.drafts];

  const excuse = (check: string, key: string): Excused | null => {
    const answer = gaps.dismissed.find((gap) => gap.check === check && gap.target.kind === 'deliverable' && gap.target.key === key)?.answer;
    return answer ? { reason: answer.reason, by: answer.by, on: answer.on } : null;
  };

  const criterionless = new Map(steps.map(({ key, done }) => [key, done.criteria ? null : excuse('deliverable_without_criteria', key)]));

  const titles = steps.map(({ label }) => label);
  const about = new Map(criteria.map((item) => [item.id, deliverablesTested(item.fields.deliverable, titles)]));
  const tests: ContractTest[] = criteria.flatMap((item) => {
    const words = item.fields.criterion.trim();
    const open = steps.filter(({ label, key, done }) => about.get(item.id)!.includes(label) && !done.accepted && !criterionless.get(key) && !carried.some((check) => check.subjectKey === `deliverable:${key}` && carries(check, words)));
    return open.length ? [{ id: item.id, words, at: placeOf(item), for: open.map(({ factId, label }) => ({ id: factId, name: label })) }] : [];
  });

  const linkOf = (key: string, taskId: string) =>
    links.find(({ from, to }) => (from.type === 'deliverable' && from.key === key && to.id === taskId) || (to.type === 'deliverable' && to.key === key && from.id === taskId))?.id ?? null;

  const deliverables = steps.map((step): ScopeDeliverable => {
    const { factId, key, label, deliverable } = step;
    const workId = deliverable.taskId ?? deliverable.suggested?.taskId ?? null;
    const task = workId ? byTask.get(workId) : undefined;
    const days = task?.deadlines.map(({ date }) => date) ?? [];
    const on = days[0] ?? task?.due ?? deliverable.suggested?.due ?? null;
    const or = days.find((day) => day !== on) ?? null;
    const last = or && or > (on ?? '') ? or : on;
    const delivery = deliveries.find((one) => one.task.id === workId)?.status;
    const open = gaps.open.find((gap) => gap.check === 'accepted_with_open_checks' && gap.target.kind === 'deliverable' && gap.target.key === key);
    const fact = byId.get(factId) ?? null;
    return {
      id: factId,
      key,
      name: label,
      at: placeOf(fact),
      fact,
      due: fact ? (fact.fields as ItemFields<'deliverable'>).dueDate : null,
      steps: step,
      test: step.checks.length ? null : (tests.find((test) => test.for.some(({ id }) => id === factId))?.at ?? null),
      needs: criterionless.get(key) ? ['delivered', 'accepted'] : STEPS,
      excused: criterionless.get(key) ?? null,
      openWhenAccepted: open?.params.count ?? 0,
      openFine: excuse('accepted_with_open_checks', key),
      returned: delivery === 'defects',
      work: workId && (task || deliverable.suggested) ? { id: workId, name: task?.name ?? deliverable.suggested!.name, linked: deliverable.taskId !== null, linkId: linkOf(key, workId), on, or, ...withOff(task ?? {}), late: task?.late && last && last < today ? daysPast(last, today) : 0, delivered: task?.delivered ?? null } : null,
      fee: feeShareWith({ title: label, workId }, terms, milestones),
    };
  });

  return {
    today,
    readOnly,
    deliverables,
    excused: deliverables.filter(({ excused }) => excused).length,
    lacking: deliverables.filter(({ steps: { done }, excused }) => !done.criteria && !excused).length,
    accepted: deliverables.filter(({ steps: { done } }) => done.accepted).length,
    notBegun: deliverables.length > 0 && deliverables.every(({ steps: { done }, excused }) => !excused && STEPS.every((step) => !done[step])),
    found: items.filter((item) => item.kind === 'deliverable' && item.reviewStatus === 'proposed').length,
    handed: deliveries.map(({ task, status, deliveredOn, acceptedOn, deemedOn }) => ({ name: task.name, on: deliveredOn, status, acceptedOn: acceptedOn ?? deemedOn })),
    tests,
    drafts: checks.drafts,
    way: composeWay(items, dates, criteria.filter(({ id }) => !about.get(id)!.length)),
    work: { milestones, tasks: tasks.filter((task) => !task.milestone && !task.summary).map(({ id, name }) => ({ id, name, under: false })) },
  };
}

/** The rule for answering a delivery: the one a manager confirmed, or, until then, what the contract's own words give. */
function composeWay(items: readonly ReadItem[], dates: DatesView, loose: readonly Read<'acceptance_criterion'>[]): ScopeWay {
  const byId = new Map(items.map((item) => [item.id, item]));
  const rule = rulesOf(dates).find(({ mode, event, owedBy, offset }) => mode === 'on_event' && event === 'delivery' && owedBy === 'client' && offset !== null);
  const promises = of(items, 'obligation').map((item) => ({ ...item.fields, language: item.citations[0]?.language ?? ('en' as const), item }));
  const said = answerWithin(promises);
  const from = rule?.fact ? byId.get(rule.fact.id) : (said?.from.item as unknown as ReadItem | undefined);
  const at = placeOf(from);
  const silent = rule?.onSilence === 'deemed_accepted' && rule.silence ? rule.silence.id : null;
  return {
    within: rule?.offset ?? said?.within ?? null,
    at,
    written: !!at && /in writing|written|كتاب|خطي/i.test(at.text),
    silence: silent ? placeOf(byId.get(silent)) : null,
    every: loose.filter(({ id }) => id !== silent).map((item) => ({ id: item.id, words: item.fields.criterion.trim(), at: placeOf(item) })),
  };
}

/** What a request is weighed against: the contract's own line round its scope, and the rule for answering. */
export interface ScopeEdge {
  /** What the contract leaves outside. */
  outside: readonly ClauseAt[];
  /** A paper that the scope names and the project doesn't hold. */
  missing: string | null;
  /** Its scope was read and confirmed. */
  read: boolean;
  within: Within | null;
  weighAt: ClauseAt | null;
  signAt: ClauseAt | null;
}

export interface Passage {
  id: string;
  page: number;
  clauseRef: string | null;
  text: string;
}

export interface ContractText {
  id: string;
  title: string;
  language: 'en' | 'ar';
  passages: readonly Passage[];
}

const chapterOf = (clause: string) => clause.split('.')[0]!.trim();
const SIGNS = /\bsign(ed|s|ature)?\b|توقيع|يوق[ّ]?ع|موق[ّ]?ع/iu;

export function composeEdge(items: readonly ReadItem[], dates: DatesView, titles: readonly string[], contract: ContractText | null): ScopeEdge {
  const scope = of(items, 'scope');
  const places = scope.flatMap(({ citations }) => citations.map(citedAt));
  const rule = rulesOf(dates).find(({ mode, event, offset }) => mode === 'on_event' && event === 'request' && offset !== null);
  const whole = (passage: Passage | undefined): ClauseAt | null =>
    passage && contract ? { documentId: contract.id, passageId: passage.id, documentTitle: contract.title, page: passage.page, clause: passage.clauseRef, quote: '', text: passage.text, language: contract.language } : null;
  const weighed = rule?.clause ? contract?.passages.find(({ clauseRef }) => clauseRef === rule.clause) : undefined;
  const signed = weighed?.clauseRef ? contract?.passages.find(({ clauseRef, text }) => clauseRef && clauseRef !== weighed.clauseRef && chapterOf(clauseRef) === chapterOf(weighed.clauseRef!) && SIGNS.test(text)) : undefined;
  const missing = missingFiles(
    places.map(({ passageId, documentId, clause, text, language }) => ({ id: passageId, documentId, clause, text, language })),
    titles,
  );
  return {
    outside: scope.filter(({ fields }) => fields.boundary === 'excluded').flatMap((item) => placeOf(item) ?? []),
    missing: missing[0]?.name ?? null,
    read: scope.length > 0,
    within: rule?.offset ?? null,
    weighAt: whole(weighed),
    signAt: whole(signed),
  };
}

/** How far a request has come, a stone for each step it goes through: asked, weighed, answered, and signed where it needs a signature. */
export function requestStones({ status, assessBy }: { status: ChangeStatus; assessBy: string | null }, today: string): StoneState[] {
  switch (status) {
    case 'assessing':
      return ['done', assessBy && assessBy < today ? 'late' : 'open', 'open', 'open'];
    case 'waiting':
      return ['done', 'done', 'open', 'open'];
    case 'drafted':
    case 'sent':
      return ['done', 'done', 'done', 'open'];
    case 'signed':
      return ['done', 'done', 'done', 'done'];
    // Nothing is left to sign.
    default:
      return ['done', 'done', 'done'];
  }
}

/** The request that the page stands on: the one just recorded, or of those that wait for an answer the one due first. */
export function standingRequest<R extends { id: string; status: ChangeStatus; assessBy: string | null; receivedOn: string }>(log: readonly R[], recorded: string | null): R | null {
  const open = log.filter(({ status }) => status === 'assessing');
  return open.find(({ id }) => id === recorded) ?? [...open].sort((a, b) => (a.assessBy ?? '9999').localeCompare(b.assessBy ?? '9999') || a.receivedOn.localeCompare(b.receivedOn))[0] ?? null;
}
