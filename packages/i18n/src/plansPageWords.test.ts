import { describe, expect, it } from 'vitest';
import { planLacks } from './plansPageWords';

describe('what a plan lacks', () => {
  it('counts each kind of gap once, over all its sections', () => {
    const gaps = [
      { code: 'deliverable_without_acceptance', count: 5 },
      { code: 'risk_without_owner', count: 1 },
      { code: 'risk_without_owner', count: 2 },
    ];
    expect(planLacks('en', gaps)).toBe('5 deliverables have no acceptance criteria and 3 risks have no owner.');
    expect(planLacks('ar', gaps)).toBe('5 مُخرَجات بلا معايير قبول و 3 مخاطر بلا مسؤول.');
    expect(planLacks('en', [{ code: 'risk_without_response', count: 1 }])).toBe('1 risk has no response planned.');
  });
  it('says nothing of a plan that lacks nothing', () => {
    expect(planLacks('en', [])).toBeNull();
    expect(planLacks('ar', [])).toBeNull();
  });
});
