/**
 * The private milestone review (docs/foresight.md section 9; decisions E104 and E105): for the project
 * manager who holds the project when a milestone is done, or its date passes with it not done. Pure:
 * the server gives it records the project manager reads, and it gives the facts the review keeps,
 * frozen.
 *
 * The review names no one but its reader. A fact is a record and its dates: "an at-risk check-in on
 * 4 March 2027", never whose. A record whose own name would name someone (the full name of anyone in the
 * organisation but the reader, the rule the database keeps) is kept with no name (`null`), and shown by
 * its kind and date. It holds lists, never counts: no "3 of 5 caught early", no ratio, no line over time,
 * and no comparison with an earlier review or with anyone else.
 */
import type { WorkCalendar } from './workCalendar';

/** A sign is early when it came at least this many working days before the date or the event. */
export const CAUGHT_EARLY_DAYS = 10;

/** The most a review's own words hold. */
export const OWN_WORDS_MAX = 4000;
/** The most a habit in the project manager's own words holds. */
export const OWN_HABIT_MAX = 200;
/** At most this many habits are offered. */
export const HABITS_OFFERED = 3;

/** The fixed habits, in our own words, each matched to the facts that call for it. */
export const HABIT_KEYS = ['raise_duty_as_risk', 'ask_before_review_ends', 'checkin_two_weeks_before', 'risk_behind_issue', 'decide_slips_early', 'record_outcomes'] as const;
export type HabitKey = (typeof HABIT_KEYS)[number];

export type ReviewOccasion = 'done' | 'passed' | 'closing';

export type ReviewFactKind =
  /** Early: a risk raised before it happened. */
  | 'risk_before'
  /** Early or late: an at-risk or will-miss check-in on a commitment, and what followed. */
  | 'low_checkin'
  /** Early: a Not heard yet line asked about before its date. */
  | 'asked_before'
  /** Late: an issue with no risk before it. */
  | 'issue_no_risk'
  /** Late: a commitment past its due date with no at-risk check-in or ask before it. */
  | 'overdue_no_sign'
  /** Late: a contract date missed. */
  | 'contract_date_missed'
  /** Late: a slip decided within 10 working days of its date. */
  | 'late_slip';

/** One item: a record, its dates, and whether it is another party's. No person, ever. */
export interface ReviewFact {
  /** F1, F2…, numbered across the review, so a suggestion can cite them. */
  id: string;
  kind: ReviewFactKind;
  /** The record's name, or null where it would name someone: then it is shown by its kind and date. */
  record: { kind: 'task' | 'risk' | 'issue' | 'decision'; id: string; name: string | null };
  /** The first sign, when there was one: a risk raised, a check-in, an ask. */
  signOn: string | null;
  /** For a check-in sign: how sure it was. */
  confidence?: 'at_risk' | 'will_miss';
  /** The date or the event the sign was about: due, happened, raised, decided. */
  eventOn: string;
  /** What followed a sign: a decision taken, with its date. */
  followedBy?: { kind: 'decision'; id: string; name: string | null; on: string } | null;
  /** The commitment was owed by, or to, another party. */
  party?: boolean;
}

export interface ReviewDecision {
  id: string;
  /** Null where it would name someone. */
  question: string | null;
  decidedOn: string;
  /** Its look-back date, if it has one. */
  lookBackOn: string | null;
  /** Null when none is recorded, or where it would name someone: `outcomeOn` says which. */
  outcome: string | null;
  outcomeOn: string | null;
}

export interface ReviewFacts {
  /** The milestone's name as it was, or null where it would name someone. */
  milestone: { taskId: string | null; name: string | null; occasion: ReviewOccasion; on: string; /** The date it had. A review prepared before this was kept has none. */ due?: string };
  /** The period covered: since the previous review, or the project's start. */
  from: string;
  to: string;
  early: ReviewFact[];
  late: ReviewFact[];
  decisions: ReviewDecision[];
  /** The habit chosen at the last review, and the facts here that bear on it. */
  lastHabit: { key: HabitKey | null; own: string | null; bearing: string[] } | null;
}

export interface ReviewInput {
  calendar: WorkCalendar;
  milestone: ReviewFacts['milestone'];
  from: string;
  to: string;
  /** At-risk and will-miss check-ins on the project, with no person. */
  lowCheckins: readonly { taskId: string; on: string; confidence: 'at_risk' | 'will_miss' }[];
  /** Commitments, their due dates, and whether done by the end of the period. Names are null where they would name someone. */
  commitments: readonly { taskId: string; name: string | null; due: string; done: boolean; party: boolean; contractDate: boolean }[];
  risks: readonly { id: string; title: string | null; raisedOn: string; happenedOn: string | null }[];
  /** Issues, with the date the earliest risk linked to each was raised, if any. */
  issues: readonly { id: string; title: string | null; raisedOn: string; riskRaisedOn: string | null }[];
  /** The project manager's own decisions. */
  decisions: readonly {
    id: string;
    question: string | null;
    kind: 'general' | 'request' | 'slip';
    taskId: string | null;
    decidedOn: string;
    lookBackOn: string | null;
    outcome: string | null;
    outcomeOn: string | null;
  }[];
  /** Not heard yet lines on commitments asked about. */
  asked: readonly { taskId: string; on: string }[];
  /** The habit chosen at the previous review, if one was. */
  previousHabit: { key: HabitKey | null; own: string | null } | null;
}

const inPeriod = (on: string, from: string, to: string) => on > from && on <= to;

/** Working days from a sign to its date, at least: true when the sign came 10 or more working days before. */
function earlyEnough(signOn: string, eventOn: string, cal: WorkCalendar): boolean {
  const start = cal.isWorkday(eventOn) ? eventOn : cal.previousWorkday(eventOn);
  return signOn <= cal.addWorkdays(start, -CAUGHT_EARLY_DAYS);
}

/** Which habit each kind of fact calls for. */
function habitFor(f: ReviewFact): HabitKey | null {
  switch (f.kind) {
    case 'overdue_no_sign':
      return f.party ? 'raise_duty_as_risk' : 'checkin_two_weeks_before';
    case 'contract_date_missed':
      return 'ask_before_review_ends';
    case 'issue_no_risk':
      return 'risk_behind_issue';
    case 'late_slip':
      return 'decide_slips_early';
    default:
      return null;
  }
}

/** The review's facts, composed from records, naming no one. */
export function composeReview(input: ReviewInput): ReviewFacts {
  const { calendar: cal, from, to } = input;
  const early: Omit<ReviewFact, 'id'>[] = [];
  const late: Omit<ReviewFact, 'id'>[] = [];
  const byTask = new Map(input.commitments.map((c) => [c.taskId, c]));

  // Risks that happened in the period, raised early enough before.
  for (const r of input.risks) {
    if (!r.happenedOn || !inPeriod(r.happenedOn, from, to)) continue;
    const fact = { kind: 'risk_before' as const, record: { kind: 'risk' as const, id: r.id, name: r.title }, signOn: r.raisedOn, eventOn: r.happenedOn };
    if (earlyEnough(r.raisedOn, r.happenedOn, cal)) early.push(fact);
  }

  // Issues raised in the period: early when a linked risk came 10 working days before, late otherwise.
  for (const i of input.issues) {
    if (!inPeriod(i.raisedOn, from, to)) continue;
    if (i.riskRaisedOn && earlyEnough(i.riskRaisedOn, i.raisedOn, cal)) {
      early.push({ kind: 'risk_before', record: { kind: 'issue', id: i.id, name: i.title }, signOn: i.riskRaisedOn, eventOn: i.raisedOn });
    } else {
      late.push({ kind: 'issue_no_risk', record: { kind: 'issue', id: i.id, name: i.title }, signOn: i.riskRaisedOn, eventOn: i.raisedOn });
    }
  }

  // Commitments due in the period: the first sign on each, an at-risk check-in or an ask, and whether it came early.
  for (const c of input.commitments) {
    if (!inPeriod(c.due, from, to)) continue;
    // The first at-risk or will-miss check-in in the period, before the due date or after it: a late one is still the first sign.
    const firstLow = input.lowCheckins.filter((k) => k.taskId === c.taskId && k.on > from && k.on <= to).sort((a, b) => a.on.localeCompare(b.on))[0] ?? null;
    const firstAsk = input.asked.filter((a) => a.taskId === c.taskId && a.on <= c.due).sort((a, b) => a.on.localeCompare(b.on))[0] ?? null;
    const record = { kind: 'task' as const, id: c.taskId, name: c.name };
    const followed = firstLow
      ? (input.decisions
          .filter((d) => d.taskId === c.taskId && d.decidedOn >= firstLow.on && d.decidedOn <= c.due)
          .sort((a, b) => a.decidedOn.localeCompare(b.decidedOn))
          .map((d) => ({ kind: 'decision' as const, id: d.id, name: d.question, on: d.decidedOn }))[0] ?? null)
      : null;
    if (firstLow && earlyEnough(firstLow.on, c.due, cal)) {
      early.push({ kind: 'low_checkin', record, signOn: firstLow.on, confidence: firstLow.confidence, eventOn: c.due, followedBy: followed, party: c.party });
    } else if (firstAsk && earlyEnough(firstAsk.on, c.due, cal)) {
      early.push({ kind: 'asked_before', record, signOn: firstAsk.on, eventOn: c.due, party: c.party });
    } else if (!c.done) {
      if (c.contractDate) late.push({ kind: 'contract_date_missed', record, signOn: firstLow?.on ?? null, eventOn: c.due, party: c.party });
      else if (firstLow) late.push({ kind: 'low_checkin', record, signOn: firstLow.on, confidence: firstLow.confidence, eventOn: c.due, followedBy: followed, party: c.party });
      else late.push({ kind: 'overdue_no_sign', record, signOn: null, eventOn: c.due, party: c.party });
    }
  }

  // Slips decided within 10 working days of the date they moved.
  for (const d of input.decisions) {
    if (d.kind !== 'slip' || !d.taskId || !inPeriod(d.decidedOn, from, to)) continue;
    const c = byTask.get(d.taskId);
    if (c && !earlyEnough(d.decidedOn, c.due, cal)) late.push({ kind: 'late_slip', record: { kind: 'decision', id: d.id, name: d.question }, signOn: d.decidedOn, eventOn: c.due });
  }

  const byDate = (a: Omit<ReviewFact, 'id'>, b: Omit<ReviewFact, 'id'>) => a.eventOn.localeCompare(b.eventOn) || (a.record.name ?? '').localeCompare(b.record.name ?? '');
  let n = 0;
  const number = (f: Omit<ReviewFact, 'id'>): ReviewFact => ({ id: `F${++n}`, ...f });
  const earlyFacts = early.sort(byDate).map(number);
  const lateFacts = late.sort(byDate).map(number);
  const decisions = input.decisions
    .filter((d) => inPeriod(d.decidedOn, from, to))
    .sort((a, b) => a.decidedOn.localeCompare(b.decidedOn))
    .map((d): ReviewDecision => ({ id: d.id, question: d.question, decidedOn: d.decidedOn, lookBackOn: d.lookBackOn, outcome: d.outcome, outcomeOn: d.outcomeOn }));

  const facts: ReviewFacts = { milestone: input.milestone, from, to, early: earlyFacts, late: lateFacts, decisions, lastHabit: null };
  if (input.previousHabit) {
    const key = input.previousHabit.key;
    facts.lastHabit = {
      key,
      own: input.previousHabit.own,
      bearing: key ? [...earlyFacts, ...lateFacts].filter((f) => habitFor(f) === key).map((f) => f.id) : [],
    };
  }
  return facts;
}

/** Up to three habits from the fixed list, matched to the review's facts, in the list's order. */
export function habitsFor(facts: ReviewFacts): HabitKey[] {
  const wanted = new Set<HabitKey>();
  for (const f of facts.late) {
    const h = habitFor(f);
    if (h) wanted.add(h);
  }
  if (facts.decisions.some((d) => d.outcomeOn === null && d.lookBackOn !== null && d.lookBackOn <= facts.to)) wanted.add('record_outcomes');
  return HABIT_KEYS.filter((k) => wanted.has(k)).slice(0, HABITS_OFFERED);
}

/**
 * The records of the review that call for a habit of the fixed list, numbered as numberedFacts numbers
 * them, so the review shows each habit offered with the facts it is drawn from: what was caught late
 * that calls for it, and for "Record each decision's outcome" the decisions past their look-back date
 * with no outcome yet. A record counts once, however many of its facts call for the habit.
 */
export function habitRecords(facts: ReviewFacts, key: HabitKey): NumberedFact[] {
  const seen = new Set<string>();
  return numberedFacts(facts).filter((f) => {
    const wanted =
      f.section === 'late'
        ? habitFor(f.fact) === key
        : f.section === 'decision' && key === 'record_outcomes' && f.decision.outcomeOn === null && f.decision.lookBackOn !== null && f.decision.lookBackOn <= facts.to;
    const id = f.section === 'decision' ? f.decision.id : f.section === 'late' ? `${f.fact.record.kind}:${f.fact.record.id}` : '';
    if (!wanted || seen.has(id)) return false;
    seen.add(id);
    return true;
  });
}

/** "Suggest a habit" is offered only when the review has something caught late or a decision to look back on. */
export function suggestionOffered(facts: ReviewFacts): boolean {
  return facts.late.length > 0 || facts.decisions.length > 0;
}

/** A fact as "Suggest a habit" cites it: caught early or late, or a decision of the period, numbered F1… */
export type NumberedFact =
  | { ref: string; section: 'early' | 'late'; name: string | null; fact: ReviewFact }
  | { ref: string; section: 'decision'; name: string | null; decision: ReviewDecision };

/**
 * Every fact of the review, numbered for a suggestion to cite: what was caught early and late keeps
 * its own number, and the decisions follow on. Nothing else of the review is a fact: not the habit
 * chosen last time, and never the project manager's own words.
 */
export function numberedFacts(facts: ReviewFacts): NumberedFact[] {
  const out: NumberedFact[] = [
    ...facts.early.map((f) => ({ ref: f.id, section: 'early' as const, name: f.record.name, fact: f })),
    ...facts.late.map((f) => ({ ref: f.id, section: 'late' as const, name: f.record.name, fact: f })),
  ];
  let n = out.reduce((max, f) => Math.max(max, Number(f.ref.slice(1)) || 0), 0);
  for (const d of facts.decisions) out.push({ ref: `F${++n}`, section: 'decision', name: d.question, decision: d });
  return out;
}

/**
 * Deputy's suggested habit, kept on the review for its holder alone (section 9.3; E105): waiting while
 * the job runs, done with the habit that passed code's checks, dropped when none did, failed when the
 * job stopped. It holds the habit's words and the facts it cites, never the review's own words.
 */
export interface HabitSuggestion {
  state: 'waiting' | 'done' | 'dropped' | 'failed';
  language: 'en' | 'ar';
  /** The project's day it was asked for. */
  askedOn: string;
  jobId: string;
  habit?: string;
  reasoning?: string;
  /** The facts it cites, by their numbers (numberedFacts). */
  facts?: string[];
  /** The habit of the fixed list it is, or is closest to. */
  fixed?: HabitKey | null;
  /** Written by hand for tests and the demo, not by Deputy. */
  handWritten?: boolean;
  /** Its row in What Deputy did, read by its holder alone. */
  actionId?: string | null;
}

/** A milestone of the plan, as a review looks at it. */
export interface ReviewMilestone {
  taskId: string;
  name: string;
  done: boolean;
  doneOn: string | null;
  delivered?: boolean;
  dateOn: string;
}

/** The milestone whose review is the next to come: the first still ahead, neither done nor waiting for its party. */
export function nextReviewed<M extends ReviewMilestone>(milestones: readonly M[], today: string): M | null {
  return milestones.filter((m) => !m.done && !m.delivered && m.dateOn >= today).sort((a, b) => a.dateOn.localeCompare(b.dateOn))[0] ?? null;
}

/** A milestone that calls for a review: the day it was done, or the date it passed, and the date it had. */
export interface ReviewDue {
  taskId: string;
  name: string;
  occasion: 'done' | 'passed';
  on: string;
  due: string;
}

/**
 * The milestones that call for a review now, for the project manager. The first time, only the most
 * recent milestone done and the most recent past its date, neither done nor delivered (E168); after that, each one done or
 * passed since the earliest already prepared. `made` lists the milestones and occasions already
 * prepared for this person, deleted reviews included, so a deleted review is not made again.
 */
export function reviewsDue(input: {
  today: string;
  milestones: readonly ReviewMilestone[];
  made: readonly { taskId: string | null; occasion: ReviewOccasion; on: string }[];
}): ReviewDue[] {
  const candidates: ReviewDue[] = [];
  for (const m of input.milestones) {
    if (m.done && m.doneOn && m.doneOn <= input.today) candidates.push({ taskId: m.taskId, name: m.name, occasion: 'done', on: m.doneOn, due: m.dateOn });
    else if (!m.done && !m.delivered && m.dateOn < input.today) candidates.push({ taskId: m.taskId, name: m.name, occasion: 'passed', on: m.dateOn, due: m.dateOn });
  }
  const latest = (o: 'done' | 'passed') => candidates.filter((c) => c.occasion === o).sort((a, b) => b.on.localeCompare(a.on))[0];
  if (input.made.length === 0) return [latest('done'), latest('passed')].filter((c): c is NonNullable<typeof c> => !!c).sort((a, b) => a.on.localeCompare(b.on));
  const since = input.made.map((m) => m.on).sort()[0]!;
  const already = new Set(input.made.map((m) => `${m.taskId}|${m.occasion}`));
  return candidates.filter((c) => c.on >= since && !already.has(`${c.taskId}|${c.occasion}`)).sort((a, b) => a.on.localeCompare(b.on));
}

/** A habit's words checked: one sentence or two, at most 200 characters, not empty. */
export function validOwnHabit(text: string): boolean {
  const t = text.trim();
  return t.length > 0 && t.length <= OWN_HABIT_MAX;
}
