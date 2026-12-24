import { describe, expect, it } from 'vitest';
import { deliveryOf, NO_REVIEW, ruleOf } from './deliver';

const today = '2027-03-10';
const rules = [
  { id: 'r1', label: '5 working days' },
  { id: 'r2', label: '10 working days' },
];
const sheet = { owedToParty: 'Wadi Ghaim Pharmacies', rules };
const at = { sheet, failed: false, day: today, today, chosen: null };

describe('marking a release delivered', () => {
  it('waits for the review rules, and says when they didn’t come', () => {
    expect(deliveryOf({ ...at, sheet: undefined, chosen: NO_REVIEW })).toEqual({ rules: [], waits: 'rules' });
    expect(deliveryOf({ ...at, sheet: undefined, failed: true })).toEqual({ rules: [], waits: 'rulesFailed' });
    expect(deliveryOf({ ...at, failed: true, chosen: 'r1' }).waits, 'a later try that failed takes nothing away').toBeNull();
  });

  it('chooses none of the rules by itself, and takes one of them or none', () => {
    expect(deliveryOf(at)).toEqual({ rules, waits: 'review' });
    expect(deliveryOf({ ...at, chosen: 'r2' }).waits).toBeNull();
    expect(deliveryOf({ ...at, chosen: NO_REVIEW }).waits).toBeNull();
    expect(deliveryOf({ ...at, chosen: 'gone' }).waits, 'a rule the contract no longer has').toBe('review');
    expect([ruleOf({ rules }, 'r2'), ruleOf({ rules }, NO_REVIEW), ruleOf({ rules }, null), ruleOf({ rules }, 'gone')]).toEqual(['r2', null, null, null]);
  });

  it('asks for a day that has come', () => {
    expect(deliveryOf({ ...at, day: null }).waits).toBe('day');
    expect(deliveryOf({ ...at, day: '2027-03-11' }).waits).toBe('day');
  });

  it('asks nothing of a review where nobody is owed the milestone or the contract gives no rule', () => {
    expect(deliveryOf({ ...at, sheet: { owedToParty: null, rules } })).toEqual({ rules: [], waits: null });
    expect(deliveryOf({ ...at, sheet: { ...sheet, rules: [] } })).toEqual({ rules: [], waits: null });
  });
});
