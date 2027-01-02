/**
 * The decision log and the change log computed by code (docs/living-plans.md sections 8 and 10;
 * docs/spaces-and-registers.md sections 6.5, 6.6, 9 and 10). A change request's status is read from
 * the decision that classifies it and from its document, never stored, so it cannot drift. Decisions
 * to make, those past their date and those to look back on are counted from the decisions alone.
 * "What has changed since you decided" compares the evidence kept at the decision with today, and
 * says what changed, not what to do.
 */
import { z } from 'zod';
import { isIsoDate } from './contract';
import { resolveFactLink, type CurrentFact } from './factLink';
import { toLookBackOn, type DecisionEvidence, type DecisionOption, type DecisionOutcome, type DecisionState } from './registers';
import type { OutgoingOutcome, OutgoingStatus } from './outgoing';
import type { HeldUpBy } from './commitments';
import { addCalendarDays } from './workCalendar';

const isoDate = z.string().refine(isIsoDate, 'Not a calendar date (YYYY-MM-DD)');

// ---------------------------------------------------------------------------------------------
// Options worded by code
// ---------------------------------------------------------------------------------------------

/** The three options of a client request, worded by code (docs/living-plans.md section 8.2). */
export const REQUEST_OPTIONS = ['in_scope', 'change', 'ask_client'] as const;

/** The options of a slip, worded by code (docs/living-plans.md section 10.2). */
export const SLIP_OPTIONS = ['move_date', 'change_plan', 'accept_slip'] as const;

/**
 * The options of an issue from the reading that code can read (docs/living-plans.md section 10.4):
 * two reporting rhythms, or two dates for the same thing.
 */
export const RHYTHM_OPTIONS = ['keep_both', 'two_weekly', 'monthly'] as const;
export const DATE_OPTIONS = ['first_date', 'second_date', 'confirm_date'] as const;

/**
 * A change of the contract's finish date that both sides agreed to: the date agreed, and the contract's own, which stays
 * beside it. Their `words` hold each date as `date`, and `source` where the contract says it.
 */
export const AGREED_OPTIONS = ['agreed_date', 'contract_date'] as const;

/**
 * What the project manager asks the sponsor (docs/reports-and-sponsor.md section 11.2): to decide
 * between the decision's own options, to approve, or to take on what is escalated to them.
 */
export const SPONSOR_ASKS = ['decide', 'approve', 'escalate'] as const;
export type SponsorAsk = (typeof SPONSOR_ASKS)[number];

/** Whether a sponsor's answer needs its reason (migration 0203). An approval says everything by itself; a decline, a question taken on or sent back, or one option of several doesn't. */
export const needsReason = (asks: SponsorAsk | null, optionId: string): boolean => !(asks === 'approve' && optionId === 'approve');

/** The choices of an approval and of an escalation, worded by code; a question to decide offers its own options. */
export const ASK_CHOICES = { approve: ['approve', 'decline'], escalate: ['take_on', 'back_to_project'] } as const;

/** Option ids code words, which the app and the exports show in the reader's language. */
export const CODE_OPTION_IDS: readonly string[] = [...REQUEST_OPTIONS, ...SLIP_OPTIONS, ...RHYTHM_OPTIONS, ...DATE_OPTIONS, ...AGREED_OPTIONS, ...ASK_CHOICES.approve, ...ASK_CHOICES.escalate];

/**
 * The options a decision offers once addressed to the sponsor: its own for a question to decide, at
 * least one of them; the choices code words for an approval or an escalation, which need a decision
 * with no options of its own, so none is lost. Otherwise the reason it cannot be asked so.
 */
export function askOptions(asks: SponsorAsk, options: readonly DecisionOption[]): { options: DecisionOption[] } | { refused: 'askOptions' | 'askOwnOptions' } {
  const choices: readonly string[] = [...ASK_CHOICES.approve, ...ASK_CHOICES.escalate];
  const own = options.filter((o) => !(o.origin === 'code' && choices.includes(o.id)));
  if (asks === 'decide') return own.length > 0 ? { options: own } : { refused: 'askOptions' };
  if (own.length > 0) return { refused: 'askOwnOptions' };
  return { options: ASK_CHOICES[asks].map((id) => ({ id, label: id, origin: 'code' as const, consequence: null })) };
}

/** A quote an issue of the reading rests on, with the passage it is in and that passage's clause. */
export interface IssueQuote {
  passageId: string;
  clause: string | null;
  text: string;
}

const MONTHS = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];

/** The one calendar date a quote states, as "15 June 2027" or "2027-06-15", or null when it states none or several. */
export function quotedDate(text: string): string | null {
  const found = new Set<string>();
  for (const m of text.matchAll(/\b(\d{1,2})\s+(January|February|March|April|May|June|July|August|September|October|November|December)\s+(\d{4})\b/gi)) {
    const iso = `${m[3]}-${String(MONTHS.indexOf(m[2]!.toLowerCase()) + 1).padStart(2, '0')}-${m[1]!.padStart(2, '0')}`;
    if (isIsoDate(iso)) found.add(iso);
  }
  for (const m of text.matchAll(/\b(\d{4}-\d{2}-\d{2})\b/g)) if (isIsoDate(m[1]!)) found.add(m[1]!);
  return found.size === 1 ? [...found][0]! : null;
}

const TWO_WEEKLY = /\bevery two weeks\b|\bfortnightly\b|\bevery 14 days\b|كل أسبوعين/i;
const MONTHLY = /\bmonthly\b|\bevery month\b|\beach month\b|شهري|كل شهر/i;

/**
 * The options code words for an open contradiction or ambiguity, from what it can read in the issue's
 * quotes, each citing both clauses; null when the quotes are neither two rhythms nor two dates, and
 * the options then come from the manager or Deputy. Nothing is guessed: each quote must name its
 * clause, and a date must be stated in full.
 */
export function issueOptions(quotes: readonly IssueQuote[], client: string): DecisionOption[] | null {
  const cited = quotes.filter((q): q is IssueQuote & { clause: string } => !!q.clause);
  const cites = (a: IssueQuote & { clause: string }, b: IssueQuote & { clause: string }) => [
    { kind: 'clause' as const, id: a.passageId, label: a.clause },
    { kind: 'clause' as const, id: b.passageId, label: b.clause },
  ];
  const twoWeekly = cited.find((q) => TWO_WEEKLY.test(q.text) && !MONTHLY.test(q.text));
  const monthly = cited.find((q) => MONTHLY.test(q.text) && !TWO_WEEKLY.test(q.text));
  if (twoWeekly && monthly && twoWeekly.clause !== monthly.clause) {
    const words = { twoWeekly: twoWeekly.clause, monthly: monthly.clause, client };
    const both = cites(twoWeekly, monthly);
    return RHYTHM_OPTIONS.map((id) => ({ id, label: id, origin: 'code' as const, consequence: null, cites: both, words }));
  }
  const dated = cited.map((q) => ({ ...q, on: quotedDate(q.text) })).filter((q): q is typeof q & { on: string } => q.on !== null);
  const days = [...new Set(dated.map((q) => q.on))];
  if (days.length === 2 && dated.length === 2 && dated[0]!.clause !== dated[1]!.clause) {
    const [first, second] = [...dated].sort((a, b) => a.on.localeCompare(b.on));
    const both = cites(first!, second!);
    const workTo = (id: 'first_date' | 'second_date', mine: typeof first, other: typeof first): DecisionOption => ({
      id,
      label: id,
      origin: 'code',
      consequence: null,
      cites: both,
      words: { date: mine!.on, clause: mine!.clause, otherDate: other!.on, other: other!.clause, client },
    });
    return [workTo('first_date', first, second), workTo('second_date', second, first), { id: 'confirm_date', label: 'confirm_date', origin: 'code', consequence: null, cites: both, words: { client } }];
  }
  return null;
}

/** A slip's look-back date when the manager gives none: the day after its new date (docs/living-plans.md section 10.6). */
export function slipLookBack(newDueOn: string): string {
  const d = new Date(`${newDueOn}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
}

// ---------------------------------------------------------------------------------------------
// The change log
// ---------------------------------------------------------------------------------------------

/** A request's status, in the order the change log's sentence names them (section 6.5). */
export const CHANGE_STATUSES = ['assessing', 'in_scope', 'waiting', 'drafted', 'sent', 'signed', 'declined', 'withdrawn'] as const;
export type ChangeStatus = (typeof CHANGE_STATUSES)[number];

export interface ClassifyingDecision {
  status: DecisionState;
  chosenOption: string | null;
}

export interface ChangeDocument {
  status: OutgoingStatus;
  outcome: OutgoingOutcome | null;
}

/**
 * Where a request stands, from its latest classifying decision and its live change request document:
 * being assessed until the project manager decides; then in scope, waiting for the client, or a
 * change, which is drafted until its document is sent, then sent until it is signed, declined or
 * withdrawn.
 */
export function changeStatus(decision: ClassifyingDecision | null, document: ChangeDocument | null): ChangeStatus {
  if (!decision || decision.status === 'open') return 'assessing';
  if (decision.chosenOption === 'in_scope') return 'in_scope';
  if (decision.chosenOption === 'ask_client') return 'waiting';
  if (decision.chosenOption !== 'change') return 'assessing';
  if (!document || document.status !== 'sent') return 'drafted';
  return document.outcome && document.outcome !== 'paid' ? document.outcome : 'sent';
}

/** How many requests stand at each status, keeping only those above zero, in the sentence's order. */
export function changeParts(statuses: readonly ChangeStatus[]): { status: ChangeStatus; count: number }[] {
  return CHANGE_STATUSES.map((status) => ({ status, count: statuses.filter((s) => s === status).length })).filter((p) => p.count > 0);
}

/**
 * The latest decision in a chain of decisions that replace one another: "Decide again" on a request
 * waiting for the client opens a new decision that replaces the first.
 */
export function latestOf<D extends { id: string; replacesId: string | null }>(decisions: readonly D[]): D | null {
  const replaced = new Set(decisions.map((d) => d.replacesId).filter((id): id is string => id !== null));
  const live = decisions.filter((d) => !replaced.has(d.id));
  return live[live.length - 1] ?? null;
}

/** Deputy's reading of a client request, as the checks kept it (docs/living-plans.md section 12). Quotes are citations, never text. */
export const REQUEST_READINGS = ['in_scope', 'change', 'unclear'] as const;

export const DeputyReadingSchema = z.strictObject({
  reading: z.enum(REQUEST_READINGS),
  reason: z.string().trim().min(1).max(600),
  /** Deputy's summary of the change, checked; null when it was dropped or not given. */
  summary: z.string().trim().min(1).max(2000).nullable(),
  /** The clauses it relies on, and those on how changes are agreed, as citations of the decision. */
  reliedCitationIds: z.array(z.uuid()).min(1).max(8),
  procedureCitationIds: z.array(z.uuid()).max(8),
  /** Of its quotes, how many are in the contract word for word and how many were left out. */
  kept: z.number().int().min(0),
  dropped: z.number().int().min(0),
  /** What Deputy did, where this reading is logged. */
  actionId: z.uuid(),
});
export type DeputyReading = z.infer<typeof DeputyReadingSchema>;

/**
 * The change request document (docs/living-plans.md section 8.3): the request as received, why it
 * is a change (clause citations and the project manager's reason), the change itself, its effect on
 * scope, dates and fee, typed by the project manager and all three required before approval, and how
 * changes are agreed (clause citations, or the approved scope plan's text, labelled). It holds no
 * quote: quotes are read when it is shown, under the reader's own access.
 */
export const ChangeRequestContent = z.strictObject({
  kind: z.literal('change_request'),
  request: z.strictObject({
    number: z.number().int().min(1),
    from: z.string().trim().min(1).max(200).nullable(),
    receivedOn: isoDate,
    text: z.string().trim().min(1).max(4000),
  }),
  why: z.strictObject({ citationIds: z.array(z.uuid()).max(8), reason: z.string().trim().min(1).max(2000) }),
  change: z.string().max(4000),
  effects: z.strictObject({ scope: z.string().max(2000), dates: z.string().max(2000), fee: z.string().max(2000) }),
  procedure: z.strictObject({ citationIds: z.array(z.uuid()).max(8), scopePlanText: z.string().trim().min(1).max(4000).nullable() }),
});
export type ChangeRequestContent = z.infer<typeof ChangeRequestContent>;

/** What a change request still needs before the project manager may approve it: the change, and its effect on scope, dates and fee. */
export function changeRequestGaps(content: Pick<ChangeRequestContent, 'change' | 'effects'>): ('change' | 'scope' | 'dates' | 'fee')[] {
  const gaps: ('change' | 'scope' | 'dates' | 'fee')[] = [];
  if (!content.change.trim()) gaps.push('change');
  if (!content.effects.scope.trim()) gaps.push('scope');
  if (!content.effects.dates.trim()) gaps.push('dates');
  if (!content.effects.fee.trim()) gaps.push('fee');
  return gaps;
}

/** What a signed change can ask for in the project: another date in the contract, another fee, and work in the plan. */
export const CHANGE_PARTS = ['dates', 'fee', 'work'] as const;
export type ChangePart = (typeof CHANGE_PARTS)[number];
/** What became of a part, and the day it was said: the project has it now, or the project manager set it aside. */
export interface PartCarried {
  as: 'done' | 'aside';
  on: string;
}
export type Carried = Partial<Record<ChangePart, PartCarried>>;
/** A part of a signed change, in the words the change request has for it. `carried` is null while it waits. */
export interface ChangeLeft {
  part: ChangePart;
  words: string;
  carried: PartCarried | null;
}

/** An effect that says in so many words that there is none, whatever it gives as the reason after that. Anything else may ask for something, and a person says. */
const NO_EFFECT = /^(none|nothing|no|n\/a|no (change|effect|impact)( (to|on|in) (the )?\w+)?|unchanged|لا|لا شيء|لا يوجد|لا توجد|(لا|بلا|بدون|دون) (تغيير|تغير|أثر|تأثير)( (في|على) [\u0600-\u06FF]+)?|كما (هو|هي))\s*([:(].*)?$/is;

/**
 * What a signed change leaves to do in the project, in the order it is done in. Signing changes nothing by itself: the contract's date, the
 * fee and the work are the project manager's to change. Null where nobody can say, as of a change that was signed before this was kept.
 */
export function changeLeft(effects: ChangeRequestContent['effects'], carried: Carried | null): ChangeLeft[] | null {
  if (!carried) return null;
  const words: Record<ChangePart, string> = { dates: effects.dates.trim(), fee: effects.fee.trim(), work: effects.scope.trim() };
  return CHANGE_PARTS.flatMap((part) => (words[part] && !NO_EFFECT.test(words[part].replace(/[\s.!،,؛]+$/, '')) ? [{ part, words: words[part], carried: carried[part] ?? null }] : []));
}

// ---------------------------------------------------------------------------------------------
// The decision log
// ---------------------------------------------------------------------------------------------

export interface LoggedDecision {
  id: string;
  status: DecisionState;
  /** The project manager asked the sponsor, whose answer it waits for while it is open. */
  askedOfSponsor: boolean;
  decideBy: string | null;
  lookBackOn: string | null;
  outcome: DecisionOutcome | null;
}

export function pastDecideBy(d: Pick<LoggedDecision, 'status' | 'decideBy'>, today: string): boolean {
  return d.status === 'open' && d.decideBy !== null && d.decideBy < today;
}

export interface DecisionCounts {
  /** Open, and the project manager's to make. */
  toMake: number;
  /** Open, and waiting for the sponsor's answer: shown, and never counted as something the project manager must do. */
  withSponsor: number;
  /** Decided, with the day to look back on it come. */
  toLookBack: number;
  /** Those to make that are past their "decide by" date. */
  late: number;
}

/** How many decisions stand where, for the decision log, "Waiting for your decision" and every badge (docs/architecture.md section 3.19). */
export function decisionCounts(decisions: readonly Omit<LoggedDecision, 'id'>[], today: string): DecisionCounts {
  const open = decisions.filter((d) => d.status === 'open');
  const toMake = open.filter((d) => !d.askedOfSponsor);
  return {
    toMake: toMake.length,
    withSponsor: open.length - toMake.length,
    toLookBack: decisions.filter((d) => toLookBackOn(d, today)).length,
    late: toMake.filter((d) => pastDecideBy(d, today)).length,
  };
}

/** Who was asked the questions still waiting for a sponsor's answer: their name when one person was, and none when more than one were. Null when nothing waits. */
export function sponsorAsked(decisions: readonly { status: DecisionState; askedOf: { name: string; me: boolean } | null }[]): { name: string | null; me: boolean } | null {
  const asked = decisions.filter((d) => d.status === 'open').flatMap((d) => d.askedOf ?? []);
  if (asked.length === 0) return null;
  return { name: asked.every((a) => a.name === asked[0]!.name) ? asked[0]!.name : null, me: asked.every((a) => a.me) };
}

/** A row of the Schedule, as much of it as says what the work under a question leads to. */
interface LeadsRow {
  id: string;
  parentId: string | null;
  milestone: boolean;
  /** The day it is held to, when it has one. */
  due: string | null;
}

/**
 * The first milestone with a date that waits for a piece of work, by the Schedule's links: what a decision about the work
 * puts at stake. What waits for a phase waits for all the work in it, and a phase that waits holds back all its own. Of two as near, the one held to the earlier day.
 */
export function leadsTo<T extends LeadsRow>(id: string, rows: readonly T[], links: readonly { predecessorId: string; successorId: string }[]): T | null {
  const byId = new Map(rows.map((r) => [r.id, r]));
  const after = new Map<string, string[]>();
  const inside = new Map<string, string[]>();
  const put = (into: Map<string, string[]>, key: string, value: string) => into.set(key, [...(into.get(key) ?? []), value]);
  for (const l of links) put(after, l.predecessorId, l.successorId);
  for (const r of rows) if (r.parentId) put(inside, r.parentId, r.id);
  const whole = (x: string): string[] => [x, ...(inside.get(x) ?? []).flatMap(whole)];
  const next = (from: string): string[] => {
    const parent = byId.get(from)?.parentId;
    return [...(after.get(from) ?? []), ...(parent ? next(parent) : [])];
  };
  const seen = new Set([id]);
  let near = [id];
  while (near.length) {
    near = [...new Set(near.flatMap(next).flatMap(whole))].filter((x) => !seen.has(x));
    for (const x of near) seen.add(x);
    const dated = near.flatMap((x) => byId.get(x) ?? []).filter((r) => r.milestone && r.due !== null);
    if (dated.length) return dated.reduce((a, b) => (b.due! < a.due! ? b : a));
  }
  return null;
}

/** The log's order: the open ones first, by the day to decide by and then by when they were raised, those with no day last; then the decided ones as they were raised. */
export function decisionsInOrder<T extends Pick<LoggedDecision, 'status' | 'decideBy'> & { raisedOn: string }>(decisions: readonly T[]): T[] {
  const open = decisions.filter((d) => d.status === 'open');
  const none = '9999-12-31';
  open.sort((a, b) => (a.decideBy ?? none).localeCompare(b.decideBy ?? none) || a.raisedOn.localeCompare(b.raisedOn));
  return [...open, ...decisions.filter((d) => d.status !== 'open')];
}

export const DECISION_FILTERS = ['open', 'lookback', 'decided'] as const;
export type DecisionFilter = (typeof DECISION_FILTERS)[number];

/** Whether a decision is in a filter of the log: open, to look back on, or decided, among which those stand that closed by themselves. */
export function inDecisionFilter(d: LoggedDecision, filter: DecisionFilter, today: string): boolean {
  if (filter === 'open') return d.status === 'open';
  if (filter === 'lookback') return toLookBackOn(d, today);
  return d.status !== 'open';
}

/** A dot on the decision log's date line: an open decision at its "decide by" date, a decided one at its look-back date. */
export interface DecisionMark {
  id: string;
  on: string;
  kind: 'decideBy' | 'lookBack';
  /** Decided, drawn filled; open, drawn as a ring. */
  decided: boolean;
  /** An open decision whose "decide by" date has passed: red, with "Late". */
  late: boolean;
}

export function decisionMarks(decisions: readonly LoggedDecision[], today: string): DecisionMark[] {
  const marks: DecisionMark[] = [];
  for (const d of decisions) {
    if (d.status === 'open' && d.decideBy) marks.push({ id: d.id, on: d.decideBy, kind: 'decideBy', decided: false, late: d.decideBy < today });
    else if (d.status === 'decided' && d.lookBackOn) marks.push({ id: d.id, on: d.lookBackOn, kind: 'lookBack', decided: true, late: false });
  }
  return marks.sort((a, b) => (a.on < b.on ? -1 : a.on > b.on ? 1 : a.id < b.id ? -1 : 1));
}

/** What changed since the decision was made, item by item. */
export type DecisionChange =
  | { kind: 'fact'; label: string; state: 'changed' | 'gone' }
  | { kind: 'due'; ruleId: string; from: string; to: string | null }
  | { kind: 'task'; taskId: string; field: 'start' | 'finish' | 'deadline'; from: string | null; to: string | null }
  | { kind: 'taskGone'; taskId: string }
  /** The date the task has today passed after the decision, and the task is not done; with the late or at-risk work that holds it up. */
  | { kind: 'passed'; taskId: string; field: 'finish' | 'deadline'; on: string; heldUpBy: HeldUpBy[] }
  /** Work before the task became late after the decision, and holds it up. */
  | { kind: 'heldUp'; taskId: string; heldUpBy: HeldUpBy[] };

export interface EvidenceNow {
  facts: readonly CurrentFact[];
  /** Each rule's date today, by rule id; a rule missing from the map is stopped or gone. */
  dueDates: ReadonlyMap<string, string>;
  tasks: ReadonlyMap<string, { start: string | null; finish: string | null; deadline: string | null; done: boolean; /** Delivered and waiting for its party: a date it had passes without being missed. */ delivered?: boolean; heldUpBy: readonly HeldUpBy[] }>;
  today: string;
  /** The day it was decided: what had passed by then was known, and is no change. */
  decidedOn: string;
}

/** Compares the evidence kept when the decision was made with the evidence today, and with today itself: a date can pass without being moved. */
export function changesSince(kept: DecisionEvidence, now: EvidenceNow): DecisionChange[] {
  const out: DecisionChange[] = [];
  for (const link of kept.facts) {
    const { state } = resolveFactLink(link, now.facts);
    if (state !== 'current') out.push({ kind: 'fact', label: link.label, state });
  }
  for (const due of kept.dueDates) {
    const to = now.dueDates.get(due.ruleId) ?? null;
    if (to !== due.on) out.push({ kind: 'due', ruleId: due.ruleId, from: due.on, to });
  }
  for (const task of kept.tasks) {
    const current = now.tasks.get(task.id);
    if (!current) {
      out.push({ kind: 'taskGone', taskId: task.id });
      continue;
    }
    for (const field of ['start', 'finish', 'deadline'] as const) {
      if (current[field] !== task[field]) out.push({ kind: 'task', taskId: task.id, field, from: task[field], to: current[field] });
    }
    if (current.done || current.delivered) continue;
    const field = (['finish', 'deadline'] as const).find((f) => current[f] !== null && current[f]! < now.today && current[f]! >= now.decidedOn);
    // Late since the decision: the day it was due came on that day or after.
    const lateSince = current.heldUpBy.filter((h) => h.daysLate > 0 && addCalendarDays(now.today, -h.daysLate) >= now.decidedOn);
    if (field) out.push({ kind: 'passed', taskId: task.id, field, on: current[field]!, heldUpBy: [...current.heldUpBy] });
    else if (lateSince.length > 0) out.push({ kind: 'heldUp', taskId: task.id, heldUpBy: lateSince });
  }
  return out;
}

/** An outcome that drafts a lesson (section 6.7): anything but as expected. */
export function outcomeDraftsLesson(outcome: DecisionOutcome): boolean {
  return outcome !== 'as_expected';
}
