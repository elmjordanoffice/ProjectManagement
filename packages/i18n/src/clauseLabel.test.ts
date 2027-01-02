import { describe, expect, it } from 'vitest';
import { clauseLabel, clauseNumber } from './clauseLabel';
import { FSI, PDI } from './format';

describe('a contract reference in the reader’s language', () => {
  it('writes a clause the same way, however the records hold it', () => {
    for (const ref of ['4.4', 'Clause 4.4', 'clause 4.4', 'البند 4.4']) {
      expect(clauseLabel('en', ref)).toBe('Clause 4.4');
      expect(clauseLabel('ar', ref)).toBe('البند 4.4');
    }
    expect(clauseLabel('ar', '10')).toBe('البند 10');
    for (const ref of ['5-2', '٥-٢', 'البند ٥-٢']) {
      expect(clauseLabel('ar', ref)).toBe('البند 5-2');
      expect(clauseLabel('en', ref)).toBe('Clause 5-2');
    }
  });

  it('names a clause numbered within its annex as a clause, when its annex isn’t named beside it', () => {
    for (const ref of ['B.3', 'Clause B.3', 'البند B.3']) {
      expect(clauseLabel('en', ref)).toBe('Clause B.3');
      expect(clauseLabel('ar', ref)).toBe(`البند ${FSI}B.3${PDI}`);
    }
  });

  it('writes its number alone in the digits of every other number, for a sentence of its own', () => {
    expect(['٢-١', '5.3', ' ١٢.١(b) ', 'B.3'].map(clauseNumber)).toEqual(['2-1', '5.3', '12.1(b)', 'B.3']);
  });

  it('writes an annex with its Arabic letter, and keeps what follows the comma as the contract writes it', () => {
    expect(clauseLabel('ar', 'Annex B, M2')).toBe(`الملحق ب، ${FSI}M2${PDI}`);
    expect(clauseLabel('ar', 'Annex B, B.5')).toBe(`الملحق ب، ${FSI}B.5${PDI}`);
    expect(clauseLabel('ar', 'Annex A')).toBe('الملحق أ');
    expect(clauseLabel('ar', 'Annex E')).toBe('الملحق هـ');
    expect(clauseLabel('ar', 'Annex B, clause 2')).toBe('الملحق ب، البند 2');
    expect(clauseLabel('ar', 'Annex B, clause B.3')).toBe(`الملحق ب، البند ${FSI}B.3${PDI}`);
    expect(clauseLabel('en', 'Annex B, clause B.3')).toBe('Annex B, Clause B.3');
    expect(clauseLabel('en', 'Annex B, M2')).toBe('Annex B, M2');
    expect(clauseLabel('en', 'الملحق ب، M2')).toBe('Annex B, M2');
    expect(clauseLabel('en', 'الملحق (أ)')).toBe('Annex A');
  });

  it('says that a date was agreed in the reader’s language, whoever recorded the change', () => {
    expect(clauseLabel('ar', 'Agreed on 10 Mar 2027')).toBe('اتُّفق عليه في 10 مارس 2027');
    expect(clauseLabel('en', 'اتُّفق عليه في 10 مارس 2027')).toBe('Agreed on 10 Mar 2027');
    expect(clauseLabel('en', 'Agreed on 10 Mar 2027')).toBe('Agreed on 10 Mar 2027');
    expect(clauseLabel('ar', 'Agreed on 31 Jan 2027')).toBe('اتُّفق عليه في 31 يناير 2027');
    // What a person wrote in its place stays theirs.
    expect(clauseLabel('ar', 'Agreed on the phone')).toBe(`${FSI}Agreed on the phone${PDI}`);
  });

  it('shows anything else as written, set apart from a sentence in the other language', () => {
    expect(clauseLabel('ar', 'Programme')).toBe(`${FSI}Programme${PDI}`);
    expect(clauseLabel('en', 'Programme')).toBe('Programme');
    expect(clauseLabel('en', 'الجدول الزمني')).toBe(`${FSI}الجدول الزمني${PDI}`);
  });
});
