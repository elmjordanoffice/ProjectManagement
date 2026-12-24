import { describe, expect, it } from 'vitest';
import { shownWords } from './words';

const FSI = '\u2068';
const PDI = '\u2069';

describe('the rehearsal room\'s words on an Arabic page', () => {
  it('keeps a short reference in another script on one line', () => {
    expect(shownWords('ar', `بعد موعدها (${FSI}Annex B, M2${PDI})`)).toBe(`بعد موعدها (${FSI}Annex\u00a0B,\u00a0M2${PDI})`);
  });

  it('leaves a long name free to wrap', () => {
    const name = `${FSI}Test environments of the hospital information system are available${PDI}`;
    expect(shownWords('ar', `الافتراض ${name}`)).toBe(`الافتراض ${name}`);
  });

  it('sets «و» apart before Latin letters, and leaves it joined to an Arabic word and to a figure', () => {
    expect(shownWords('ar', `يحدّد ${FSI}Clause 4.3${PDI} و${FSI}Annex B, M4${PDI} موعدين، 15 يونيو و22 يونيو`)).toBe(
      `يحدّد ${FSI}Clause\u00a04.3${PDI} و ${FSI}Annex\u00a0B,\u00a0M4${PDI} موعدين، 15 يونيو و22 يونيو`,
    );
    expect(shownWords('ar', 'العقد والجدول')).toBe('العقد والجدول');
  });

  it('leaves an English page as it is', () => {
    expect(shownWords('en', `Due (${FSI}Annex B, M2${PDI})`)).toBe(`Due (${FSI}Annex B, M2${PDI})`);
  });
});
