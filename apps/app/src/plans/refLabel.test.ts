import { describe, expect, it } from 'vitest';
import { ar, en } from '@almodeer/i18n';
import { refLabel } from './refLabel';

describe('a source label in the reader’s language (UX-70)', () => {
  it('says a clause drafted in English in Arabic, and back', () => {
    expect(refLabel('ar', ar, 'Clause 2.1')).toBe('البند 2.1');
    expect(refLabel('en', en, 'البند 4.1')).toBe('Clause 4.1');
    expect(refLabel('en', en, 'Clause 2.1')).toBe('Clause 2.1');
  });

  it('keeps a document’s title apart from the Arabic words around it', () => {
    expect(refLabel('ar', ar, 'Annex B, clause 2')).toBe('⁨Annex B⁩، البند 2');
    expect(refLabel('ar', ar, 'Annex B, page 7')).toBe('⁨Annex B⁩، الصفحة 7');
    expect(refLabel('en', en, 'الملحق ب، البند 3')).toBe('⁨الملحق ب⁩, clause 3');
  });

  it('translates the fixed labels, and leaves a label it does not know as written', () => {
    expect(refLabel('ar', ar, en.plans.labels.manual)).toBe(ar.plans.labels.manual);
    expect(refLabel('ar', ar, en.plans.labels.answer)).toBe(ar.plans.labels.answer);
    expect(refLabel('ar', ar, 'Hosting provider not named')).toBe('Hosting provider not named');
  });
});
