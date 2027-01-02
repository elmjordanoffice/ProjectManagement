/** What the page of a paper that goes out says of it (docs/ui/pages/paper.md, "What the papers share"). Its states are the ones of Documents, so one state has one wording. */
import { ofHundred } from './contractPageWords';
import { documentsPageWords, fileOn } from './documentsPageWords';
import { interpolate, type Locale } from './format';
import { ar } from './messages/ar';
import { en } from './messages/en';
import { outgoingPageAr } from './messages/outgoingPageAr';
import { outgoingPageEn } from './messages/outgoingPageEn';
import { joinList } from './names';
import { slipDay, type SlipReader } from './slipWords';

export const outgoingPageWords = (locale: Locale): typeof outgoingPageEn => (locale === 'ar' ? outgoingPageAr : outgoingPageEn);

/** What a paper that goes out is called: a payment request by its number, whatever it asks for; any other by its own title. */
export const paperNamed = (locale: Locale, of: { kind: string; sequence: number | string | null; title: string }): string =>
  of.kind === 'payment_request' ? interpolate((locale === 'ar' ? ar : en).outgoingDoc.paymentRequest, { number: String(of.sequence ?? '') }).trim() : of.title;

/** What a payment that no delivery releases is called: its share of the fee and what releases it, in the contract's words. "20% of the fee: Acceptance of the solution design document". */
export const paymentNamed = (locale: Locale, of: { /** Null for a sum the contract gives itself. */ percent: number | null; releases: string }): string =>
  of.percent === null ? of.releases : interpolate((locale === 'ar' ? ar : en).outgoingDoc.shareOf, { percent: ofHundred(locale, of.percent), releases: of.releases });

export interface PaperGone {
  status: 'draft' | 'approved' | 'sent' | 'cancelled';
  approvedOn?: string | null;
  sentOn: string | null;
  /** What came of it, once it was sent. */
  outcome?: 'paid' | 'signed' | 'declined' | 'withdrawn' | null;
  outcomeOn?: string | null;
}

/** How far a paper has come, in a word and its day: "Approved today", "Sent 10 March". */
export function paperState(at: SlipReader, of: PaperGone): string {
  const w = outgoingPageWords(at.locale);
  const state = documentsPageWords(at.locale).state;
  const on = (is: 'approved' | 'sent', day: string) => (day === at.today ? w.today[is] : fileOn(at, is, day));
  if (of.outcome && of.outcomeOn) {
    if (of.outcome === 'paid' && of.outcomeOn === at.today) return w.today.paid;
    return of.outcome === 'signed' ? fileOn(at, 'signed', of.outcomeOn) : interpolate(w.came[of.outcome], { date: slipDay(at, of.outcomeOn) });
  }
  if (of.status === 'sent' && of.sentOn) return on('sent', of.sentOn);
  if (of.status === 'approved' && of.approvedOn) return on('approved', of.approvedOn);
  return state[of.status];
}

/** The same after the paper's number in one line: "Payment request 1, paid 10 March". */
export function paperStateWithin(at: SlipReader, of: PaperGone): string {
  const words = paperState(at, of);
  return at.locale === 'en' ? words.charAt(0).toLowerCase() + words.slice(1) : words;
}

/** Everyone who reads it here, in one sentence: "Everyone at the client, the managers and the sponsor read it here.", or once it is marked as sent. */
export function whoReads(locale: Locale, roles: readonly (keyof typeof outgoingPageEn.give.readsToo)[], sent: boolean): string {
  const w = outgoingPageWords(locale).give;
  const who = [...w.readsAlways, ...roles.map((r) => w.readsToo[r])];
  // In Arabic each is joined with «و»: after a comma, the second would read as another name for the first.
  return interpolate(sent ? w.readNow : w.reads, { who: locale === 'ar' ? who.join(' و') : joinList(locale, who) });
}
