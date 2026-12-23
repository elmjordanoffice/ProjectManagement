import { describe, expect, it } from 'vitest';
import { actualLines, chancesLine, chancesMethod, outsideCard, outsideLine, releaseChancesLine, stretchRows, type ChancesForWords } from './foresightWords';
import { ar } from './messages/ar';
import { en } from './messages/en';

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

  it('gives its dates short, each on one line, for a screen that writes every date short, as the time machine does', () => {
    expect(chancesLine('en', chances({ m: 0 }), { dates: 'short' })).toBe(
      'If the rest went like each of the 8 four-week stretches so far, none would finish by the contract date, 31\u00a0Aug\u00a02027; the slowest would finish on 3\u00a0Feb\u00a02028.',
    );
    expect(chancesLine('en', chances({ m: 0 }))).toContain('31 August 2027');
  });

  it('says in Arabic "each of the four-week stretches so far", never "the last four weeks", with their count once', () => {
    expect(chancesLine('ar', chances({ m: 0 }))).toBe(
      'لو سار باقي العمل كما سارت كل واحدة من فترات الأسابيع الأربعة حتى الآن، وعددها 8، لما انتهى بحلول موعد العقد 31 أغسطس 2027 في أيٍّ منها، ولانتهى في أبطئها يوم 3 فبراير 2028.',
    );
    expect(chancesLine('ar', chances())).not.toContain('الماضية');
  });

  it('explains the method and lists the stretches newest first', () => {
    const m = chancesMethod('en', chances(), 'Go-live', 'manager')!;
    expect(m.title).toBe('How the chances are worked out');
    expect(m.stretchesTitle).toBe('8 four-week stretches.');
    // In Arabic, as section 5.3 writes it: «8 فترات من أربعة أسابيع», not "8 stretches of the four-week stretches".
    expect(chancesMethod('ar', chances(), 'Go-live', 'manager')!.stretchesTitle).toBe('8 فترات من أربعة أسابيع.');
    expect(chancesMethod('ar', chances({ k: 2 }), 'Go-live', 'manager')!.stretchesTitle).toBe('فترتان من أربعة أسابيع.');
    expect(m.replayBody).toContain('when Go-live would finish. 1 of the 8 finish by the contract date.');
    expect(m.stretchesBody).toContain('It ran from 34 to 59 days done in every 100 owed; in the last four weeks, 34 in every 100.');
    expect(m.critical).toBe('since the baseline: 73 days done in every 100 planned, against 73 for all work free to go ahead.');
    expect(chancesMethod('en', chances({ critical: null }), 'Go-live', 'manager')!.critical).toBe('The critical path has had too little planned work to measure yet.');
    const rows = stretchRows('en', chances());
    expect(rows.show).toBe('Show the 2 stretches');
    expect(rows.rows[0]!.line).toBe('7 February 2027 to 25 March 2027: 13.5 of the 40 days of work owed got done, 34 in every 100; it gives 3 February 2028.');
    expect(rows.rows[0]!.date).toBe('3 February 2028');
  });

  it('says "none" or "all" by the contract date, never "0 of 8" or "8 of 8"', () => {
    const late = [stretch('2027-03-25', '2028-02-03'), stretch('2027-03-18', '2028-01-20')];
    expect(chancesMethod('en', chances({ m: 0, k: 2, stretches: late }), 'Go-live', 'manager')!.replayBody).toMatch(/None of the 2 finishes by the contract date\.$/);
    const early = [stretch('2027-03-25', '2027-08-01'), stretch('2027-03-18', '2027-08-20')];
    expect(chancesMethod('en', chances({ m: 2, k: 2, stretches: early }), 'Go-live', 'manager')!.replayBody).toMatch(/All 2 finish by the contract date\.$/);
  });

  it('while too early, says how many stretches there are and how many are needed, and gives no date or count by the contract date', () => {
    const early = chances({ case: 'too_early', k: 5, m: null, fastest: null, slowest: null });
    const m = chancesMethod('en', early, 'Go-live', 'manager')!;
    expect(m.replayBody).toBe(
      "Once the project has eight stretches, Almodeer plays the rest of the Schedule at each one's pace, keeping the links and the project's working days, and reads when Go-live would finish. It has 5 so far, so no date is worked out from them yet.",
    );
    expect(m.replayBody).not.toMatch(/of the 5|by the contract date/);
    expect(chancesMethod('ar', early, 'Go-live', 'manager')!.replayBody).not.toMatch(/من أصل/);
    const rows = stretchRows('en', early).rows;
    expect(rows.every((r) => r.date === null)).toBe(true);
    expect(rows[0]!.line).toBe('7 February 2027 to 25 March 2027: 13.5 of the 40 days of work owed got done, 34 in every 100.');
  });

  it('tells the managers that check-ins are left out, and tells the sponsor, who is given none, nothing of them', () => {
    expect(chancesMethod('en', chances(), 'Go-live', 'manager')!.limits).toMatch(/^Owners' check-ins are not used, so saying "at risk" never moves these dates\. A stretch/);
    expect(chancesMethod('en', chances(), 'Go-live', 'other')!.limits).toMatch(/^A stretch in which less than 5 days/);
    for (const locale of ['en', 'ar'] as const) {
      const theirs = Object.values(chancesMethod(locale, chances(), 'Go-live', 'other')!).join(' ');
      expect(theirs).not.toMatch(/check-in|at risk|تقديرات المسؤولين|في خطر/);
    }
    // The line over the sponsor's list of commitments, too, speaks only of what the rows give.
    expect([en.commitments.listIntroDated, ar.commitments.listIntroDated].join(' ')).not.toMatch(/how sure|check-in|ثقة/);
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
    expect(outsideLine('en', { approach: 'step_by_step', n: 1 })).toBe('Too few finished projects to compare with: 3 are needed, and the organisation has 1 other finished project run step by step.');
    expect(outsideLine('en', { approach: 'step_by_step', n: 3, late: 3, min: 13, max: 45 })).toBe("Of our 3 other finished step-by-step projects, 3 finished after their first baseline's date, by 13 to 45 days.");
    expect(outsideLine('ar', { approach: 'step_by_step', n: 3, late: 3, min: 13, max: 45 })).toContain('بفارق بين 13 و 45 يومًا');
    expect(outsideLine('en', { approach: 'step_by_step', n: 3, late: 1, min: 34, max: 34 })).toBe("Of our 3 other finished step-by-step projects, 1 finished after their first baseline's date, by 34 days.");
  });

  it('counts two days as Arabic does after «بفارق» and «بين»', () => {
    const line = (min: number, max: number) => outsideLine('ar', { approach: 'step_by_step', n: 3, late: 1, min, max }).split('، ').at(-1);
    expect([line(1, 1), line(2, 2), line(3, 3), line(11, 11)]).toEqual(['بفارق يوم واحد.', 'بفارق يومين.', 'بفارق 3 أيام.', 'بفارق 11 يومًا.']);
    expect(line(1, 2)).toBe('بفارق بين 1 و يومين.');
  });

  it('titles its card with the answer, and says "none yet" rather than 0', () => {
    expect(outsideCard('en', { approach: 'step_by_step', n: 0 })).toMatchObject({ title: 'Too few finished projects to compare with', body: '3 are needed, and the organisation has no other finished project run step by step.' });
    // Another finished project may be there: only one run the same way is compared.
    expect(outsideCard('en', { approach: 'mixed', n: 0 }).body).toBe('3 are needed, and the organisation has no other finished project run with a mixed approach.');
    expect(outsideCard('ar', { approach: 'step_by_step', n: 0 }).body).toBe('يلزم 3 مشاريع، ولا مشروع منتهٍ آخر لدى المؤسسة سار خطوة بخطوة.');
    expect(outsideCard('ar', { approach: 'step_by_step', n: 2 }).body).toBe('يلزم 3 مشاريع، ولدى المؤسسة مشروعان منتهيان آخران سارا خطوة بخطوة.');
    expect(outsideCard('en', { approach: 'step_by_step', n: 3, late: 3, min: 13, max: 45 })).toMatchObject({ title: "Of our 3 other finished step-by-step projects, 3 finished after their first baseline's date, by 13 to 45 days.", body: null });
  });
});

describe('the project the outside view is read on', () => {
  it('is left out of what is counted, and every line says so', () => {
    const AGREES = /أخرى|آخر/;
    for (const n of [0, 1, 2]) {
      const card = outsideCard('en', { approach: 'step_by_step', n });
      expect([card.body, outsideLine('en', { approach: 'step_by_step', n })].every((s) => /\bother\b/.test(s!)), String(n)).toBe(true);
      expect([outsideCard('ar', { approach: 'step_by_step', n }).body, outsideLine('ar', { approach: 'step_by_step', n })].every((s) => AGREES.test(s!)), String(n)).toBe(true);
    }
    for (const n of [3, 5, 11, 100]) {
      for (const over of [{ late: 0 }, { late: 1, min: 34, max: 34 }, { late: 2, min: 13, max: 45 }]) {
        expect(outsideCard('en', { approach: 'step_by_step', n, ...over }).title).toContain(`Of our ${n} other finished`);
        expect(outsideCard('ar', { approach: 'step_by_step', n, ...over }).title).toMatch(AGREES);
      }
    }
    expect(outsideCard('en', { approach: 'flow', n: 1 }).body).toBe('3 are needed, and the organisation has 1 other finished project run in continuous flow.');
    expect(outsideCard('en', { approach: 'flow', n: 2 }).body).toBe('3 are needed, and the organisation has 2 other finished projects run in continuous flow.');
  });
});

describe('a task\'s actual dates (section 4)', () => {
  it('shows them, or says the Schedule\'s dates stand', () => {
    const unbroken = (lines: string[]) => lines.map((l) => l.replace(/\u00a0/g, ' '));
    expect(unbroken(actualLines('en', { actualStartOn: '2027-01-24', doneOn: '2027-02-04', percentComplete: 100, keptFrom: '2026-12-01' }))).toEqual(['Started 24 January 2027', 'Finished 4 February 2027']);
    expect(unbroken(actualLines('en', { actualStartOn: '2027-01-24', doneOn: '2027-02-04', percentComplete: 100, keptFrom: '2026-12-01' }, 'medium'))).toEqual(['Started 24 Jan 2027', 'Finished 4 Feb 2027']);
    expect(unbroken(actualLines('en', { actualStartOn: null, doneOn: null, percentComplete: 100, keptFrom: '2027-03-10' }))).toEqual(['Actual dates are kept from 10 March 2027; this one shows its Schedule dates.']);
    // Under the label «الفعلي», each part says only what it is: «البدء» and «الانتهاء».
    const ar = actualLines('ar', { actualStartOn: '2027-01-24', doneOn: '2027-02-04', percentComplete: 100, keptFrom: '2026-12-01' });
    expect(unbroken(ar)).toEqual(['البدء 24 يناير 2027', 'الانتهاء 4 فبراير 2027']);
    expect(ar.join(' · ')).not.toContain('الفعلي');
    // A part is kept on one line, its word with its date: no plain space inside it.
    expect(actualLines('en', { actualStartOn: '2027-01-24', doneOn: null, percentComplete: 40, keptFrom: '2026-12-01' })[0]).toBe('Started\u00a024\u00a0January\u00a02027');
    // Delivered on 28 October and marked done on 3 November, when its record began: it was finished on the day it was delivered.
    expect(unbroken(actualLines('en', { actualStartOn: '2026-11-03', doneOn: '2026-10-28', percentComplete: 100, keptFrom: '2026-03-10' }))).toEqual(['Finished 28 October 2026']);
  });
});
