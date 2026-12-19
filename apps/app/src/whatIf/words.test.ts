import { describe, expect, it } from 'vitest';
import { ar, en } from '@almodeer/i18n';
import type { WhatIfPlan, WhatIfResult } from '@almodeer/domain';
import { compareSentence, firstSentence, listSentence, refusal } from './words';

const key = { taskId: 'k', name: 'Go-live', contract: '2027-08-31', source: 'Clause 4.4', dates: { earliest: '2027-10-04', likely: '2027-12-21' }, asIs: { earliest: '2027-09-26', likely: '2027-12-08' } };
const plan = { schedule: { tasks: [{ id: 'b', name: 'Build appointment booking' }] } } as unknown as Pick<WhatIfPlan, 'schedule'>;
const strip = (s: string) => s.replace(/[\u2066-\u2069]/g, '');

describe('a scenario’s first sentence (section 3.2)', () => {
  it('answers with the key date, how far it moves, and the commitments landing late', () => {
    const r = { key, headline: { date: '2027-10-04', asIs: '2027-09-26', workingDays: 6 }, late: 24 };
    expect(strip(firstSentence(en.whatIf, 'en', r))).toBe('Go-live on 4 Oct 2027, 6 working days later than the plan as it is; 24 commitments land after their due dates.');
    expect(strip(firstSentence(en.whatIf, 'en', { ...r, headline: { ...r.headline, workingDays: -18 }, late: 1 }))).toBe(
      'Go-live on 4 Oct 2027, 18 working days earlier than the plan as it is; 1 commitment lands after its due date.',
    );
    expect(strip(firstSentence(en.whatIf, 'en', { ...r, headline: { ...r.headline, workingDays: 0 }, late: 0 }))).toBe('Go-live on 4 Oct 2027, the same day as the plan as it is; every commitment lands on its date.');
  });

  it('reads in Arabic with the plural forms', () => {
    const r = { key, headline: { date: '2027-10-04', asIs: '2027-09-26', workingDays: 12 }, late: 3 };
    const s = strip(firstSentence(ar.whatIf, 'ar', r));
    expect(s).toContain('«Go-live»');
    expect(s).toContain('12 يوم عمل');
    expect(s).toContain('3 التزامات تقع بعد مواعيد استحقاقها');
  });

  it('says when the pace gives no date yet', () => {
    expect(firstSentence(en.whatIf, 'en', { key, headline: null, late: 0 })).toBe(en.whatIf.sentence.noPace);
  });
});

describe('the list’s answer', () => {
  it('counts the scenarios and names the plan as it is', () => {
    const asIs = { key, headline: null } as Pick<WhatIfResult, 'key' | 'headline'>;
    expect(strip(listSentence(en.whatIf, 'en', 3, asIs))).toBe('3 scenarios; the plan as it is finishes Go-live on 4 Oct 2027.');
    expect(strip(listSentence(en.whatIf, 'en', 0, asIs))).toBe('No scenario yet; the plan as it is finishes Go-live on 4 Oct 2027.');
  });
});

describe('a refused apply (gate item 11)', () => {
  it('names who changed which task', () => {
    expect(strip(refusal(en.whatIf, 'en', [{ taskId: 'b', name: 'Build appointment booking', by: 'Hana Aziz' }], plan, 'apply'))).toBe(
      'Since this was worked out, Hana Aziz changed Build appointment booking. Work it out again before applying.',
    );
    expect(strip(refusal(en.whatIf, 'en', [{ taskId: null, name: null, by: null, calendar: true }], plan, 'undo'))).toBe('Since this was applied, the project calendar changed. Nothing was put back.');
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
    expect(strip(refusal(ar.whatIf, 'ar', [{ taskId: 'b', name: 'Build appointment booking', by: null, reason: 'kind' }], plan, 'apply'))).toContain('بين معلَم ومهمة');
  });
});

describe('comparing (section 6.6)', () => {
  it('names the first to finish and the one keeping most commitments, in facts', () => {
    const names = new Map([
      ['a', 'Start the build while the design is reviewed'],
      ['b', 'Holidays from 16 to 20 May 2027'],
    ]);
    expect(strip(compareSentence(en.whatIf, 'en', 'Go-live', { first: { id: 'a', date: '2027-08-31' }, keepsMost: { id: 'a', late: 21 } }, names)!)).toBe(
      'Start the build while the design is reviewed finishes Go-live first, on 31 Aug 2027, and keeps the most commitments on their dates.',
    );
    expect(compareSentence(en.whatIf, 'en', 'Go-live', { first: null, keepsMost: null }, names)).toBeNull();
  });
});
