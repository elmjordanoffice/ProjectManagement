import { describe, expect, it } from 'vitest';
import { ar, en } from '@almodeer/i18n';
import { landsText } from './estimateWords';

const TODAY = '2027-03-10';
const design = { expected: '2027-04-04' as string | null, atPace: null as string | null, finish: '2027-02-28' };

describe('when a commitment’s own work is expected to land', () => {
  it('says the moved date with what it rests on, and nothing when it lands on its due date', () => {
    expect(landsText(en, 'en', design, { due: '2027-03-07' }, TODAY)).toBe('If the rest goes to plan, 4 Apr 2027');
    expect(landsText(ar, 'ar', design, { due: '2027-03-07' }, TODAY)).toBe('يُتوقَّع إنجازه في 4 أبريل 2027 إذا سار باقي العمل وفق الخطة');
    expect(landsText(en, 'en', design, { due: '2027-04-04' }, TODAY)).toBeNull();
  });

  it('gives a release’s milestone the release’s own forecast', () => {
    expect(landsText(en, 'en', { ...design, atPace: '2027-04-22' }, { due: '2027-04-29' }, TODAY)).toBe('22 April 2027 at the pace so far');
  });

  it('says a planned day that has passed as what it was', () => {
    expect(landsText(en, 'en', { ...design, expected: null }, { due: '2027-03-07' }, TODAY)).toBe('It was planned for 28 Feb 2027 and is not done.');
    expect(landsText(en, 'en', { ...design, expected: null, finish: '2027-04-01' }, { due: '2027-03-07' }, TODAY)).toBeNull();
  });
});
