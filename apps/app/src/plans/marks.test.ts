import { describe, expect, it } from 'vitest';
import type { PlanMark, TableRow } from '@almodeer/domain';
import { twoDays } from './marks';

const mark: PlanMark = { kind: 'two_dates', section: 'deliverables', entryId: 'uat', column: 'due', name: 'Release for user acceptance testing', due: '2027-06-15', source: 'Clause 4.3', other: { date: '2027-06-22', source: 'Annex B, M4' } };
const row = (due: string, id = 'uat'): TableRow => ({ id, cells: { deliverable: 'Release for user acceptance testing', due }, origin: 'contract', refs: [], why: null, check: null });

describe('the two days of a line of a plan', () => {
  it('stand while the line holds one of them, whichever it is', () => {
    expect(twoDays([mark], 'deliverables', row('2027-06-15'), 'due')).toBe(mark);
    expect(twoDays([mark], 'deliverables', row('2027-06-22'), 'due')).toBe(mark);
  });

  it('are gone once somebody typed another day, and are never those of another line or column', () => {
    expect(twoDays([mark], 'deliverables', row('2027-06-30'), 'due')).toBeNull();
    expect(twoDays([mark], 'deliverables', row(''), 'due')).toBeNull();
    expect(twoDays([mark], 'deliverables', row('2027-06-15', 'other'), 'due')).toBeNull();
    expect(twoDays([mark], 'deliverables', row('2027-06-15'), 'deliverable')).toBeNull();
    expect(twoDays([mark], 'milestones', row('2027-06-15'), 'due')).toBeNull();
  });
});
