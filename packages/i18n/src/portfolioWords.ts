/**
 * The portfolio's sentences (docs/closure-and-portfolio.md sections 3.2 and 6), composed from the
 * counts and dates packages/domain/src/portfolio.ts works out. They count projects, commitments,
 * entries and decisions; the one person they ever name is the project manager, as who to ask.
 */
import { detachWaw } from './arabicJoin';
import { benefitsStatesSentence, type BenefitStateForWords } from './benefitWords';
import { deliveredText } from './finishWords';
import { formatDate, formatNumber, interpolate, intlTag, pluralise, type Locale } from './format';
import { finishedSentence, projectStatusWord, type ProjectStatusWord } from './reportingWords';
import { en } from './messages/en';
import { ar } from './messages/ar';

const words = (locale: Locale) => (locale === 'ar' ? ar : en).portfolio;
const longDate = (locale: Locale, date: string) => formatDate(locale, date, 'long');
const shortDate = (locale: Locale, date: string) => formatDate(locale, date, 'medium');
const ar_ = (locale: Locale, text: string) => (locale === 'ar' ? detachWaw(text) : text);

type Status = ProjectStatusWord;

/** Parts of a sentence, each a fact of its own, in one line; null with none. */
function joined(locale: Locale, parts: readonly (string | null)[]): string | null {
  const kept = parts.filter((p): p is string => p !== null);
  return kept.length === 0 ? null : kept.reduce((before, part) => interpolate(words(locale).sentence.next, { before, part }));
}

/** "1 likely to finish after its contract date; 1 finished after it": each fact with its own number, never one sum. Null with none. */
function afterContract(locale: Locale, c: { likelyAfter: number; deliveredAfter?: number; finishedAfter: number }): string | null {
  const w = words(locale).sentence;
  const delivered = c.deliveredAfter ?? 0;
  return joined(locale, [
    c.likelyAfter > 0 ? pluralise(locale, w.likelyAfter, c.likelyAfter) : null,
    delivered > 0 ? pluralise(locale, c.likelyAfter > 0 ? w.deliveredAfterIt : w.deliveredAfter, delivered) : null,
    c.finishedAfter > 0 ? pluralise(locale, c.likelyAfter + delivered > 0 ? w.finishedAfterIt : w.finishedAfter, c.finishedAfter) : null,
  ]);
}

/**
 * Organisation → Projects' sentence: "3 projects: 1 at risk; 1 likely to finish after its contract
 * date; 1 finished after it.", each part with none left out; "3 projects, all on track." with nothing
 * flagged. Projects with no status yet are said to have none, and nothing else is claimed of them.
 */
export function portfolioSentence(
  locale: Locale,
  c: { n: number; off: number; risk: number; noStatus: number; likelyAfter: number; deliveredAfter?: number; finishedAfter: number; allOnTrack: boolean; allFinished?: boolean },
): string {
  const w = words(locale).sentence;
  const projects = pluralise(locale, w.projects, c.n);
  const parts = [c.off > 0 ? pluralise(locale, w.offTrack, c.off) : null, c.risk > 0 ? pluralise(locale, w.atRisk, c.risk) : null].filter((p): p is string => p !== null);
  const flags = parts.length === 2 ? interpolate(w.both, { off: parts[0]!, risk: parts[1]! }) : (parts[0] ?? null);
  const after = afterContract(locale, c);
  const noStatus = c.noStatus > 0 ? pluralise(locale, w.noStatus, c.noStatus) : null;
  if (flags || after) return ar_(locale, interpolate(w.parts, { projects, parts: joined(locale, [flags, after, noStatus])! }));
  if (noStatus) {
    const known = c.n - c.noStatus;
    return ar_(locale, interpolate(w.parts, { projects, parts: joined(locale, [known > 0 ? pluralise(locale, w.noneFlaggedOf, known) : null, noStatus])! }));
  }
  if (c.allFinished) return pluralise(locale, w.allFinished, c.n, { projects });
  return c.allOnTrack ? pluralise(locale, w.allOnTrack, c.n, { projects }) : interpolate(w.noneFlagged, { projects });
}

/** "Showing 2 of 3 projects.", while a filter is set. */
export function filteredLine(locale: Locale, shown: number, total: number): string {
  return pluralise(locale, words(locale).sentence.filtered, shown, { total: formatNumber(locale, total) });
}

/** The counts the visual's title reads (packages/domain `portfolioCounts`), the same ones as the page's sentence. */
export interface FinishCounts {
  likelyAfter: number;
  finishedAfter: number;
  likelyBy: number;
  /** Delivered and waiting for its party (E168): after its contract date, and by it. */
  deliveredAfter?: number;
  deliveredBy?: number;
  finishedBy: number;
  unknown: number;
  tooEarly: number;
  noContract: number;
  noManager: number;
}

/**
 * The visual's title: "1 likely to finish after its contract date; 1 finished after it.", in the
 * sentence's own words and numbers. "Every project…" only when each one has a finish to compare;
 * otherwise it speaks for those that have, and says how many have not and why.
 */
export function finishTitle(locale: Locale, c: FinishCounts): string {
  const w = words(locale).finish;
  const after = afterContract(locale, c);
  const delivered = c.deliveredBy ?? 0;
  if (!after && c.unknown === 0 && delivered === 0) return c.finishedBy === 0 ? w.allBy : c.likelyBy === 0 ? w.allFinishedBy : w.allEitherBy;
  const some = (message: (typeof w)['likelyBy'], count: number) => (count > 0 ? pluralise(locale, message, count) : null);
  const by = after ? [after] : [some(w.likelyBy, c.likelyBy), some(w.deliveredBy, delivered), some(w.finishedBy, c.finishedBy)];
  const parts = joined(locale, [...by, some(w.unknownEarly, c.tooEarly), some(w.unknownContract, c.noContract), some(w.unknownManager, c.noManager)]);
  return ar_(locale, interpolate(w.title, { parts: parts! }));
}

/** A row's finish as the visual and the phone's card say it, with the forms' parts kept apart for a renderer that colours the late one. */
export interface FinishRowWords {
  /** "Likely 8 Dec 2027", "Delivered on 10 Mar 2027, waiting for the client", "Finished 28 Oct 2026", or "Too early to forecast." */
  finish: string;
  /** "contract 31 Aug 2027", or "No contract date". */
  contract: string;
  /** "After its contract date", when the finish falls after it. */
  after: string | null;
  /** All of it in one line: "Likely 8 Dec 2027 · contract 31 Aug 2027 · After its contract date". */
  line: string;
}

/** What a row's finish reads: its dates, and the day its key date's milestone was delivered while that waits for its party. */
interface FinishRow {
  contract: string | null;
  likely: string | null;
  doneOn: string | null;
  deliveredOn?: string | null;
  deliveredTo?: 'client' | 'party' | null;
}

/** Once done, the done day stands whatever the likely date says, and while it waits for its party the day it was delivered, as the status rule reads them (E144 and E168; packages/domain `portfolioFinish`). */
export function finishRowWords(locale: Locale, r: FinishRow): FinishRowWords {
  const w = words(locale).finish;
  const delivered = r.doneOn ? null : r.deliveredOn;
  const finish = r.doneOn ? interpolate(w.done, { date: shortDate(locale, r.doneOn) }) : delivered ? deliveredText(locale, { on: delivered, daysAfter: null, to: r.deliveredTo }, { length: 'medium' }) : r.likely ? interpolate(w.likely, { date: shortDate(locale, r.likely) }) : w.tooEarly;
  const contract = r.contract ? interpolate(w.contract, { date: shortDate(locale, r.contract) }) : w.noContract;
  const at = r.doneOn ?? delivered ?? r.likely;
  const after = r.contract && at && at > r.contract ? w.after : null;
  return { finish, contract, after, line: [finish.replace(/\.$/, ''), contract, ...(after ? [after] : [])].join(' · ') };
}

/**
 * A project's page opens with its status and its finish against its contract date: "At risk since 8
 * March 2027. Likely to finish on 8 December 2027, after its contract date, 31 August 2027." A finished
 * project says its finish as every screen does, "Finished on 28 October 2026, 28 days after its contract
 * date, 30 September 2026.", after its status only when a reason still counts. `status` is the status as
 * shown (packages/domain `shownStatus`); `doneDays` the calendar days from the contract date to `doneOn`. One
 * delivered and waiting says that in place of when it is likely to finish, `deliveredDays` after its contract date.
 */
export function projectSentence(locale: Locale, p: FinishRow & { status: Status | null; since: string | null; doneDays?: number | null; deliveredDays?: number | null }): string {
  const w = words(locale).project.sentence;
  if (p.doneOn) {
    const finished = finishedSentence(locale, { case: 'finished', key: null, contract: p.contract ? { date: p.contract, source: null } : null, done: { on: p.doneOn, days: p.doneDays ?? null } })!;
    if (!p.status || !p.since || p.status === 'finished') return finished;
    return `${interpolate(w.statusOnly, { status: projectStatusWord(locale, p.status), since: longDate(locale, p.since) })} ${finished}`;
  }
  if (!p.status || !p.since) return w.noStatus;
  const base = { status: projectStatusWord(locale, p.status), since: longDate(locale, p.since) };
  if (p.deliveredOn) {
    return `${interpolate(w.statusOnly, base)} ${deliveredText(locale, { on: p.deliveredOn, daysAfter: p.deliveredDays ?? null, to: p.deliveredTo })}.`;
  }
  if (!p.contract) return interpolate(w.noContract, base);
  const contract = longDate(locale, p.contract);
  const at = p.likely;
  if (!at) return interpolate(w.tooEarly, { ...base, contract });
  const side = at === p.contract ? null : at < p.contract ? w.before : w.after;
  return side ? interpolate(w.likely, { ...base, likely: longDate(locale, at), side, contract }) : interpolate(w.on, { ...base, contract });
}

/** "Worked out on 10 March 2027, 09:00.", in the project's time zone, on the project's day it was worked out for. */
export function workedOutLine(locale: Locale, at: string, timeZone: string, day: string): string {
  const time = new Intl.DateTimeFormat(intlTag(locale), { hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone }).format(new Date(at));
  return interpolate(words(locale).workedOut, { date: longDate(locale, day), time });
}

/** The commitments by their dates' title: "2 of 8 open commitments are late by their dates; 3 at risk." */
export function commitmentsTitle(locale: Locale, d: { open: number; late: number; atRisk: number; done: number }): string {
  const w = words(locale).project.commitments;
  if (d.open === 0) return d.done > 0 ? w.noneOpen : w.noneYet;
  const atRisk = d.atRisk > 0 ? pluralise(locale, w.atRiskCount, d.atRisk) : w.atRiskNone;
  const openNoun = pluralise(locale, w.openNoun, d.open);
  return ar_(locale, d.late > 0 ? pluralise(locale, w.title, d.late, { openNoun, atRisk }) : interpolate(w.titleNone, { openNoun, atRisk }));
}

/** The bar's text equivalent: "1 done, 3 on time, 2 at risk and 2 late, counted by their dates only." */
export function commitmentsSummary(locale: Locale, d: { done: number; onTime: number; atRisk: number; late: number }): string {
  const n = (x: number) => formatNumber(locale, x);
  return interpolate(words(locale).project.commitments.summary, { done: n(d.done), onTime: n(d.onTime), atRisk: n(d.atRisk), late: n(d.late) });
}

/** "2 open decisions, none past its decide-by date.", or "No open decision." */
export function decisionsLine(locale: Locale, open: number, past: number): string {
  const w = words(locale).project.decisions;
  if (open === 0) return w.none;
  return ar_(locale, interpolate(w.line, { open: pluralise(locale, w.open, open), past: past > 0 ? pluralise(locale, w.past, past) : pluralise(locale, w.pastNone, open) }));
}

/** The counts the register lines read, a kind's absent until an entry of that kind is confirmed. */
export interface RegisterCounts {
  risksOpen?: number;
  risksNeedAttention?: number;
  risksPastReview?: number;
  issuesOpen?: number;
  issuesPastReview?: number;
  assumptionsOpen?: number;
  assumptionsPastVerify?: number;
  dependenciesOpen?: number;
  dependenciesPastNeeded?: number;
  lessonsConfirmed: number;
  entriesConfirmed: number;
}

/**
 * Each register kind with its counts in words, "Risks: 3 open, 1 needing attention, 1 past its review
 * date", leaving out a part that is nought; null when no entry is confirmed, which then reads "No
 * register entry confirmed yet." A kind with nothing open reads "None open", and one with no entry confirmed,
 * lessons too, "None confirmed".
 */
export function registerLines(locale: Locale, c: RegisterCounts): { kind: 'risks' | 'issues' | 'assumptions' | 'dependencies' | 'lessons'; label: string; text: string }[] | null {
  if (c.entriesConfirmed === 0) return null;
  const w = words(locale).project.registers;
  const join = (open: number | undefined, parts: (string | null)[]) => {
    if (open === undefined) return w.noneConfirmed;
    const kept = parts.filter((p): p is string => p !== null);
    return kept.length === 0 ? w.noneOpen : kept.join(locale === 'ar' ? '، ' : ', ');
  };
  const some = (n: number | undefined, message: (typeof w)['open']) => (n ? pluralise(locale, message, n) : null);
  return [
    { kind: 'risks' as const, label: w.risks, text: join(c.risksOpen, [some(c.risksOpen, w.open), some(c.risksNeedAttention, w.attention), some(c.risksPastReview, w.pastReview)]) },
    { kind: 'issues' as const, label: w.issues, text: join(c.issuesOpen, [some(c.issuesOpen, w.open), some(c.issuesPastReview, w.pastReview)]) },
    { kind: 'assumptions' as const, label: w.assumptions, text: join(c.assumptionsOpen, [some(c.assumptionsOpen, w.open), some(c.assumptionsPastVerify, w.pastVerify)]) },
    { kind: 'dependencies' as const, label: w.dependencies, text: join(c.dependenciesOpen, [some(c.dependenciesOpen, w.open), some(c.dependenciesPastNeeded, w.pastNeeded)]) },
    { kind: 'lessons' as const, label: w.lessons, text: c.lessonsConfirmed > 0 ? pluralise(locale, w.confirmed, c.lessonsConfirmed) : w.noneConfirmed },
  ];
}

/**
 * A number of the desktop's columns: "None" for nought, since the heading counts what needs a look. The
 * risks' column has no number until a risk is confirmed, and says that no register is there yet.
 */
export function columnCount(locale: Locale, n: number | undefined): string {
  const w = words(locale).columns;
  return n === undefined ? w.noRegister : n === 0 ? w.none : formatNumber(locale, n);
}

/** "Project manager: Layla Haddad": the name after a colon, so no verb takes a gender from it. */
export function whoToAsk(locale: Locale, name: string): string {
  return interpolate(words(locale).project.ask.manager, { name });
}

/** The closure counts the Closure block reads (Phase 5's join). */
export interface ClosureCounts {
  closureDone: number;
  closureTotal: number;
  packsSent: number;
  packsAnswered: number;
  packsAccepted: number;
}

/**
 * The Closure block's two lines: closure work, "3 of 4 done" (null with no item that applies), and the
 * closure packs sent, "1 sent, 1 awaiting an answer", "1 sent, 1 accepted", or "None sent yet". Counts
 * only: no party, date or person.
 */
export function closureLines(locale: Locale, c: ClosureCounts): { work: string | null; packs: string } {
  const w = words(locale).project.closure;
  const n = (x: number) => formatNumber(locale, x);
  const work = c.closureTotal > 0 ? interpolate(w.workLine, { done: n(c.closureDone), total: n(c.closureTotal) }) : null;
  if (c.packsSent === 0) return { work, packs: w.noneSent };
  const returned = c.packsAnswered - c.packsAccepted;
  const waiting = c.packsSent - c.packsAnswered;
  const parts = [
    pluralise(locale, w.sent, c.packsSent),
    c.packsAccepted > 0 ? pluralise(locale, w.accepted, c.packsAccepted) : null,
    returned > 0 ? pluralise(locale, w.returned, returned) : null,
    waiting > 0 ? pluralise(locale, w.waiting, waiting) : null,
  ].filter((p): p is string => p !== null);
  return { work, packs: parts.join(locale === 'ar' ? '، ' : ', ') };
}

/**
 * A project's confirmed benefits as the leaders read them, counted by state (section 6.6): the Benefits
 * page's sentence, "3 benefits: 1 realised, 1 short of its target, 1 too early to say."; "2 benefits;
 * measuring has not started yet." while none is measured; "No benefit confirmed yet." with none.
 */
export function portfolioBenefitsLine(locale: Locale, counts: readonly { key: BenefitStateForWords; count: number }[]): string {
  const w = words(locale).project.benefits;
  const total = counts.reduce((sum, c) => sum + c.count, 0);
  if (total === 0) return w.none;
  if (counts.every((c) => c.key === 'not_started' || c.count === 0)) return pluralise(locale, w.notStarted, total);
  return benefitsStatesSentence(locale, counts);
}
