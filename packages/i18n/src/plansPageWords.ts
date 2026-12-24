/** What the page of Charter and plans says of each plan and of whose turn it is. A plan's state is worded as Documents words it. */
import { fileOn } from './documentsPageWords';
import { interpolate, pluralise, type Locale } from './format';
import { ar } from './messages/ar';
import { en, type Messages } from './messages/en';
import { plansPageAr } from './messages/plansPageAr';
import { plansPageEn } from './messages/plansPageEn';
import { joinList } from './names';
import { slipDay, type SlipReader } from './slipWords';

export const plansPageWords = (locale: Locale): typeof plansPageEn => (locale === 'ar' ? plansPageAr : plansPageEn);

export interface PlanStands {
  current: { number: number; status: 'draft' | 'approved'; updatedOn: string } | null;
  approved: { number: number; approvedOn: string } | null;
}

/** What stands under a plan's name: when it was approved or drafted, and a draft that came after its approval. */
export function planStands(at: SlipReader, of: PlanStands, brief = false): readonly string[] {
  if (!of.current) return [];
  if (!of.approved) return [fileOn(at, 'draft', of.current.updatedOn, brief)];
  const newer = of.current.status === 'draft' ? [interpolate(plansPageWords(at.locale).draftOf, { number: String(of.current.number) })] : [];
  return [fileOn(at, 'approved', of.approved.approvedOn, brief), ...newer];
}

/** What a plan lacks, counted from the plan itself: "5 deliverables have no acceptance criteria." Null where it lacks nothing. */
export function planLacks(locale: Locale, gaps: readonly { code: string; count: number }[]): string | null {
  const words: Messages['secondOpinion']['groups'] = (locale === 'ar' ? ar : en).secondOpinion.groups;
  const counts = new Map<string, number>();
  for (const g of gaps) counts.set(g.code, (counts.get(g.code) ?? 0) + g.count);
  const said = [...counts].flatMap(([code, n]) => (code in words ? [pluralise(locale, words[code as keyof typeof words], n)] : []));
  return said.length ? `${joinList(locale, said)}.` : null;
}

/** The day the kick-off was held; that the work has started, where no day is known for it; null while it is still ahead. */
export function kickoffHeld(at: SlipReader, started: { on: string | null } | null): string | null {
  const w = plansPageWords(at.locale).kickoff.record;
  if (!started) return null;
  return started.on ? interpolate(w.held, { date: slipDay(at, started.on) }) : w.started;
}

/** How far one of the two papers for the kick-off is. Only the email goes to anyone. Once the kick-off was held, neither waits for anything. */
export function kickoffStands(at: SlipReader, of: { kind: 'kickoff_outline' | 'client_email'; charterApproved: boolean; run: 'queued' | 'running' | 'succeeded' | 'failed' | null; written: boolean; sentOn: string | null; held: boolean }): string {
  const w = plansPageWords(at.locale).kickoff;
  if (of.sentOn) return interpolate(w.sent, { date: slipDay(at, of.sentOn) });
  if (of.run === 'queued' || of.run === 'running') return w.drafting;
  if (of.written && of.held) return of.kind === 'client_email' ? w.record.notSent : w.record.written;
  if (of.written) return of.kind === 'client_email' ? w.notSent : w.drafted;
  if (of.run === 'failed') return w.failed;
  if (of.held) return w.record.none;
  return of.charterApproved ? w.none : w.waits;
}
