import { describe, expect, it } from 'vitest';
import type { ReportKind } from '@almodeer/domain';
import { beginsOn } from './compose';

describe('the day on which a report’s period begins by itself (docs/reports-and-sponsor.md section 12.2)', () => {
  const START = '2027-01-10';
  const all = (to: string, given: string | null): Record<ReportKind, string> => {
    const on = (kind: ReportKind) => beginsOn(kind, to, given, START);
    return { weekly_status: on('weekly_status'), monthly: on('monthly'), steering_pack: on('steering_pack'), sponsor_summary: on('sponsor_summary'), client_progress: on('client_progress'), milestone_closure: on('milestone_closure') };
  };

  it('is each kind’s own until its readers were given one', () => {
    expect(all('2027-03-10', null)).toEqual({ weekly_status: '2027-03-04', monthly: '2027-03-01', steering_pack: '2027-03-01', sponsor_summary: '2027-03-10', client_progress: START, milestone_closure: START });
  });

  it('is the day after the last one given ends, whenever that was, but for a milestone or the whole project', () => {
    const next = { weekly_status: '2027-02-25', monthly: '2027-02-25', steering_pack: '2027-02-25', sponsor_summary: '2027-02-25', client_progress: '2027-02-25' };
    expect(all('2027-03-10', '2027-02-24')).toEqual({ ...next, milestone_closure: START });
  });

  it('is never after the day on which it ends', () => {
    expect(Object.values(all('2027-03-10', '2027-03-10'))).toEqual(['2027-03-10', '2027-03-10', '2027-03-10', '2027-03-10', '2027-03-10', START]);
    expect(beginsOn('client_progress', '2027-01-05', null, START)).toBe('2027-01-05');
    expect(beginsOn('client_progress', '2027-01-05', null, null)).toBe('2027-01-05');
  });
});
