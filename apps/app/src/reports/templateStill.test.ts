import { expect, it } from 'vitest';
import { templateStill } from './templateStill';

it('sends back a template that is still offered, and none in place of one retired while the sheet was open', () => {
  expect(templateStill([{ id: 'now' }, { id: 'other' }], 'now')).toBe('now');
  expect(templateStill([{ id: 'now' }], 'retired')).toBeNull();
  expect(templateStill([], 'retired')).toBeNull();
  expect(templateStill([{ id: 'now' }], null)).toBeNull();
});
