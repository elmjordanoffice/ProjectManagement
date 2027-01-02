/**
 * The sentences of Scope and quality (docs/ui/pages/roles.md section 18) and of a client request, from what code read and
 * counted. A name inside one keeps its own direction.
 */
import { secondCount } from './counts';
import { formatNumber, interpolate, intlTag, pluralise, type Locale, type Plural } from './format';
import { headlines, type HeadlineAt, type HeadlineSaid } from './headlines';
import { ar } from './messages/ar';
import { en } from './messages/en';
import { isolateName, joinList } from './names';
import { slipDay, slipLateness, type SlipReader } from './slipWords';

export const scopePageWords = (locale: Locale): typeof en.scopePage => (locale === 'ar' ? ar : en).scopePage;

/** What a change that somebody asked for is called on its own page, and in a message about it: "Request CR-3". */
export const requestName = (locale: Locale, label: string): string => interpolate(scopePageWords(locale).change.name, { label });

const opening = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/** A count said as a word up to nine: "Link these two", "Five milestones linked". */
export const scopeCount = (locale: Locale, plural: Plural, n: number, gender: 'masculine' | 'feminine' = 'masculine'): string => {
  // Ten is said as a word where the noun before it is, «المعالم العشرة».
  const ten = locale === 'ar' && n === 10 ? { masculine: 'عشرة', feminine: 'عشر' }[gender] : null;
  return opening(pluralise(locale, plural, n, { word: ten ?? secondCount(locale, n, gender) }));
};

/** What somebody wrote, in the marks of the language it is in. */
export function inMarks(text: string): string {
  const [opening, closing] = /^[^\p{L}]*\p{Script=Arabic}/u.test(text) ? ['«', '»'] : ['“', '”'];
  return `${opening}${text}${closing}`;
}

/** What stands before a clause named inside a sentence, and after it. */
export function aroundClause(sentence: string): [before: string, after: string] {
  const [before = '', after = ''] = sentence.split('{clause}');
  return [before, after];
}

/** "10 working days". */
export const scopeWithin = (locale: Locale, { n, unit }: { n: number; unit: keyof typeof en.scopePage.within }): string => pluralise(locale, scopePageWords(locale).within[unit], n);

/** Of the quotes Deputy relies on, how many are in the contract word for word: "3 quotes match the contract, 1 left out". */
export function quotesMatched(locale: Locale, kept: number, dropped: number): string {
  const { quotes, quotesOut } = scopePageWords(locale).change;
  const matched = pluralise(locale, quotes, kept);
  return dropped > 0 ? pluralise(locale, quotesOut, dropped, { quotes: matched }) : matched;
}

/** The page's large thing over its deliverables. `handed`: how many deliveries the plan has, where no deliverable is listed. */
export function scopeHeadline(at: HeadlineAt, of: { total: number; lacking: number; excused: number; accepted: number; found: number; handed?: number }): HeadlineSaid {
  if (of.total === 0) return of.found ? headlines.scope.found(at, { n: of.found }) : of.handed ? headlines.scope.unlisted(at) : headlines.scope.none(at);
  if (of.lacking) return headlines.scope.lack(at, { n: of.lacking });
  if (of.accepted) return headlines.scope.accepted(at, { n: of.accepted });
  return of.excused ? headlines.scope.enough(at) : headlines.scope.clear(at);
}

/** The page's large thing over what the client asked to change. */
export function changesHeadline(at: HeadlineAt, of: { total: number; waiting: number }): HeadlineSaid {
  if (of.total === 0) return headlines.changes.none(at);
  return of.waiting ? headlines.changes.answer(at, { n: of.waiting }) : headlines.changes.clear(at);
}

/** Where a request stands. */
export type ChangeStanding =
  | { is: 'yours'; by: string | null; daysLeft: { n: number; unit: 'working_days' | 'calendar_days' } | null }
  | { is: 'past'; days: number; by: string }
  | { is: 'today' | 'client' | 'draft' | 'ready' | 'approved' | 'sent' | 'inScope' }
  | { is: 'signed' | 'declined' | 'withdrawn'; on: string };

function changeHeadline(at: HeadlineAt, of: ChangeStanding): HeadlineSaid {
  const { change } = headlines;
  switch (of.is) {
    case 'yours':
      return of.by ? change.yours(at, { by: of.by }) : change.undated(at);
    case 'past':
      return change.past(at, { n: of.days });
    case 'signed':
    case 'declined':
    case 'withdrawn':
      return change[of.is](at, { on: of.on });
    default:
      return change[of.is](at);
  }
}

/** The line under a request on its own page: "Your answer by 24 March, 10 working days left", or how late it is, or how far it has come. */
export function changeStands(at: HeadlineAt, of: ChangeStanding): { words: string; late: boolean; more: string | null } {
  const w = scopePageWords(at.locale).change;
  const more = of.is === 'yours' && of.daysLeft ? pluralise(at.locale, w.left[of.daysLeft.unit], of.daysLeft.n) : of.is === 'past' ? interpolate(w.due, { day: slipDay(at, of.by) }) : null;
  return { words: changeHeadline(at, of).lines.join(' '), late: of.is === 'past', more: more && `${at.locale === 'ar' ? '، ' : ', '}${more}` };
}

/** The offer of the contract's own test: before it is used, and after. */
export function offerTitle(locale: Locale, names: readonly string[], used: boolean): string {
  const w = scopePageWords(locale).offer;
  if (names.length === 1) return opening(interpolate(used ? w.usedOne : w.one, { name: isolateName(locale, names[0]!) }));
  return scopeCount(locale, used ? w.usedMore : w.more, names.length);
}

export function offerDone(locale: Locale, names: readonly string[]): string {
  const w = scopePageWords(locale).offer;
  return names.length === 1 ? interpolate(w.setOne, { name: isolateName(locale, names[0]!) }) : scopeCount(locale, w.set, names.length);
}

/** The words on the button, then what it is used for, since a number alone says it only to who sees the rows. */
export function offerSaid(locale: Locale, names: readonly string[]): string {
  const { use, useSaid } = scopePageWords(locale).offer;
  return interpolate(useSaid, { use: scopeCount(locale, use, names.length), names: joinList(locale, names.map((name) => isolateName(locale, name))) });
}

/** How a deliverable stands to its acceptance, once one of its four steps has begun. */
export interface DeliverableStanding {
  checks: number;
  passed: number;
  failed: number;
  settled: boolean;
  deliveredOn: string | null;
  reviewEnds: string | null;
  acceptedOn: string | null;
  bySilence: boolean;
  /** The client listed its defects. */
  returned: boolean;
  /** Checks not passed though it was accepted, while nobody has said that this is fine. */
  openWhenAccepted: number;
}

/** A delivery of a milestone, with the day it was accepted once it was. */
export interface HandedOver {
  name: string;
  on: string;
  status: 'delivered' | 'accepted' | 'deemed' | 'defects';
  acceptedOn: string | null;
}

/** What was delivered though the contract gave no deliverable to list, so that the page doesn't read as if nothing was. */
export function handedOverSaid(at: SlipReader, all: readonly HandedOver[]): string | null {
  const { locale } = at;
  const w = scopePageWords(locale).empty.handed;
  const [first] = all;
  if (!first) return null;
  if (all.length > 1) return pluralise(locale, w.more, all.length, { accepted: formatNumber(locale, all.filter(({ acceptedOn }) => acceptedOn).length) });
  const words = first.status === 'defects' ? w.returned : !first.acceptedOn ? w.waits : first.status === 'deemed' ? w.silence : w.accepted;
  return interpolate(words, { name: isolateName(locale, first.name), day: slipDay(at, first.on), on: first.acceptedOn ? slipDay(at, first.acceptedOn) : '' });
}

export function deliverableStands(at: SlipReader, of: DeliverableStanding): string {
  const { locale } = at;
  const w = scopePageWords(locale).state;
  const day = (on: string) => slipDay(at, on, true);
  if (of.acceptedOn) return of.openWhenAccepted ? pluralise(locale, w.openChecks, of.openWhenAccepted) : interpolate(of.bySilence ? w.silence : w.accepted, { day: day(of.acceptedOn) });
  if (of.returned) return w.returned;
  if (of.deliveredOn) return of.reviewEnds ? interpolate(w.answerBy, { day: day(of.deliveredOn), by: day(of.reviewEnds) }) : interpolate(w.delivered, { day: day(of.deliveredOn) });
  if (of.failed) return pluralise(locale, w.failed, of.failed);
  if (of.settled) return pluralise(locale, w.passed, of.checks);
  return of.passed ? pluralise(locale, w.checks, of.checks, { passed: of.passed }) : w.criteria;
}

/** How a check went, the day it was looked at and by whom. One that nobody has looked at has neither. */
export function checkSaid(at: SlipReader, of: { state: string; on: string | null; by: string | null }): string {
  if (!of.on) return of.state;
  const { checked, checkedBy } = scopePageWords(at.locale).one;
  return interpolate(of.by ? checkedBy : checked, { state: of.state, day: slipDay(at, of.on), name: of.by ? isolateName(at.locale, of.by) : '' });
}

/** A share of the fee, as exact as the contract gives it: "20%", "12.5%". */
export const feeShare = (locale: Locale, share: number): string => new Intl.NumberFormat(intlTag(locale), { style: 'percent', maximumFractionDigits: 2 }).format(share / 100);

/** The day a request is to be weighed by, and how that day was counted; or by how much it has passed. */
export function weighBy(at: SlipReader, of: { by: string; receivedOn: string; within: { n: number; unit: keyof typeof en.scopePage.within } | null }): { words: string; day: string; late: string | null; counted: string | null } {
  const { locale, today } = at;
  const w = scopePageWords(locale).weigh;
  const day = slipDay(at, of.by);
  if (of.by < today) return { words: w.byLate, day, late: slipLateness(locale, daysPast(of.by, today)), counted: null };
  return { words: w.by, day, late: null, counted: of.within ? interpolate(of.receivedOn === today ? w.fromToday : w.from, { days: scopeWithin(locale, of.within) }) : null };
}

/** What is told once that day was chosen. */
export function weighTold(at: SlipReader, by: string): string {
  const { words, day, late } = weighBy(at, { by, receivedOn: by, within: null });
  return interpolate(words, { day, late: late ?? '' });
}

export const daysPast = (from: string, to: string): number => Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000);
