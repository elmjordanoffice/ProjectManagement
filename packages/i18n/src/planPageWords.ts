/** What a plan's own page says round its sheet. A version's state is worded as every paper words it. */
import { interpolate, type Locale } from './format';
import { planPageAr } from './messages/planPageAr';
import { planPageEn } from './messages/planPageEn';
import { slipDay, type SlipReader } from './slipWords';

export const planPageWords = (locale: Locale): typeof planPageEn => (locale === 'ar' ? planPageAr : planPageEn);

export interface PlanVersionForWords {
  number: number;
  status: 'draft' | 'approved' | 'superseded';
  approvedOn: string | null;
}

/** "Draft, version 2", or "Version 1, approved 10 March". */
export function planVersion(at: SlipReader, of: PlanVersionForWords): string {
  const w = planPageWords(at.locale).version;
  const number = String(of.number);
  if (of.status === 'approved' && of.approvedOn) return interpolate(w.approved, { number, date: slipDay(at, of.approvedOn) });
  return interpolate(of.status === 'draft' ? w.draft : w.replaced, { number });
}
