/** What the page of a paper that goes out says of it (docs/ui/pages/paper.md, "What the papers share"). Its states are the ones of Documents, so one state has one wording. */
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

/** "The sponsor and the team": who else reads it, after the client and the managers. */
export function alsoReads(locale: Locale, roles: readonly (keyof typeof outgoingPageEn.give.readsToo)[]): string {
  const w = outgoingPageWords(locale).give;
  const who = joinList(locale, roles.map((r) => w.readsToo[r]));
  const said = interpolate(roles.length === 1 && roles[0] !== 'observer' ? w.alsoOne : w.also, { who });
  return said.charAt(0).toUpperCase() + said.slice(1);
}
