import { describe, expect, it } from 'vitest';
import { ar, en } from '@almodeer/i18n';
import type { WhatIfPlan, WhatIfResult } from '@almodeer/domain';
import { amount, changeLine, firstSentence, paymentsNote, refusal } from './words';

const key = { taskId: 'k', name: 'Go-live', contract: '2027-08-31', source: 'Clause 4.4', dates: { earliest: '2027-10-04', likely: '2027-12-21' }, asIs: { earliest: '2027-09-26', likely: '2027-12-08' } };
const plan = { schedule: { tasks: [{ id: 'b', name: 'Build appointment booking' }] } } as unknown as Pick<WhatIfPlan, 'schedule'>;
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

describe('money in one form', () => {
  it('writes an amount as the budget does: "SAR 24,000.00", «24,000.00 ريال»', () => {
    const money = { money: { currency: 'SAR', digits: 2, forecastMinor: null } };
    expect(amount('en', money, '2400000')).toBe('SAR 24,000.00');
    expect(amount('ar', money, '2400000')).toBe('24,000.00 ريال');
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
