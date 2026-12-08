/**
 * How a decision reads in a list, on its page and on the date line, from what the server returns.
 * Options worded by code are shown in the reader's language by their id; every other option keeps
 * the words it was written in.
 */
import { codeOptionText, decisionQuestion, detailLine, formatDate, interpolate, isolate, type Locale, type Messages } from '@almodeer/i18n';
import type { DecisionItem, DecisionOptionView } from './data';

type Worded = Pick<DecisionOptionView, 'id' | 'coded'> & { words?: Readonly<Record<string, string>> };

export function optionLabel(locale: Locale, o: Worded & Pick<DecisionOptionView, 'label'>): string {
  return (o.coded && codeOptionText(locale, o.id, o.words)?.label) || o.label;
}

export function optionConsequence(locale: Locale, o: Worded & Pick<DecisionOptionView, 'consequence'>): string | null {
  return (o.coded && codeOptionText(locale, o.id, o.words)?.consequence) || o.consequence;
}

/** A decision's question as the reader reads it: a slip's is worded by code from its task's name. */
export function questionOf(locale: Locale, d: { kind: string; question: string }): string {
  return decisionQuestion(locale, d);
}

/** What an option cites, each a clause by its number or anything else by its label, in the reader's language. */
export function citeList(m: Messages, locale: Locale, cites: readonly { kind: string; label: string }[]): string {
  return cites.map((c) => (c.kind === 'clause' ? interpolate(m.money.decisions.clauseCite, { clause: c.label }) : c.label)).join(locale === 'ar' ? '، ' : '; ');
}

/** A decision's line in a list: when it is due, what was chosen, or when to look back on it. */
export function decisionLine(m: Messages, locale: Locale, d: DecisionItem): string {
  const w = m.money.decisions;
  const day = (iso: string) => formatDate(locale, iso, 'medium');
  if (d.status === 'open') return d.decideBy ? interpolate(d.late ? w.decideByLate : w.decideBy, { date: day(d.decideBy) }) : w.noDecideBy;
  const parts = [interpolate(w.decidedOn, { date: day(d.decidedOn!), option: d.chosen ? isolate(optionLabel(locale, d.chosen)) : '' })];
  if (d.outcome) parts.push(interpolate(w.turnedOut, { outcome: w.outcomeWords[d.outcome] }));
  else if (d.lookBackOn) parts.push(interpolate(w.lookBackOn, { date: day(d.lookBackOn) }));
  return detailLine(locale, parts);
}

/**
 * A decision's state, short, under its page's title: when it is to be decided, or when it was decided
 * and when to look back; what was chosen is the page's Chosen card. Null for an open decision with no
 * date to decide by, whose back link already names its place.
 */
export function decisionState(m: Messages, locale: Locale, d: DecisionItem): string | null {
  const w = m.money.decisions;
  const day = (iso: string) => formatDate(locale, iso, 'medium');
  if (d.status === 'open') return d.decideBy ? interpolate(d.late ? w.decideByLate : w.decideBy, { date: day(d.decideBy) }) : null;
  const then = d.outcome ? interpolate(w.turnedOut, { outcome: w.outcomeWords[d.outcome] }) : d.lookBackOn ? interpolate(w.lookBackOn, { date: day(d.lookBackOn) }) : null;
  return detailLine(locale, [d.decidedOn ? interpolate(w.stateDecided, { date: day(d.decidedOn) }) : null, then]);
}

/** A dot's words on the date line: the question and its date. */
export function markLabel(m: Messages, locale: Locale, d: DecisionItem): string {
  const w = m.money.decisions;
  const day = (iso: string) => formatDate(locale, iso, 'medium');
  if (d.status === 'open' && d.decideBy) return interpolate(d.late ? w.markDecideByLate : w.markDecideBy, { question: isolate(questionOf(locale, d)), date: day(d.decideBy) });
  return interpolate(w.markLookBack, { question: isolate(questionOf(locale, d)), date: day(d.lookBackOn ?? d.decidedOn ?? d.raisedOn) });
}

/** The most a dot's short name holds before it is cut at a word, so it fits beside its dot. */
const SHORT = 22;

/** A dot's short name beside its date: a slip by its commitment's name, any other decision by its question's first words. */
export function markShort(locale: Locale, d: DecisionItem): string {
  const words = (d.kind === 'slip' && d.taskName ? d.taskName : questionOf(locale, d)).replace(/[.?؟!]+$/, '').split(/\s+/);
  let short = '';
  for (const word of words) {
    const next = short ? `${short} ${word}` : word;
    if (next.length > SHORT && short) return `${short}…`;
    short = next;
  }
  return short;
}
