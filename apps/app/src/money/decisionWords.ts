/**
 * How a decision's question and its options read, from what the server returns. Options worded by code are shown in the
 * reader's language by their id; every other option keeps the words it was written in.
 */
import { clauseNumber, codeOptionText, decisionQuestion, interpolate, type Locale, type Messages } from '@almodeer/i18n';
import type { DecisionOptionView } from './data';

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
  return cites.map((c) => (c.kind === 'clause' ? interpolate(m.money.decisions.clauseCite, { clause: clauseNumber(c.label) }) : c.label)).join(locale === 'ar' ? '، ' : '; ');
}
