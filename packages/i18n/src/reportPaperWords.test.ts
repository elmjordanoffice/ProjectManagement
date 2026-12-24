import { expect, it } from 'vitest';
import { changedByHand, typedFigure } from './reportPaperWords';

const plain = (words: string) => words.replaceAll('\u00a0', ' ').replace(/[\u2066-\u2069]/g, '');

it('says who changed a figure by hand, and only that it was changed where the organisation no longer knows them', () => {
  expect((['en', 'ar'] as const).map((l) => plain(changedByHand(l, 'Hana Aziz')))).toEqual(['Changed by hand by Hana Aziz.', 'غيّره باليد Hana Aziz.']);
  expect((['en', 'ar'] as const).map((l) => plain(changedByHand(l, null)))).toEqual(['Changed by hand.', 'غُيّر باليد.']);
  const figure = { value: '45%', counted: '42%' };
  expect(plain(typedFigure('en', { ...figure, by: 'Hana Aziz' }))).toBe('You see 45% because Hana Aziz changed it. The records say 42%.');
  expect(plain(typedFigure('en', { ...figure, by: null }))).toBe('You see 45% because it was changed by hand. The records say 42%.');
  expect(plain(typedFigure('ar', { ...figure, by: null }))).toBe('يظهر هنا 45% لأنه غُيّر باليد. في السجلات 42%.');
});
