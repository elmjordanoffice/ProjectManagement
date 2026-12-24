import { describe, expect, it } from 'vitest';
import { kickoffHeld, kickoffStands, planLacks } from './plansPageWords';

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

describe('the kick-off and its two papers', () => {
  const en = { locale: 'en', today: '2027-03-10' } as const;
  const ar = { locale: 'ar', today: '2027-03-10' } as const;
  const drafted = { charterApproved: true, run: 'succeeded', written: true, sentOn: null } as const;
  it('says the day it was held, or that the work has started, and nothing while it is ahead', () => {
    expect(kickoffHeld(en, { on: '2027-01-21' })).toBe('Held on 21\u00a0January');
    expect(kickoffHeld(ar, { on: '2027-01-21' })).toBe('عُقد في 21\u00a0يناير');
    expect(kickoffHeld(en, { on: null })).toBe('The work has started');
    expect(kickoffHeld(en, null)).toBeNull();
  });
  it('waits for nothing once it was held', () => {
    const of = (kind: 'kickoff_outline' | 'client_email', over = {}) => [false, true].map((held) => kickoffStands(en, { ...drafted, kind, held, ...over }));
    expect(of('kickoff_outline')).toEqual(['Drafted', 'Written for it']);
    expect(of('client_email')).toEqual(['Drafted, not sent', 'Not marked as sent']);
    expect(of('client_email', { sentOn: '2027-01-18' })).toEqual(['Sent 18\u00a0January', 'Sent 18\u00a0January']);
    expect(of('kickoff_outline', { written: false, run: null })).toEqual(['Not written yet', 'Not written']);
    expect(of('kickoff_outline', { written: false, run: null, charterApproved: false })).toEqual(['Waits for the charter', 'Not written']);
  });
});
