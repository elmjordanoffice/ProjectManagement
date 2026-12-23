import { ar, en, isolate } from '@almodeer/i18n';
import { describe, expect, it } from 'vitest';
import type { DecisionItem } from './data';
import { decisionLine, markLabel, optionLabel } from './decisionWords';

const decision = (fields: Partial<DecisionItem>): DecisionItem =>
  ({ question: "How do we run the client's design review?", status: 'open', decideBy: null, late: false, chosen: null, decidedOn: null, outcome: null, lookBackOn: null, raisedOn: '2027-02-20', ...fields }) as DecisionItem;

describe('how a decision reads', () => {
  it('says an option worded by code in the reader’s language, and keeps every other option’s own words', () => {
    expect(optionLabel('ar', { id: 'change', label: 'Treat it as a change', coded: true })).toBe(ar.money.options.change.label);
    expect(optionLabel('ar', { id: 'deputy-1', label: 'Line up a second hosting company', coded: false })).toBe('Line up a second hosting company');
  });

  it('gives an open decision its date to decide by, and says when it has passed', () => {
    expect(decisionLine(en, 'en', decision({}))).toBe('No date to decide by');
    expect(decisionLine(en, 'en', decision({ decideBy: '2027-03-15' }))).toBe('Decide by 15 Mar 2027');
    expect(decisionLine(en, 'en', decision({ decideBy: '2027-03-01', late: true }))).toBe('Decide by 1 Mar 2027 · past its date');
  });

  it('gives a decided one what was chosen, set apart from the sentence around it, then how it turned out or when to look back', () => {
    const chosen = { id: 'manager-1', label: 'One review workshop with the client', coded: false } as DecisionItem['chosen'];
    const decided = decision({ status: 'decided', chosen, decidedOn: '2027-02-24', lookBackOn: '2027-03-10' });
    expect(decisionLine(en, 'en', decided)).toBe(`Decided 24 Feb 2027: ${isolate('One review workshop with the client')} · Look back on 10 Mar 2027`);
    expect(decisionLine(en, 'en', { ...decided, outcome: 'worse' })).toBe(`Decided 24 Feb 2027: ${isolate('One review workshop with the client')} · Turned out worse than expected`);
  });

  it('names a dot on the date line by its question and its date', () => {
    expect(markLabel(en, 'en', decision({ decideBy: '2027-03-15' }))).toBe(`${isolate("How do we run the client's design review?")}: decide by 15 Mar 2027`);
    expect(markLabel(en, 'en', decision({ status: 'decided', decidedOn: '2027-02-24', lookBackOn: '2027-03-10' }))).toBe(`${isolate("How do we run the client's design review?")}: look back on 10 Mar 2027`);
  });
});
