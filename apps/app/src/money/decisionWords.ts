/**
 * How a decision reads in a list, on its page and on the date line, from what the server returns.
 * Options worded by code are shown in the reader's language by their id; every other option keeps
 * the words it was written in.
 */
import { formatDate, interpolate, isolate, type Locale, type Messages } from '@almodeer/i18n';
import type { DecisionItem, DecisionOptionView } from './data';

export function optionLabel(m: Messages, o: Pick<DecisionOptionView, 'id' | 'label' | 'coded'>): string {
  const coded = (m.money.options as Record<string, { label: string; consequence: string }>)[o.id];
  return o.coded && coded ? coded.label : o.label;
}

export function optionConsequence(m: Messages, o: Pick<DecisionOptionView, 'id' | 'consequence' | 'coded'>): string | null {
  const coded = (m.money.options as Record<string, { label: string; consequence: string }>)[o.id];
  return o.coded && coded ? coded.consequence : o.consequence;
}

/** A decision's line in a list: when it is due, what was chosen, or when to look back on it. */
export function decisionLine(m: Messages, locale: Locale, d: DecisionItem): string {
  const w = m.money.decisions;
  const day = (iso: string) => formatDate(locale, iso, 'medium');
  if (d.status === 'open') return d.decideBy ? interpolate(d.late ? w.decideByLate : w.decideBy, { date: day(d.decideBy) }) : w.noDecideBy;
  const parts = [interpolate(w.decidedOn, { date: day(d.decidedOn!), option: d.chosen ? isolate(optionLabel(m, d.chosen)) : '' })];
  if (d.outcome) parts.push(interpolate(w.turnedOut, { outcome: w.outcomeWords[d.outcome] }));
  else if (d.lookBackOn) parts.push(interpolate(w.lookBackOn, { date: day(d.lookBackOn) }));
  return parts.join(' · ');
}

/** A dot's words on the date line: the question and its date. */
export function markLabel(m: Messages, locale: Locale, d: DecisionItem): string {
  const w = m.money.decisions;
  const day = (iso: string) => formatDate(locale, iso, 'medium');
  if (d.status === 'open' && d.decideBy) return interpolate(d.late ? w.markDecideByLate : w.markDecideBy, { question: isolate(d.question), date: day(d.decideBy) });
  return interpolate(w.markLookBack, { question: isolate(d.question), date: day(d.lookBackOn ?? d.decidedOn ?? d.raisedOn) });
}
