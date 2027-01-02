import { ar, en } from '@almodeer/i18n';
import { expect, it } from 'vitest';
import { citeList, optionLabel } from './decisionWords';

it('says an option worded by code in the reader’s language, and keeps every other option’s own words', () => {
  expect(optionLabel('ar', { id: 'change', label: 'Treat it as a change', coded: true })).toBe(ar.money.options.change.label);
  expect(optionLabel('ar', { id: 'deputy-1', label: 'Line up a second hosting company', coded: false })).toBe('Line up a second hosting company');
});

it('names a clause that an option cites in the app’s digits, and anything else by its label', () => {
  const cites = [{ kind: 'clause', label: '٨-٢' }, { kind: 'letter', label: 'The client’s letter' }];
  expect(citeList(en, 'en', cites)).toBe('clause 8-2; The client’s letter');
  expect(citeList(ar, 'ar', cites)).toBe('البند 8-2، The client’s letter');
});
