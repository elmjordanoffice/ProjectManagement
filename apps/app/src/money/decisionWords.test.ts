import { ar } from '@almodeer/i18n';
import { expect, it } from 'vitest';
import { optionLabel } from './decisionWords';

it('says an option worded by code in the reader’s language, and keeps every other option’s own words', () => {
  expect(optionLabel('ar', { id: 'change', label: 'Treat it as a change', coded: true })).toBe(ar.money.options.change.label);
  expect(optionLabel('ar', { id: 'deputy-1', label: 'Line up a second hosting company', coded: false })).toBe('Line up a second hosting company');
});
