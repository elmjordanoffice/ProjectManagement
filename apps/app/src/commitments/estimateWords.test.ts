import { describe, expect, it } from 'vitest';
import { ar, en, FSI, PDI } from '@almodeer/i18n';
import { estimateStatus, ownerSays, reasonText } from './estimateWords';

const plain = (s: string | null) => s?.replaceAll(FSI, '').replaceAll(PDI, '') ?? null;

describe('what an owner answered, and on what day', () => {
  it('says that the date is the day they said it', () => {
    expect(ownerSays('en', en, 'likely', '2027-03-02')).toBe('Likely, said on 2 March');
    expect(ownerSays('ar', ar, 'likely', '2027-03-02')).toBe('مرجّح، قيل ذلك في 2 مارس');
  });

  it('does not wait for a check-in from someone who has no account to give one', () => {
    const none = { kept: false, doneOn: null, confidence: null, confidenceOn: null, expectedOn: null, stale: false };
    expect(estimateStatus('en', en, { ...none, canCheckIn: true }).label).toBe('No check-in yet');
    expect(estimateStatus('en', en, { ...none, canCheckIn: false }).label).toBe('No account');
    expect(estimateStatus('ar', ar, { ...none, canCheckIn: false }).label).toBe('لا حساب');
    // What the manager recorded for them is their answer, account or not.
    expect(estimateStatus('en', en, { ...none, confidence: 'sure', confidenceOn: '2027-03-02', canCheckIn: false }).label).toBe('Sure, said on 2 March');
  });
});

describe('work that is done', () => {
  it('says the day it was done, never that it was kept to its date, and only that it is done with no day recorded', () => {
    const done = { kept: true, doneOn: '2026-10-28', confidence: 'sure' as const, confidenceOn: '2026-10-20', expectedOn: null, stale: false };
    expect(estimateStatus('en', en, done)).toEqual({ tone: 'green', label: 'Done 28 Oct 2026' });
    expect(plain(estimateStatus('ar', ar, done).label)).toBe('أُنجز في 28 أكتوبر 2026');
    expect(estimateStatus('en', en, { ...done, doneOn: null }).label).toBe('Done');
  });
});

describe('a milestone delivered and waiting for its party', () => {
  it('says the day it was delivered, and nothing its owner said of when it would land', () => {
    const waiting = { kept: false, doneOn: null, delivered: { on: '2027-03-05', daysAfter: 0, to: 'client' as const }, confidence: null, confidenceOn: null, expectedOn: null, stale: false };
    expect(estimateStatus('en', en, waiting)).toEqual({ tone: 'grey', label: 'Delivered on 5 Mar 2027' });
    expect(plain(estimateStatus('ar', ar, waiting).label)).toBe('سُلِّم في 5 مارس 2027');
  });
});

describe('the reason a held-up commitment shows', () => {
  const people: Record<string, string> = { yousef: 'Yousef Karim', dana: 'Dana Yassin' };
  const nameOf = (id: string) => people[id] ?? '';
  const integration = {
    kept: false,
    heldUp: true,
    reasons: ['held_up'] as const,
    owners: [{ personId: 'yousef' }],
    heldUpBy: [{ taskId: 'sdd', name: 'Write the solution design document', owners: ['yousef'], daysLate: 24 }],
  };

  it('never says that Yousef is held up by Yousef', () => {
    expect(reasonText('en', integration, nameOf)).toBe('Waits for Write the solution design document, 24 days late');
    expect(plain(reasonText('ar', integration, nameOf))).toBe('ينتظر «Write the solution design document»، فات موعده قبل 24 يومًا');
    expect(reasonText('en', integration, nameOf, 'yousef')).toBe('Waits for your own Write the solution design document (24 days late)');
    // Another owner's row still names him.
    expect(reasonText('en', { ...integration, owners: [{ personId: 'dana' }] }, nameOf)).toBe('Held up by Write the solution design document (Yousef Karim, 24 days late)');
  });
});
