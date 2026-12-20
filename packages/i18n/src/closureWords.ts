/**
 * The closure pack's words (docs/closure-and-portfolio.md sections 3.2, 4 and 14), composed from what
 * packages/domain and the server worked out; nothing here computes a figure. A count that can be nought has a
 * sentence of its own, and in an Arabic line a name keeps its own direction.
 */
import { formatDate, formatNumber, interpolate, isolate, pluralise, type Locale } from './format';
import { ar } from './messages/ar';
import { en } from './messages/en';

const words = (locale: Locale) => (locale === 'ar' ? ar : en).closure;
/** A name or a reason written in either language, kept in its own direction inside an Arabic line. */
const own = (locale: Locale, text: string) => (locale === 'ar' ? isolate(text) : text);
const longDate = (locale: Locale, date: string) => formatDate(locale, date, 'long');

export type ClosurePhrase = keyof ReturnType<typeof words>['phrases'];

/** A counted phrase: items, flags, milestones, openings. English says "no items" for nought; Arabic has its own form. */
export function closurePhrase(locale: Locale, kind: ClosurePhrase, n: number): string {
  if (n === 0 && locale === 'en' && kind === 'items') return words(locale).noItems;
  return pluralise(locale, words(locale).phrases[kind], n);
}

/** What a pack's page says first (section 3.2), by where the pack stands. */
export type PackSentenceInput =
  | { state: 'draft'; party: string; items: number; milestones: number; flags: number }
  | { state: 'approved'; approvedOn: string }
  | { state: 'sent'; party: string; sentOn: string; answerBy: string }
  | { state: 'accepted'; on: string; name: string }
  | { state: 'signed'; on: string; copy: boolean }
  | { state: 'returned'; on: string; party: string; reason: string }
  | { state: 'cancelled'; party: string };

export function packSentence(locale: Locale, p: PackSentenceInput): string {
  const w = words(locale).sentence;
  switch (p.state) {
    case 'draft': {
      const parts = { items: closurePhrase(locale, 'items', p.items), milestones: closurePhrase(locale, 'milestones', p.milestones), party: own(locale, p.party) };
      return p.flags === 0 ? interpolate(w.draftReady, parts) : interpolate(w.draft, { ...parts, flags: closurePhrase(locale, 'flags', p.flags) });
    }
    case 'approved':
      return interpolate(w.approved, { date: longDate(locale, p.approvedOn) });
    case 'sent':
      return interpolate(w.sent, { party: own(locale, p.party), date: longDate(locale, p.sentOn), due: longDate(locale, p.answerBy) });
    case 'accepted':
      return interpolate(w.accepted, { date: longDate(locale, p.on), name: own(locale, p.name) });
    case 'signed':
      return interpolate(p.copy ? w.signed : w.signedNoCopy, { date: longDate(locale, p.on) });
    case 'returned':
      return interpolate(w.returned, { date: longDate(locale, p.on), party: own(locale, p.party), reason: own(locale, p.reason) });
    case 'cancelled':
      return interpolate(w.cancelled, { party: own(locale, p.party) });
  }
}

/** Code's own covering letter (section 11.1), used when Deputy is off and as the pack's first letter. */
export function codeLetter(locale: Locale, p: { party: string; org: string; agreement: string | null; answerBy: string }): string {
  const w = words(locale).letter;
  const params = { party: own(locale, p.party), org: own(locale, p.org), date: longDate(locale, p.answerBy) };
  return p.agreement ? interpolate(w.code, { ...params, agreement: own(locale, p.agreement) }) : interpolate(w.codeNoAgreement, params);
}

/** The archive check's line for a pack sent with no answer (section 4.9). */
export function packAwaitingLine(locale: Locale, p: { number: number; party: string; sentOn: string }): string {
  return interpolate(words(locale).archive.awaiting, { k: formatNumber(locale, p.number), party: own(locale, p.party), date: longDate(locale, p.sentOn) });
}

/** The refusal when an item changed since approval, naming it (section 4.4): a description's own full stop ends its part. */
export function itemChangedLine(locale: Locale, item: string): string {
  return interpolate(words(locale).errors.itemChanged, { item: own(locale, item.replace(/[.。]\s*$/, '')) });
}

/** A pack link's line in the history (section 4.6): who made it, when it expires, and how often it was opened. */
export function packLinkLine(locale: Locale, l: { by: string; madeOn: string; expiresOn: string; opens: number; lastOpenedOn: string | null }): string {
  const w = words(locale).link;
  const params = { name: own(locale, l.by), date: longDate(locale, l.madeOn), expires: longDate(locale, l.expiresOn) };
  if (l.opens === 0 || !l.lastOpenedOn) return interpolate(w.historyUnopened, params);
  return interpolate(w.history, { ...params, opens: closurePhrase(locale, 'opens', l.opens), last: longDate(locale, l.lastOpenedOn) });
}

/** Closing's handover met from a pack: "Closure pack accepted on {date} · {party}" (section 4.8). */
export function handoverMetLine(locale: Locale, h: { on: string; party: string; via: 'app' | 'paper' }): string {
  const how = locale === 'ar' ? (h.via === 'app' ? 'قُبل' : 'وُقِّع') : h.via === 'app' ? 'accepted' : 'signed';
  return interpolate((locale === 'ar' ? ar : en).readinessReasons.handover_met, { how, date: longDate(locale, h.on), party: own(locale, h.party) });
}

/** The title of a pack as lists show it: "Closure pack {k} to {party}". */
export function packTitle(locale: Locale, p: { number: number; party: string }): string {
  return interpolate(words(locale).packTitle, { k: formatNumber(locale, p.number), party: own(locale, p.party) });
}
