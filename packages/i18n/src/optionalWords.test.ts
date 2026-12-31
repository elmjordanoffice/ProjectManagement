/**
 * A field that may be left empty says so in one word (docs/design-system.md section 9): "(optional)" after its name, and in Arabic
 * the same, in the gender of what it names. "Exceptions, if any" on an acceptance is another thing: whoever has one has to give it.
 */
import { describe, expect, it } from 'vitest';
import { allFiles, strings } from './test/allStrings';

const OTHERWISE = /,? if (it helps|you like|you want to|needed|wanted)$|^(?!Exceptions).*, if any$|، ?وهو اختياري$|^(?!الاستثناءات).* ?إن (وُجدت|كانت تفيد)$|^[^.]+، عند الحاجة$|^\S+ (اختياري|اختيارية)$/;
/** What is after a name of one word: a note, a category and an addition are feminine in Arabic. */
const FEMININE = /^\S+ة \(اختياري\)$/;

describe('a field that may be left empty', () => {
  it('says so in the one word, in both languages', { timeout: 30_000 }, () => {
    const wrong = allFiles()
      .filter(({ file, text }) => file.startsWith('packages/i18n/') && /if |اختياري|إن |الحاجة/.test(text))
      .flatMap(({ file, text }) => strings(file, text))
      .filter(({ said }) => OTHERWISE.test(said) || FEMININE.test(said));
    expect(wrong.map(({ at, said }) => `${at} ${said}`)).toEqual([]);
  });

  it('and one that says it otherwise is found', () => {
    const wrong = ['Say why, if it helps', 'A note, if any', 'What to call it, if you like', 'السبب، وهو اختياري', 'تفاصيل أخرى إن كانت تفيد', 'ملاحظة، إن وُجدت', 'اسم للاجتماع، عند الحاجة', 'إضافة اختيارية', 'الفئة (اختياري)'];
    expect(wrong.filter((said) => !OTHERWISE.test(said) && !FEMININE.test(said))).toEqual([]);
    const right = ['Say why (optional)', 'Exceptions, if any', 'السبب (اختياري)', 'ملاحظة (اختيارية)', 'الاستثناءات إن وُجدت'];
    expect(right.filter((said) => OTHERWISE.test(said) || FEMININE.test(said))).toEqual([]);
  });
});
