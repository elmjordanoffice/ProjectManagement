import { describe, expect, it } from 'vitest';
import { ar, en } from '@almodeer/i18n';
import { clauseIn, refLabel } from './refLabel';

describe('a source label in the reader’s language (UX-70)', () => {
  it('says a clause drafted in English in Arabic, and back', () => {
    expect(refLabel('ar', ar, 'Clause 2.1')).toBe('البند 2.1');
    expect(refLabel('en', en, 'البند 4.1')).toBe('Clause 4.1');
    expect(refLabel('en', en, 'Clause 2.1')).toBe('Clause 2.1');
  });

  it('names an annex as the reader’s language does, and keeps any other title apart from the words around it', () => {
    expect(refLabel('ar', ar, 'Annex B, clause 2')).toBe('الملحق ب، البند 2');
    expect(refLabel('ar', ar, 'Annex B, page 7')).toBe('الملحق ب، الصفحة 7');
    expect(refLabel('en', en, 'الملحق ب، البند 3')).toBe('Annex B, clause 3');
    expect(refLabel('ar', ar, 'Services agreement, page 7')).toBe('⁨Services agreement⁩، الصفحة 7');
  });

  it('translates the fixed labels, and leaves a label it does not know as written', () => {
    expect(refLabel('ar', ar, en.plans.labels.manual)).toBe(ar.plans.labels.manual);
    expect(refLabel('ar', ar, en.plans.labels.answer)).toBe(ar.plans.labels.answer);
    expect(refLabel('ar', ar, 'Hosting provider not named')).toBe('Hosting provider not named');
  });

  it('names the clause that a label points to, in either language, and none where it points to no clause', () => {
    expect(clauseIn('Clause 2.1')).toEqual({ clause: '2.1', title: null });
    expect(clauseIn('الملحق ب، البند 3')).toEqual({ clause: '3', title: 'الملحق ب' });
    expect(clauseIn('Annex B, page 7')).toBeNull();
    expect(clauseIn(en.plans.labels.manual)).toBeNull();
  });
});
