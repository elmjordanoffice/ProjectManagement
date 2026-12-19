import { describe, expect, it } from 'vitest';
import { actualLines, chancesLine, chancesMethod, outsideLine, releaseChancesLine, stretchRows, type ChancesForWords } from './foresightWords';

const stretch = (to: string, finish: string, beyond = false) => ({ from: '2027-02-07', to, doneDays: 13.5, plannedDays: 40, pace: 0.34, finish, beyond });
const chances = (over: Partial<ChancesForWords> = {}): ChancesForWords => ({
  case: 'chances',
  k: 8,
  m: 3,
  contract: '2027-08-31',
  fastest: '2027-08-20',
  slowest: '2028-02-03',
  slowestBeyond: false,
  percent: null,
  firstStart: '2027-01-10',
  keptFrom: '2026-12-01',
  historyLate: false,
  stretches: [stretch('2027-03-25', '2028-02-03'), stretch('2027-03-18', '2027-08-20')],
  paces: { lowest: 0.34, highest: 0.59, last: 0.34 },
  critical: { value: 0.73 },
  allPace: 0.73,
  ...over,
});

describe('the chances in words (docs/foresight.md sections 5.2 to 5.4)', () => {
  it('says when it is too early, in both languages', () => {
    expect(chancesLine('en', chances({ case: 'too_early', k: 5 }))).toBe('Too early for chances: they need eight four-week stretches of work, and this project has 5.');
    expect(chancesLine('ar', chances({ case: 'too_early', k: 5 }))).toBe('من السابق لأوانه حساب الفرص: يلزم ثماني فترات عمل من أربعة أسابيع، ولدى هذا المشروع 5 فترات.');
    expect(chancesLine('en', chances({ case: 'too_early', k: 1, historyLate: true, keptFrom: '2027-02-01' }))).toBe(
      'Too early for chances: they need eight four-week stretches of work, and this project has 1 stretch since its progress began to be kept on 1 February 2027.',
    );
    expect(chancesLine('en', chances({ case: 'none' }))).toBeNull();
  });

  it('gives m of k by the contract date and the slowest date', () => {
    expect(chancesLine('en', chances())).toBe('If the rest went like each of the 8 four-week stretches so far, 3 would finish by the contract date, 31 August 2027, and the slowest on 3 February 2028.');
    expect(chancesLine('en', chances({ m: 0 }))).toBe('If the rest went like each of the 8 four-week stretches so far, none would finish by the contract date, 31 August 2027; the slowest would finish on 3 February 2028.');
    expect(chancesLine('en', chances({ m: 8 }))).toBe('If the rest went like each of the 8 four-week stretches so far, all would finish by the contract date, 31 August 2027; the slowest on 3 February 2028.');
    expect(chancesLine('en', chances({ m: null, contract: null }))).toBe('If the rest went like each of the 8 four-week stretches so far, the fastest would finish on 20 August 2027 and the slowest on 3 February 2028.');
    expect(chancesLine('en', chances({ k: 20, m: 13, percent: { value: 65, bound: 'about' } }))).toMatch(/\(about 65% of them\)$/);
    expect(chancesLine('en', chances({ slowestBeyond: true }))).toBe(
      'If the rest went like each of the 8 four-week stretches so far, 3 would finish by the contract date, 31 August 2027, and the slowest would take more than five times as long as planned.',
    );
    expect(chancesLine('ar', chances())).toContain('في 3 منها');
  });

  it('explains the method and lists the stretches newest first', () => {
    const m = chancesMethod('en', chances(), 'Go-live')!;
    expect(m.title).toBe('How the chances are worked out');
    expect(m.stretchesTitle).toBe('8 four-week stretches.');
    expect(m.replayBody).toContain('when Go-live would finish. 1 of the 8 finish by the contract date.');
    expect(m.critical).toBe('since the baseline: 0.73, against 0.73 for all work free to go ahead.');
    expect(chancesMethod('en', chances({ critical: null }), 'Go-live')!.critical).toBe('The critical path has had too little planned work to measure yet.');
    const rows = stretchRows('en', chances());
    expect(rows.show).toBe('Show the 2 stretches');
    expect(rows.rows[0]!.line).toBe('7 Feb 2027 to 25 Mar 2027: 13.5 days of work of 40 days of work, a pace of 0.34; 3 February 2028.');
  });
});

describe('a release\'s chances (section 5.5)', () => {
  it('needs five closed sprints, then counts each replayed', () => {
    const base = { case: 'too_early' as const, cadence: 'sprints' as const, k: 4, m: null, due: '2027-07-01', slowest: null, nothing: 0 };
    expect(releaseChancesLine('en', base, 'Release 2')).toBe('Too early for chances: they need five closed sprints, and 4 have closed.');
    expect(releaseChancesLine('en', { ...base, case: 'chances', k: 5, m: 2, slowest: '2027-08-12' }, 'Release 2')).toBe(
      'If every sprint from now went like each of the last 5, Release 2 would be done by its due date, 1 July 2027, in 2 of them, and at the slowest by 12 August 2027.',
    );
  });

  it('says a nearly empty sprint takes more than five times their average, with no far-off date', () => {
    const beyond = { case: 'chances' as const, cadence: 'sprints' as const, k: 5, m: 4, due: '2027-07-01', slowest: '2028-02-24', slowestBeyond: true, nothing: 0 };
    expect(releaseChancesLine('en', beyond, 'Release 2')).toBe(
      'If every sprint from now went like each of the last 5, Release 2 would be done by its due date, 1 July 2027, in 4 of them, and at the slowest would take more than five times as many sprints as their average.',
    );
    expect(releaseChancesLine('ar', beyond, 'الإصدار 2')).toContain('أكثر من خمسة أضعاف عدد الدورات');
  });
});

describe('the outside view (section 5.6)', () => {
  it('says too few below three, and gives counts and a range from three', () => {
    expect(outsideLine('en', { approach: 'step_by_step', n: 1 })).toBe('Too few finished projects to compare with: 3 are needed, and the organisation has 1.');
    expect(outsideLine('en', { approach: 'step_by_step', n: 3, late: 3, min: 9, max: 31 })).toBe("Of our 3 finished step-by-step projects, 3 finished after their first baseline's date, by 9 to 31 working days.");
    expect(outsideLine('ar', { approach: 'step_by_step', n: 3, late: 3, min: 9, max: 31 })).toContain('بفارق بين 9 و31 يوم عمل');
  });
});

describe('a task\'s actual dates (section 4)', () => {
  it('shows them, or says the Schedule\'s dates stand', () => {
    expect(actualLines('en', { actualStartOn: '2027-01-24', actualFinishOn: '2027-02-04', percentComplete: 100, keptFrom: '2026-12-01' })).toEqual(['Started 24 January 2027', 'Finished 4 February 2027']);
    expect(actualLines('en', { actualStartOn: null, actualFinishOn: null, percentComplete: 100, keptFrom: '2027-03-10' })).toEqual(['Actual dates are kept from 10 March 2027; this one shows its Schedule dates.']);
    expect(actualLines('ar', { actualStartOn: '2027-01-24', actualFinishOn: null, percentComplete: 40, keptFrom: '2026-12-01' })[0]).toContain('البدء الفعلي');
  });
});
