/**
 * Not heard yet, the silence radar (docs/foresight.md section 8; decisions E100 to E103): the records
 * the project expected word on by now and has not had. Pure: the server gives it the facts
 * `app.not_heard` returns, with the dates the Schedule's engine and the contract calendar work out, and
 * the project's calendar.
 *
 * It is about records, never people. A line names a record and the date of the last word on it; it
 * holds no person's id or name, and nothing here counts, sorts, filters or groups by person: a commitment
 * shows whoever owns it, the project manager included. The thresholds are first versions (E101), counted
 * in working days on the project's own calendar, all the same way: a silence of N working days or more
 * (the last word on or before the day N working days back), and a date due within N working days.
 */
import { canBeAsked } from './commitments';
import type { WorkCalendar } from './workCalendar';

export const NOT_HEARD_KINDS = ['commitment', 'party', 'review', 'reply', 'dependency', 'duty', 'risk'] as const;
export type NotHeardKind = (typeof NOT_HEARD_KINDS)[number];

export const NOT_HEARD_ANSWERS = ['asked', 'heard', 'not_needed'] as const;
export type NotHeardAnswer = (typeof NOT_HEARD_ANSWERS)[number];

/** How word came. */
export type HeardHow = 'phone' | 'message' | 'meeting';

/** The first thresholds of E101, in working days. */
export const NOT_HEARD_THRESHOLDS = {
  /** A commitment shows when due within this many working days, or overdue… */
  commitmentDueWithin: 15,
  /** …and its owners' last check-in is this many working days old or more. */
  commitmentSilentFor: 10,
  /** A party shows when it owes work due within this many working days… */
  partyOwesWithin: 15,
  /** …and nothing has been recorded from it for this many working days. */
  partySilentFor: 15,
  /** A review period shows when it ends within this many working days. */
  reviewEndsWithin: 3,
  /** A reply is awaited this many working days after it was sent. */
  replyAfter: 10,
  /** A dependency shows when needed within this many working days, or past… */
  dependencyNeededWithin: 10,
  /** …and nothing has been recorded on it for this many working days, or since it was raised. */
  dependencySilentFor: 15,
  /** A risk shows when its review date is this many working days past or more. */
  riskPastReview: 5,
  /** An ask and "We heard" quiet a line for this many working days. */
  quietFor: 10,
} as const;

/** At most this many lines on Today, the soonest needed first. */
export const NOT_HEARD_ON_TODAY = 3;

export interface OwnerFact {
  personId: string;
  ourSide: boolean;
  hasAccount: boolean;
}

export interface NotHeardInput {
  today: string;
  calendar: WorkCalendar;
  /** The person reading, a manager: an ask for word never goes to them. Their own commitments show as anyone's. */
  readerPersonId: string | null;
  /** Unfinished commitments: their due date and start from the Schedule, their owners and last check-in from `app.not_heard`. */
  commitments: readonly {
    taskId: string;
    name: string;
    due: string;
    start: string;
    /** The party outside our organisation that owns it, if any. */
    partyId: string | null;
    owners: readonly OwnerFact[];
    lastCheckin: string | null;
    /** Held up by late work before it (`isHeldUp`, trouble.ts): it cannot start, so no word on it is expected yet. */
    heldUp: boolean;
    /** Delivered and waiting for its party (`isDelivered`, trouble.ts): no word is expected from its owner any more. */
    delivered?: boolean;
  }[];
  /** Parties outside our organisation and the last word recorded from each. */
  parties: readonly { id: string; name: string; lastWord: string | null }[];
  /** Deliveries with a party for review. */
  reviews: readonly {
    id: string;
    taskId: string;
    taskName: string;
    partyId: string;
    partyName: string;
    reviewDue: string;
    silenceAccepts: boolean;
    silenceClause: string | null;
  }[];
  /** Documents sent that ask for an answer, and questions put to the sponsor. */
  replies: readonly {
    id: string;
    documentKind: 'payment_request' | 'change_request' | 'question';
    title: string;
    sequence: number | null;
    partyId: string | null;
    sentOn: string;
    dueOn: string | null;
  }[];
  dependencies: readonly { id: string; title: string; neededBy: string | null; raisedOn: string; lastReviewedOn: string | null; ownerPartyId: string | null }[];
  /** Contract duties another party owes us, past their date with nothing recorded as done. */
  duties: readonly { ruleId: string; label: string; on: string; clause: string | null; partyId: string | null }[];
  risks: readonly { id: string; title: string; reviewOn: string | null; lastReviewedOn: string | null }[];
  /** Every answer given, in the order given. */
  answers: readonly {
    lineKey: string;
    answer: NotHeardAnswer;
    note: string | null;
    /** Of "We heard": how the word came, and the day it came; null in an answer kept before either was asked. */
    how: HeardHow | null;
    heardOn: string | null;
    answeredOn: string;
    quietUntil: string | null;
    recordOn: string | null;
    outgoingId: string | null;
    outgoingStatus: 'draft' | 'approved' | 'sent' | 'cancelled' | null;
    sentOn: string | null;
  }[];
}

/** Where a line stands after an ask: asked on a date, or a message prepared and not yet sent. */
export type NotHeardAsked = { on: string } | { prepared: string };

export interface NotHeardLine {
  key: string;
  kind: NotHeardKind;
  recordId: string;
  /** The task it opens: the commitment itself, or the work under review. */
  taskId: string | null;
  /** The record's name or title, as the record holds it. */
  name: string;
  /** When word is needed: the due date, the review's end, the date needed. Lines are ordered by it. */
  neededOn: string;
  /** The date of the last word on the record, or that a manager heard, or null when there is none. */
  lastWordOn: string | null;
  /** What a manager last wrote down as heard on it: the day, how it came and what was said. */
  heard: { on: string; how: HeardHow | null; note: string | null } | null;
  /** The party line this line sits under, if any. */
  parentKey: string | null;
  /** The party the record concerns, named as the record holds it. */
  party: { id: string; name: string } | null;
  /** A commitment's due date, a review's end, a document sent. */
  due: string | null;
  sentOn: string | null;
  clause: string | null;
  silenceAccepts: boolean;
  documentKind: 'payment_request' | 'change_request' | 'question' | null;
  sequence: number | null;
  asked: NotHeardAsked | null;
  /** The message to the party, while an ask by message stands, so it can be opened, approved and marked sent. */
  messageId: string | null;
  /**
   * How "Ask for word" reaches the record: a message to its party, when that is a client or vendor with a
   * name; else a note to its owners on our side with an account, other than the reader; else not at all.
   */
  ask: 'owner' | 'party' | null;
}

export interface NotHeardResult {
  lines: NotHeardLine[];
}

export const notHeardKey = (kind: NotHeardKind, id: string, on?: string): string => (on ? `${kind}:${id}:${on}` : `${kind}:${id}`);

/** The answer in force on a line: the latest one. */
function latestAnswers(answers: NotHeardInput['answers']): Map<string, NotHeardInput['answers'][number]> {
  const out = new Map<string, NotHeardInput['answers'][number]>();
  for (const a of answers) out.set(a.lineKey, a);
  return out;
}

/** The day word came, of an answer "We heard": the day it was recorded, where nobody gave another. */
const heardOn = (a: NotHeardInput['answers'][number]): string => a.heardOn ?? a.answeredOn;

/** The last day anything was recorded from a party: on its work, or that the manager heard from it. Null when nothing was. */
export function lastWordFrom(input: Pick<NotHeardInput, 'parties' | 'answers'>, partyId: string): string | null {
  const heard = input.answers.filter((a) => a.answer === 'heard' && a.lineKey === notHeardKey('party', partyId)).map(heardOn);
  return [input.parties.find((p) => p.id === partyId)?.lastWord ?? null, ...heard].filter((d): d is string => d !== null).sort().at(-1) ?? null;
}

/** The lines, the soonest needed first; a party's lines follow its own. */
export function notHeardLines(input: NotHeardInput): NotHeardResult {
  const T = NOT_HEARD_THRESHOLDS;
  const { today, calendar: cal } = input;
  const ago = (n: number) => cal.addWorkdays(cal.isWorkday(today) ? today : cal.previousWorkday(today), -n);
  const ahead = (n: number) => cal.addWorkdays(cal.isWorkday(today) ? today : cal.previousWorkday(today), n);
  const partyName = new Map(input.parties.map((p) => [p.id, p.name]));
  // A party a message can go to: a client or vendor with a name. A sponsor or partner owning work is not one.
  const named = (id: string | null): { id: string; name: string } | null => (id && partyName.get(id) ? { id, name: partyName.get(id)! } : null);
  const answers = latestAnswers(input.answers);
  const heard = latestAnswers(input.answers.filter((a) => a.answer === 'heard'));
  const raw: Omit<NotHeardLine, 'asked' | 'heard' | 'parentKey' | 'messageId'>[] = [];
  const blank = { taskId: null, party: null, due: null, sentOn: null, clause: null, silenceAccepts: false, documentKind: null, sequence: null } as const;

  // Commitments: due soon or overdue, the owners' last check-in 10 working days old or more, or none since it
  // started. Work held up by something late cannot start: its owner is asked nothing, and its party owes it to no one yet.
  // Nor is an owner asked of what they have delivered.
  const dueSoon = ahead(T.commitmentDueWithin);
  const silentCommitment = ago(T.commitmentSilentFor);
  const owedSoon = new Map<string, string>();
  const expected = input.commitments.filter((c) => !c.heldUp && !c.delivered);
  for (const c of expected) {
    if (c.due > ahead(T.partyOwesWithin) || !c.partyId) continue;
    const was = owedSoon.get(c.partyId);
    if (!was || c.due < was) owedSoon.set(c.partyId, c.due);
  }
  for (const c of expected) {
    if (c.due > dueSoon) continue;
    const lastWord = c.lastCheckin ?? (c.start <= today ? c.start : null);
    if (lastWord === null || lastWord > silentCommitment) continue;
    const ours = c.owners.filter((o) => canBeAsked({ ours: o.ourSide, account: o.hasAccount }) && o.personId !== input.readerPersonId);
    const party = named(c.partyId);
    raw.push({
      ...blank,
      key: notHeardKey('commitment', c.taskId),
      kind: 'commitment',
      recordId: c.taskId,
      taskId: c.taskId,
      name: c.name,
      neededOn: c.due,
      lastWordOn: c.lastCheckin,
      party,
      due: c.due,
      ask: party ? 'party' : ours.length > 0 ? 'owner' : null,
    });
  }

  // Parties owing work soon with nothing recorded from any of their people for 15 working days or more.
  const silentParty = ago(T.partySilentFor);
  for (const p of input.parties) {
    const owed = owedSoon.get(p.id);
    if (!owed) continue;
    if (p.lastWord !== null && p.lastWord > silentParty) continue;
    raw.push({ ...blank, key: notHeardKey('party', p.id), kind: 'party', recordId: p.id, name: p.name, neededOn: owed, lastWordOn: lastWordFrom(input, p.id), party: { id: p.id, name: p.name }, ask: 'party' });
  }

  // Review periods ending within 3 working days with no acceptance or defect list.
  const reviewSoon = ahead(T.reviewEndsWithin);
  for (const r of input.reviews) {
    if (r.reviewDue > reviewSoon) continue;
    raw.push({
      ...blank,
      key: notHeardKey('review', r.id),
      kind: 'review',
      recordId: r.id,
      taskId: r.taskId,
      name: r.taskName,
      neededOn: r.reviewDue,
      lastWordOn: null,
      party: { id: r.partyId, name: r.partyName },
      due: r.reviewDue,
      clause: r.silenceAccepts ? r.silenceClause : null,
      silenceAccepts: r.silenceAccepts && r.silenceClause !== null,
      ask: 'party',
    });
  }

  // Replies awaited 10 working days after sending, or past the days to pay.
  for (const d of input.replies) {
    const awaited = cal.addWorkdays(cal.isWorkday(d.sentOn) ? d.sentOn : cal.nextWorkday(d.sentOn), T.replyAfter);
    const late = d.dueOn !== null && d.dueOn < today;
    if (awaited > today && !late) continue;
    raw.push({
      ...blank,
      key: notHeardKey('reply', d.id),
      kind: 'reply',
      recordId: d.id,
      name: d.title,
      neededOn: d.dueOn !== null && d.dueOn < awaited ? d.dueOn : awaited,
      lastWordOn: d.sentOn,
      party: named(d.partyId),
      due: d.dueOn,
      sentOn: d.sentOn,
      documentKind: d.documentKind,
      sequence: d.sequence,
      ask: named(d.partyId) ? 'party' : null,
    });
  }

  // Dependencies needed within 10 working days or past, with nothing for 15 working days or more, or since raised.
  const neededSoon = ahead(T.dependencyNeededWithin);
  const silentDependency = ago(T.dependencySilentFor);
  for (const d of input.dependencies) {
    if (!d.neededBy || d.neededBy > neededSoon) continue;
    if (d.lastReviewedOn !== null && d.lastReviewedOn > silentDependency) continue;
    // Raised today, it has had no time to go quiet: "nothing recorded since" never names today.
    if (d.lastReviewedOn === null && d.raisedOn >= today) continue;
    raw.push({
      ...blank,
      key: notHeardKey('dependency', d.id),
      kind: 'dependency',
      recordId: d.id,
      name: d.title,
      neededOn: d.neededBy,
      lastWordOn: d.lastReviewedOn ?? d.raisedOn,
      party: named(d.ownerPartyId),
      due: d.neededBy,
      ask: named(d.ownerPartyId) ? 'party' : null,
    });
  }

  // Contract duties another party owes us, past their date with nothing recorded as done.
  for (const d of input.duties) {
    if (d.on >= today) continue;
    raw.push({
      ...blank,
      key: notHeardKey('duty', d.ruleId, d.on),
      kind: 'duty',
      recordId: d.ruleId,
      name: d.label,
      neededOn: d.on,
      lastWordOn: null,
      party: named(d.partyId),
      due: d.on,
      clause: d.clause,
      ask: named(d.partyId) ? 'party' : null,
    });
  }

  // Risks 5 working days or more past their review date, with no review since.
  const pastReview = ago(T.riskPastReview);
  for (const r of input.risks) {
    if (!r.reviewOn || r.reviewOn > pastReview) continue;
    if (r.lastReviewedOn !== null && r.lastReviewedOn >= r.reviewOn) continue;
    raw.push({ ...blank, key: notHeardKey('risk', r.id), kind: 'risk', recordId: r.id, name: r.title, neededOn: r.reviewOn, lastWordOn: r.lastReviewedOn, due: r.reviewOn, ask: null });
  }

  // Answers: "We heard" quiets a line for 10 working days; "Not needed" closes it until its date
  // changes; an ask marks it until word comes or 10 working days pass. A cancelled message asked nothing.
  const lines: NotHeardLine[] = [];
  for (const l of raw) {
    const a = answers.get(l.key);
    let asked: NotHeardAsked | null = null;
    let messageId: string | null = null;
    if (a?.answer === 'heard' && a.quietUntil !== null && a.quietUntil >= today) continue;
    if (a?.answer === 'not_needed' && a.recordOn === l.neededOn) continue;
    if (a?.answer === 'asked' && a.quietUntil !== null && a.quietUntil >= today && a.outgoingStatus !== 'cancelled') {
      asked = a.outgoingId === null ? { on: a.answeredOn } : a.outgoingStatus === 'sent' && a.sentOn ? { on: a.sentOn } : { prepared: a.answeredOn };
      messageId = a.outgoingId;
    }
    const said = heard.get(l.key);
    const on = said ? heardOn(said) : null;
    const lastWordOn = [l.lastWordOn, on].filter((day): day is string => day !== null).sort().at(-1) ?? null;
    lines.push({ ...l, lastWordOn, heard: said ? { on: on!, how: said.how, note: said.note } : null, asked, messageId, parentKey: null });
  }

  // A party's lines sit under its own line, when it has one; the rest stand alone.
  const partyLines = new Set(lines.filter((l) => l.kind === 'party').map((l) => l.recordId));
  for (const l of lines) {
    if (l.kind !== 'party' && l.party && partyLines.has(l.party.id)) l.parentKey = notHeardKey('party', l.party.id);
  }
  const byNeeded = (a: NotHeardLine, b: NotHeardLine) => a.neededOn.localeCompare(b.neededOn) || a.name.localeCompare(b.name) || a.key.localeCompare(b.key);
  const top = lines.filter((l) => l.parentKey === null).sort(byNeeded);
  const ordered: NotHeardLine[] = [];
  for (const l of top) {
    ordered.push(l);
    if (l.kind === 'party') ordered.push(...lines.filter((c) => c.parentKey === l.key).sort(byNeeded));
  }
  return { lines: ordered };
}

/** Something others still owe us, on its day: nothing about it is overdue, and no word is asked for yet. */
export interface ExpectedNext {
  kind: 'dependency' | 'commitment' | 'review';
  recordId: string;
  name: string;
  on: string;
  /** The party it is expected from, where that is known. */
  party: string | null;
}

/** At most this many things are said to come next. */
export const EXPECTED_NEXT = 2;

/**
 * What others owe us next, the soonest first: dependencies, another party's work and deliveries under review, from today on
 * and not on a line already. Work held up by something late is left out, because its own date can't hold.
 */
export function expectedNext(input: Pick<NotHeardInput, 'today' | 'parties' | 'dependencies' | 'commitments' | 'reviews'>, lines: readonly Pick<NotHeardLine, 'recordId'>[]): ExpectedNext[] {
  const party = new Map(input.parties.map((p) => [p.id, p.name]));
  const nameOf = (id: string | null) => (id && party.get(id)) || null;
  const listed = new Set(lines.map((l) => l.recordId));
  const all: ExpectedNext[] = [
    ...input.dependencies.flatMap((d) => (d.neededBy ? [{ kind: 'dependency' as const, recordId: d.id, name: d.title, on: d.neededBy, party: nameOf(d.ownerPartyId) }] : [])),
    ...input.commitments.flatMap((c) => (c.partyId && !c.heldUp && !c.delivered ? [{ kind: 'commitment' as const, recordId: c.taskId, name: c.name, on: c.due, party: nameOf(c.partyId) }] : [])),
    ...input.reviews.map((r) => ({ kind: 'review' as const, recordId: r.id, name: r.taskName, on: r.reviewDue, party: r.partyName })),
  ];
  return all
    .filter((e) => e.on >= input.today && !listed.has(e.recordId))
    .sort((a, b) => a.on.localeCompare(b.on) || a.name.localeCompare(b.name) || a.recordId.localeCompare(b.recordId))
    .slice(0, EXPECTED_NEXT);
}

/** The lines an answer settles: the line itself, and beneath a party's own line everything it stands for. */
export function notHeardGroup(result: NotHeardResult, key: string): NotHeardLine[] {
  return result.lines.filter((l) => l.key === key || l.parentKey === key);
}

type Placed = Pick<NotHeardLine, 'parentKey'>;

/** The lines standing alone, a party's own among them: a party's records sit beneath its line and are not counted again. */
export function notHeardAlone<L extends Placed>(lines: readonly L[]): L[] {
  return lines.filter((l) => l.parentKey === null);
}

/** How many things are waiting for word, as the page's sentence, Today's card and All my projects say it. */
export const notHeardCount = (lines: readonly Placed[]): number => notHeardAlone(lines).length;

/** Today's lines: at most three, the soonest needed, standing alone or a party's own line. */
export function notHeardOnToday<L extends Placed>(lines: readonly L[]): L[] {
  return notHeardAlone(lines).slice(0, NOT_HEARD_ON_TODAY);
}

/** How many more the page holds than Today shows. */
export const notHeardMoreThanToday = (lines: readonly Placed[]): number => notHeardCount(lines) - notHeardOnToday(lines).length;

/** The records a message to a party names: the line itself, or a party line's records beneath it. */
export function notHeardMessageRecords(result: NotHeardResult, key: string): NotHeardLine[] {
  const line = result.lines.find((l) => l.key === key);
  if (!line) return [];
  if (line.kind !== 'party') return [line];
  const under = result.lines.filter((l) => l.parentKey === key);
  return under.length > 0 ? under : [line];
}
