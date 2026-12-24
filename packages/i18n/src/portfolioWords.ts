/**
 * The portfolio's sentences (docs/closure-and-portfolio.md sections 3.2 and 6), composed from the
 * counts and dates packages/domain/src/portfolio.ts works out. They count projects, commitments,
 * entries and decisions; the one person they ever name is the project manager, as who to ask.
 */
import { benefitsStatesSentence, type BenefitStateForWords } from './benefitWords';
import { formatDate, formatNumber, interpolate, intlTag, pluralise, type Locale } from './format';
import { en } from './messages/en';
import { ar } from './messages/ar';

const words = (locale: Locale) => (locale === 'ar' ? ar : en).portfolio;
const longDate = (locale: Locale, date: string) => formatDate(locale, date, 'long');

/** "Worked out on 10 March 2027, 09:00.", in the project's time zone, on the project's day it was worked out for. */
export function workedOutLine(locale: Locale, at: string, timeZone: string, day: string): string {
  const time = new Intl.DateTimeFormat(intlTag(locale), { hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone }).format(new Date(at));
  return interpolate(words(locale).workedOut, { date: longDate(locale, day), time });
}

/** The bar's text equivalent: "1 done, 3 on time, 2 at risk and 2 late, counted by their dates only." */
export function commitmentsSummary(locale: Locale, d: { done: number; onTime: number; atRisk: number; late: number }): string {
  const n = (x: number) => formatNumber(locale, x);
  return interpolate(words(locale).project.commitments.summary, { done: n(d.done), onTime: n(d.onTime), atRisk: n(d.atRisk), late: n(d.late) });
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
 * A number of the open work's columns: "None" for nought, since the heading counts what needs a look. The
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
 * closure packs given, "1 given, 1 awaiting an answer", "1 given, 1 accepted", or "None given yet". Counts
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
 * page's sentence, "3 benefits: 1 met, 1 short of its target, 1 too early to say."; "2 benefits;
 * measuring has not started yet." while none is measured; "No benefit confirmed yet." with none.
 */
export function portfolioBenefitsLine(locale: Locale, counts: readonly { key: BenefitStateForWords; count: number }[]): string {
  const w = words(locale).project.benefits;
  const total = counts.reduce((sum, c) => sum + c.count, 0);
  if (total === 0) return w.none;
  if (counts.every((c) => c.key === 'not_started' || c.count === 0)) return pluralise(locale, w.notStarted, total);
  return benefitsStatesSentence(locale, counts);
}
