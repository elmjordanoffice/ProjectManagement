import { describe, expect, it } from 'vitest';
import { ar, en } from '@almodeer/i18n';
import type { ReviewFact } from '@almodeer/domain';
import { decisionName, milestoneName, outcomeLine, recordName } from './reviewNames';

const fact = (kind: ReviewFact['record']['kind'], name: string | null, signOn: string | null, eventOn: string): ReviewFact => ({ id: 'F1', kind: 'risk_before', record: { kind, id: 'x', name }, signOn, eventOn });

describe('a private review’s records with no name (docs/foresight.md section 9.2)', () => {
  it('shows a record by its own name where it has one', () => {
    expect(recordName(en, 'en', fact('task', 'Write the solution design document', null, '2027-02-14'))).toBe('Write the solution design document');
  });

  it('shows one whose name would name someone by its kind and date, in both languages', () => {
    expect(recordName(en, 'en', fact('task', null, null, '2027-02-14'))).toBe('Commitment due on 14 February 2027');
    expect(recordName(en, 'en', fact('risk', null, '2027-01-20', '2027-03-01'))).toBe('Risk raised on 20 January 2027');
    expect(recordName(en, 'en', fact('issue', null, null, '2027-02-20'))).toBe('Issue raised on 20 February 2027');
    expect(recordName(en, 'en', fact('decision', null, '2027-02-24', '2027-03-01'))).toBe('Decision of 24 February 2027');
    expect(milestoneName(en, 'en', { name: null, on: '2027-06-15' })).toBe('Milestone of 15 June 2027');
    expect(milestoneName(en, 'en', { name: 'Go-live', on: '2027-08-31' })).toBe('Go-live');
    expect(decisionName(en, 'en', { name: null, on: '2027-02-24' })).toBe('Decision of 24 February 2027');
    expect(recordName(ar, 'ar', fact('issue', null, null, '2027-02-20'))).toMatch(/^مشكلة سُجّلت في /);
    expect(milestoneName(ar, 'ar', { name: null, on: '2027-06-15' })).toMatch(/^معلَم موعده /);
  });

  it('says an outcome was recorded when its words cannot be kept, and none when none was', () => {
    expect(outcomeLine(en, 'en', { outcome: null, outcomeOn: '2027-03-02' })).toBe('How it turned out was recorded on 2 March 2027.');
    expect(outcomeLine(en, 'en', { outcome: null, outcomeOn: null })).toBe('No outcome recorded yet.');
    expect(outcomeLine(en, 'en', { outcome: 'Went well.', outcomeOn: '2027-03-02' })).toBe('How it turned out, recorded on 2 March 2027: Went well.');
  });
});
