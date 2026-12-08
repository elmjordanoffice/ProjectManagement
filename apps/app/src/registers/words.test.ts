import { describe, expect, it } from 'vitest';
import { ar, en, formatDate, isolate, textDirection } from '@almodeer/i18n';
import type { Entry } from './data';
import { entryLine } from './words';

const entry = (over: Partial<Entry>): Entry =>
  ({ kind: 'assumption', label: 'A1', owner: { name: 'Hana Aziz', onProject: true }, dueOn: '2027-01-10', fields: {}, ...over }) as Entry;

describe("a register row's line of details", () => {
  it('keeps an English name and an Arabic date apart on an Arabic page, each part whole and in its order', () => {
    const line = entryLine({ m: ar, locale: 'ar' }, entry({}));
    const date = formatDate('ar', '2027-01-10');
    // Each part is isolated, so the day of the date never joins the English name beside it.
    expect(line).toBe([isolate('A1'), isolate('Hana Aziz'), isolate(`التحقق بحلول ${date}`)].join(' · '));
    // No letter stands outside its parts, so the line runs right to left as the page does, though its
    // first letters are English; joined plainly, it would be laid out left to right.
    expect(textDirection(line, 'rtl')).toBe('rtl');
    expect(textDirection(['A1', 'Hana Aziz', `التحقق بحلول ${date}`].join(' · '), 'rtl')).toBe('ltr');
  });

  it('joins an English line as it is', () => {
    expect(entryLine({ m: en, locale: 'en' }, entry({}))).toBe('A1 · Hana Aziz · Verify by 10 Jan 2027');
  });
});
