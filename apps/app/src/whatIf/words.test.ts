import { describe, expect, it } from 'vitest';
import { ar, en, noDateText } from '@almodeer/i18n';
import type { Finish, WhatIfPlan, WhatIfResult } from '@almodeer/domain';
import { compareGroups, type CompareColumn } from './compare';
import { amount, changeLine, compareSentence, firstSentence, lateBy, listSentence, paymentsNote, refusal } from './words';

const key = { taskId: 'k', name: 'Go-live', contract: '2027-08-31', source: 'Clause 4.4', dates: { earliest: '2027-10-04', likely: '2027-12-21' }, asIs: { earliest: '2027-09-26', likely: '2027-12-08' } };
const plan = { schedule: { tasks: [{ id: 'b', name: 'Build appointment booking' }] } } as unknown as Pick<WhatIfPlan, 'schedule'>;
/** The patient portal's finish as every page reads it, with what differs. */
const finish = (over: Partial<Finish>): Finish => ({
  today: '2027-03-10',
  key: { taskId: 'k', name: 'Go-live' },
  contract: { date: '2027-08-31', source: 'Clause 4.4' },
  finished: null,
  restToPlan: { on: '2027-09-26', days: 26 },
  atPace: { on: '2027-12-08', days: 99 },
  oneDate: false,
  noDate: null,
  ...over,
});
/** The words as read: without the invisible marks that keep a name's direction, and with plain spaces. */
const strip = (s: string) => s.replace(/[\u2066-\u2069\u2060]/g, '').replace(/\u00a0/g, ' ');

describe('a scenario’s first sentence (section 3.2)', () => {
  it('answers with the key date, how far it moves, and the commitments landing late', () => {
    const r = { key, base: 'plan' as const, headline: { date: '2027-10-04', asIs: '2027-09-26' }, late: 24 };
    // The date with what it rests on, and its distance in calendar days, as every other page counts distance in time.
    expect(strip(firstSentence(en.whatIf, 'en', r))).toBe('Go-live on 4 Oct 2027 if the rest goes to plan, 8 days later than the plan as it is; 24 commitments land after their due dates.');
    expect(strip(firstSentence(en.whatIf, 'en', { ...r, base: 'pace', headline: { date: '2027-11-20', asIs: '2027-12-08' }, late: 1 }))).toBe(
      'Go-live on 20 Nov 2027 at the pace so far, 18 days earlier than the plan as it is; 1 commitment lands after its due date.',
    );
    expect(strip(firstSentence(en.whatIf, 'en', { ...r, headline: { date: '2027-10-04', asIs: '2027-10-04' }, late: 0 }))).toBe('Go-live on 4 Oct 2027 if the rest goes to plan, the same day as the plan as it is; every commitment lands on its date.');
  });

  it('reads in Arabic with the plural forms and agreement, «و» apart from the digits after it', () => {
    const r = { key, base: 'plan' as const, headline: { date: '2027-10-08', asIs: '2027-09-26' }, late: 24 };
    const s = strip(firstSentence(ar.whatIf, 'ar', r));
    expect(s).toBe('«Go-live» في 8 أكتوبر 2027 إذا سار باقي العمل وفق الخطة، أي بعد الخطة كما هي بـ12 يومًا؛ و 24 التزامًا تقع بعد مواعيد استحقاقها.');
    expect(strip(firstSentence(ar.whatIf, 'ar', { ...r, late: 3 }))).toContain('و 3 التزامات تقع بعد مواعيد استحقاقها');
    expect(strip(firstSentence(ar.whatIf, 'ar', { ...r, late: 0 }))).toContain('وكل التزام يقع في موعده');
  });

  it('keeps a short key date’s name on one line: «Go-live» never breaks at its hyphen', () => {
    const r = { key, base: 'plan' as const, headline: { date: '2027-10-04', asIs: '2027-09-26' }, late: 24 };
    expect(firstSentence(ar.whatIf, 'ar', r)).toContain('Go-\u2060live');
  });

  it('says when the pace gives no date yet', () => {
    expect(firstSentence(en.whatIf, 'en', { key, base: 'pace', headline: null, late: 0 })).toBe(en.whatIf.sentence.noPace);
  });
});

describe('the list’s answer', () => {
  it('counts the scenarios, then says when the plan as it is finishes and what that rests on, never the plan’s untouched date', () => {
    const asIs = finish({});
    expect(strip(listSentence(en.whatIf, 'en', 3, asIs))).toBe('3 scenarios kept. The plan as it is finishes Go-live on 26 Sep 2027 if the rest goes to plan.');
    expect(strip(listSentence(en.whatIf, 'en', 0, asIs))).toBe('No scenario kept yet. The plan as it is finishes Go-live on 26 Sep 2027 if the rest goes to plan.');
    expect(strip(listSentence(ar.whatIf, 'ar', 4, asIs))).toBe('في القائمة 4 سيناريوهات. تُنهي الخطة كما هي «Go-live» في 26 سبتمبر 2027 إذا سار باقي العمل وفق الخطة.');
  });

  it('says of a finished project when it finished, and with no date to give, why', () => {
    const done = finish({ key: { taskId: 'k', name: 'Go-live' }, contract: { date: '2026-09-30', source: 'Clause 4.3' }, finished: { on: '2026-10-28', days: 28 }, restToPlan: null, atPace: null });
    expect(strip(listSentence(en.whatIf, 'en', 0, done))).toBe('Finished on 28 October 2026, 28 days after its contract date, 30 September 2026.');
    expect(strip(listSentence(en.whatIf, 'en', 2, done))).toBe('2 scenarios kept. Finished on 28 October 2026, 28 days after its contract date, 30 September 2026.');
    expect(strip(listSentence(ar.whatIf, 'ar', 0, done))).toContain('انتهى في 28 أكتوبر 2026، بعد موعد العقد');
    expect(listSentence(en.whatIf, 'en', 0, finish({ restToPlan: null, atPace: null, noDate: 'no_schedule' }))).toBe(`No scenario kept yet. ${noDateText('en', 'no_schedule')}`);
  });
});

describe('money in one form', () => {
  it('writes an amount as the budget does: "SAR 24,000.00", «24,000.00 ريال»', () => {
    const money = { money: { currency: 'SAR', digits: 2, forecastMinor: null } };
    expect(amount('en', money, '2400000')).toBe('SAR 24,000.00');
    expect(amount('ar', money, '2400000')).toBe('24,000.00 ريال');
  });
});

describe('a date past its contract date, in words', () => {
  it('says how many days after its date it falls', () => {
    expect(strip(lateBy(en.whatIf, 'en', '2027-08-31', '2027-09-26'))).toBe('26 days after its date');
    expect(strip(lateBy(ar.whatIf, 'ar', '2027-08-31', '2027-09-26'))).toBe('بعد موعده بـ26 يومًا');
  });
});

describe('a change in a line', () => {
  it('reads from the names an applied scenario kept, when the plan no longer holds the link', () => {
    const names = {
      schedule: {
        tasks: [
          { id: 't1', name: 'Build appointment booking' },
          { id: 't2', name: 'UX design and clickable prototype' },
        ],
        links: [{ id: 'l1', predecessorId: 'x', successorId: 't1' }],
      },
      dependencies: [],
      assumptions: [],
      clientDuties: [],
      lines: [],
      money: null,
    };
    expect(strip(changeLine(en.whatIf, 'en', { kind: 'overlap', linkId: 'l1', fromTaskId: 't2', percent: 50 }, names))).toBe(
      'Build appointment booking starts when UX design and clickable prototype is 50% done',
    );
  });
});

describe('a refused apply (gate item 11)', () => {
  it('names who changed which task', () => {
    expect(strip(refusal(en.whatIf, 'en', [{ taskId: 'b', name: 'Build appointment booking', by: 'Hana Aziz' }], plan, 'apply'))).toBe(
      'Since this was worked out, Hana Aziz changed Build appointment booking. Work it out again before applying.',
    );
    expect(strip(refusal(en.whatIf, 'en', [{ taskId: null, name: null, by: null, calendar: true }], plan, 'undo'))).toBe('Since this was applied, the project calendar changed. Nothing was put back.');
  });

  it('keeps the person’s name on one line in Arabic, so a phone never splits it', () => {
    const line = refusal(ar.whatIf, 'ar', [{ taskId: 'b', name: 'Build appointment booking', by: 'Hana Aziz' }], plan, 'apply').replace(/[\u2066-\u2069]/g, '');
    expect(line).toContain('بيد Hana\u00A0Aziz.');
  });

  it('says the history names no one, rather than naming whoever applied it, when the change since has no one named', () => {
    expect(strip(refusal(en.whatIf, 'en', [{ taskId: 'b', name: 'Build appointment booking', by: null }], plan, 'undo'))).toBe(
      'Since this was applied, Build appointment booking changed, and the project’s history does not say who changed it. Nothing was put back.',
    );
    // Two tasks changed by different people, or one by no one: no single person is named for both.
    const two = [
      { taskId: 'b', name: 'Build appointment booking', by: 'Hana Aziz' },
      { taskId: 'c', name: 'Write the operations handbook', by: null },
    ];
    expect(strip(refusal(en.whatIf, 'en', two, plan, 'apply'))).toBe(
      'Since this was worked out, Build appointment booking, Write the operations handbook changed, and the project’s history does not say who changed it. Work it out again before applying.',
    );
  });

  it('names what changed when a change can no longer be applied at all', () => {
    expect(refusal(en.whatIf, 'en', [{ taskId: 'x', name: null, by: null, reason: 'gone' }], plan, 'apply')).toBe(en.whatIf.apply.refusedGone);
    expect(strip(refusal(en.whatIf, 'en', [{ taskId: 'b', name: 'Build appointment booking', by: null, reason: 'summary' }], plan, 'apply'))).toBe(
      'Since this was worked out, Build appointment booking has tasks under it, and its dates come from them. Work it out again before applying.',
    );
    expect(strip(refusal(en.whatIf, 'en', [{ taskId: null, name: 'Hosting approval', by: null, entry: true, entryId: 'e' }], plan, 'apply'))).toBe(
      'Since this was worked out, Hosting approval is linked to another task, to none, or is no longer open. Work it out again before applying.',
    );
    expect(strip(refusal(ar.whatIf, 'ar', [{ taskId: 'b', name: 'Build appointment booking', by: null, reason: 'kind' }], plan, 'apply'))).toContain('بين مَعلَم ومهمة');
  });
});

/** A result with just what Compare reads. */
function result(over: { earliest: string; likely: string | null; late: number; milestonesLate?: number; unread?: WhatIfResult['money']['unread'] }): WhatIfResult {
  return {
    today: '2027-03-10',
    key: { ...key, dates: { earliest: over.earliest, likely: over.likely } },
    commitments: { late: Array.from({ length: over.late }, (_, i) => ({ taskId: `c${i}` })), backOnDates: [], asIsLate: 24 },
    // The first is already past; a date met late is done and is not counted.
    milestones: [
      ...Array.from({ length: over.milestonesLate ?? 0 }, (_, i) => ({ dates: { earliest: '2027-09-01' }, deadline: i === 0 ? '2027-03-07' : '2027-08-01', done: false })),
      { dates: { earliest: '2027-02-10' }, deadline: '2027-02-01', done: true },
    ],
    money: { payments: [], costs: [], penalties: [], forecastMinor: null, withCostsMinor: null, unread: over.unread },
  } as unknown as WhatIfResult;
}

describe('comparing (section 6.6)', () => {
  const columns: CompareColumn[] = [
    { id: null, name: 'The plan as it is', note: null, result: result({ earliest: '2027-09-26', likely: '2027-12-08', late: 24, milestonesLate: 5 }) },
    { id: 'a', name: 'Start the build while the design is reviewed', note: null, result: result({ earliest: '2027-08-31', likely: '2027-11-03', late: 21, milestonesLate: 2 }) },
    { id: 'b', name: 'Holidays from 16 to 20 May 2027', note: null, result: result({ earliest: '2027-10-03', likely: '2027-12-15', late: 24, milestonesLate: 5 }) },
  ];
  const project = { money: { currency: 'SAR', digits: 2, forecastMinor: null } };

  it('names the first to finish and the one keeping most commitments, in facts, read if the rest goes to plan', () => {
    expect(strip(compareSentence(en.whatIf, 'en', 'Go-live', columns.slice(1))!)).toBe(
      'If the rest goes to plan, “Start the build while the design is reviewed” finishes Go-live first, on 31 Aug 2027, and keeps the most commitments on their dates.',
    );
    expect(compareSentence(en.whatIf, 'en', 'Go-live', [])).toBeNull();
  });

  it('reads each row at one date basis, grouped under it, with how far each scenario is from the plan as it is', () => {
    const groups = compareGroups(en.whatIf, 'en', columns, project);
    expect(groups.map((g) => [g.title, g.rows.map((r) => r.key)])).toEqual([
      ['If the rest goes to plan', ['key', 'milestonesLate', 'commitmentsLate', 'payments', 'penaltyFull', 'penaltyPart']],
      ['At the pace so far', ['keyPace', 'penaltyFullPace', 'penaltyPartPace']],
      ['Money', ['costs']],
    ]);
    const [keyRow, milestones, commitments] = groups[0]!.rows;
    expect(keyRow!.cells.map((c) => [strip(c.lines[0]!), c.late, c.diff])).toEqual([
      ['26 Sep 2027', true, null],
      ['31 Aug 2027', false, '26 days earlier'],
      ['3 Oct 2027', true, '7 days later'],
    ]);
    expect(strip(keyRow!.cells[0]!.lateWords!)).toBe('26 days after its date');
    expect(milestones!.label).toBe('Contract dates after their day');
    expect(milestones!.cells.map((c) => [c.lines, c.diff])).toEqual([
      [['5', '1 contract date already missed', '4 contract dates expected to be missed'], null],
      [['2', '1 contract date already missed', '1 contract date expected to be missed'], '3 fewer'],
      [['5', '1 contract date already missed', '4 contract dates expected to be missed'], 'No change'],
    ]);
    expect(commitments!.cells.map((c) => [c.lines[0], c.diff])).toEqual([
      ['24 commitments', null],
      ['21 commitments', '3 fewer'],
      ['24 commitments', 'No change'],
    ]);
    // No penalty date named yet: every penalty row says so.
    expect(groups[1]!.rows[1]!.cells[0]!.lines).toEqual(['Not counted until its date is named']);
  });

  it('says why the payments and the penalty have no figure, and "None" only of what was compared', () => {
    const read = (locale: 'en' | 'ar', unread: WhatIfResult['money']['unread']) => {
      const rows = compareGroups(locale === 'ar' ? ar.whatIf : en.whatIf, locale, [{ ...columns[0]!, result: result({ earliest: '2027-09-26', likely: null, late: 0, unread }) }], project)[0]!.rows;
      return ['payments', 'penaltyFull'].map((k) => rows.find((x) => x.key === k)!.cells[0]!.lines[0]);
    };
    expect(read('en', { payments: 'fee', instalments: [], penalties: 'fee' })).toEqual(['Not worked out until the fee is confirmed', 'Not counted until the fee is confirmed']);
    expect(read('ar', { payments: 'fee', instalments: [], penalties: 'fee' })).toEqual(['لا تُحسب قبل تأكيد الأتعاب', 'لا تُحتسب قبل تأكيد الأتعاب']);
    expect(read('en', { payments: null, instalments: [], penalties: null })).toEqual(['None', 'Not counted until its date is named']);
    expect(read('en', { payments: null, instalments: ['Contract signature'], penalties: 'none' })).toEqual(['None of those compared', 'No delay penalty is confirmed']);
  });
});

describe('payments that do not move (section 6.4)', () => {
  it('says "No payment moves" only when every instalment was compared, and otherwise why it cannot', () => {
    const say = (locale: 'en' | 'ar', unread: WhatIfResult['money']['unread']) => paymentsNote(locale === 'ar' ? ar.whatIf : en.whatIf, locale, { payments: [], unread }).map(strip);
    expect(say('en', { payments: null, instalments: [], penalties: null })).toEqual(['No payment moves.']);
    expect(say('en', { payments: 'fee', instalments: [], penalties: 'fee' })).toEqual(['The contract’s fee is not confirmed yet, so payments can’t be worked out.']);
    expect(say('ar', { payments: 'fee', instalments: [], penalties: 'fee' })).toEqual(['لم تُؤكَّد أتعاب العقد بعد، فلا يمكن حساب الدفعات.']);
    expect(say('en', { payments: 'terms', instalments: [], penalties: 'none' })).toEqual(['No payment term is confirmed, so there is no payment to compare.']);
    expect(say('en', { payments: null, instalments: ['Contract signature'], penalties: null })).toEqual([
      'No payment that could be compared moves.',
      '1 instalment could not be compared, because the plan has no milestone for it or the contract gives no share of the fee: Contract signature.',
    ]);
    // An applied scenario kept before this was recorded does not know what was compared.
    expect(say('en', undefined)).toEqual(['No payment that could be compared moves.']);
  });
});
