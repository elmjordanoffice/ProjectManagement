import { describe, expect, it } from 'vitest';
import { ar, en } from '@almodeer/i18n';
import { registerHref } from './registerHref';
import { gapLine, gapsHeading, groupLine, showLine, type Worded } from './gapWords';

const money = { currency: 'SAR', minorDigits: 2 };
const f = (check: Worded['check'], variant: string | null, params: Worded['params']): Worded => ({ check, variant, params });
const unwrap = (s: string) => s.replace(/[⁨⁩]/g, '');

describe('how a gap check reads', () => {
  it('names what each finding is about, so the line reads on its own', () => {
    expect(gapLine(en, 'en', f('assumption_unconfirmed', 'late', { title: 'The client names its sponsor on time.', date: '2027-01-10' }), money)).toBe(
      'The assumption “The client names its sponsor on time.” was to be verified by 10 Jan 2027, and it is still open.',
    );
    // A title that ends its own sentence ends the line: no second full stop after the quote.
    expect(gapLine(en, 'en', f('assumption_unconfirmed', 'none', { title: 'Annex A matches the scope.' }), money)).toBe('No date is set to verify the assumption “Annex A matches the scope.”');
    expect(gapLine(en, 'en', f('assumption_unconfirmed', 'none', { title: 'Annex A matches the scope' }), money)).toBe('No date is set to verify the assumption “Annex A matches the scope”.');
    // On an Arabic page an English title keeps its own direction, set apart with isolation marks.
    expect(gapLine(en, 'en', f('assumption_unconfirmed', 'work_done', { title: 'The client names its sponsor on time.', date: '2027-01-10' }), money)).toBe('The work that rests on this assumption is done. Did it hold? “The client names its sponsor on time.”');
    const arabic = gapLine(ar, 'ar', f('assumption_unconfirmed', 'none', { title: 'Annex A matches the scope.' }), money);
    expect(arabic).toContain('«\u2068Annex A matches the scope.\u2069»');
    expect(arabic.endsWith('»')).toBe(true);
    expect(gapLine(en, 'en', f('risk_without_owner', 'left', { title: 'Hosting is late.', name: 'Sami Odeh' }), money)).toBe('The owner of the risk “Hosting is late.”, Sami Odeh, is no longer on the project.');
    expect(gapLine(en, 'en', f('two_accountable', null, { name: 'Production release', names: ['Layla Haddad', 'Yousef Karim'] }), money)).toBe(
      'More than one person is accountable for Production release: Layla Haddad and Yousef Karim.',
    );
    expect(gapLine(en, 'en', f('line_over_budget', null, { name: 'Design', spentMinor: '48000001', plannedMinor: '48000000' }), money).replace(/\s/g, ' ')).toBe(
      'The line “Design” is over its budget: SAR\u00a0480,000.01 spent of SAR\u00a0480,000.',
    );
    expect(gapLine(en, 'en', f('accepted_with_open_checks', null, { name: 'Training materials', count: 2 }), money)).toBe('“Training materials” was accepted while 2 of its checks have not passed.');
  });

  it('counts a group in the plural forms of each language, with how many are past their date', () => {
    const items = [
      f('assumption_unconfirmed', 'late', { title: 'a', date: '2027-01-10' }),
      f('assumption_unconfirmed', 'late', { title: 'b', date: '2027-03-01' }),
      f('assumption_unconfirmed', 'none', { title: 'c' }),
    ];
    const group = { check: 'assumption_unconfirmed' as const, variant: null, items };
    expect(groupLine(en, 'en', group, money)).toBe('3 assumptions are past their verify-by date or have none, 2 of them past it.');
    expect(groupLine(ar, 'ar', group, money)).toBe('3 افتراضات فات موعد التحقق منها أو لا موعد لها، منها 2 فات موعدها.');
    // Its button names what it lists.
    expect(showLine(en, 'en', group)).toBe('Show the 3 assumptions');
    expect(showLine(ar, 'ar', group)).toBe('عرض 3 افتراضات');
    const deliverables = { check: 'deliverable_without_criteria' as const, variant: null, items: [1, 2, 3, 4, 5].map((n) => f('deliverable_without_criteria', null, { name: `D${n}` })) };
    expect(groupLine(en, 'en', deliverables, money)).toBe('5 deliverables have no acceptance criteria.');
    // Parties not reached are one line naming each.
    const parties = { check: 'party_not_reached' as const, variant: null, items: [f('party_not_reached', null, { name: 'Bayan Hosting' }), f('party_not_reached', null, { name: 'Gulf Data' })] };
    expect(groupLine(en, 'en', parties, money)).toBe('Nothing in the communication plan reaches Bayan Hosting and Gulf Data.');
    // A group of one reads as its finding.
    expect(groupLine(en, 'en', { check: 'risk_without_response', variant: null, items: [f('risk_without_response', null, { title: 'x' })] }, money)).toBe('The risk “x” has no response.');
  });

  it('says nothing of a mix the group does not hold: every assumption past its date, or none of them', () => {
    const of = (variants: string[]) => ({ check: 'assumption_unconfirmed' as const, variant: null, items: variants.map((v, i) => f('assumption_unconfirmed', v, { title: `A${i}`, date: '2027-01-10' })) });
    expect(groupLine(en, 'en', of(['late', 'late']), money)).toBe('2 assumptions are past their verify-by date.');
    expect(groupLine(ar, 'ar', of(['late', 'late']), money)).toBe('افتراضان فات موعد التحقق منهما.');
    expect(groupLine(en, 'en', of(['none', 'none']), money)).toBe('2 assumptions have no verify-by date.');
    expect(groupLine(ar, 'ar', of(['none', 'none', 'none']), money)).toBe('3 افتراضات لم يُحدَّد موعد للتحقق منها.');
    expect(groupLine(en, 'en', of(['late', 'none']), money)).toBe('2 assumptions are past their verify-by date or have none, 1 of them past it.');
  });

  it('heads the gaps with what they list, the kinds, and how many records they are in', () => {
    const group = (n: number, from: number) => ({ items: Array.from({ length: n }, (_, i) => ({ subject: `entry:${from + i}` })) });
    const five = [group(5, 0), group(3, 5), group(2, 8), group(1, 10), group(1, 11)];
    expect(gapsHeading(en, 'en', five)).toBe('5 kinds of gap in 12 records');
    expect(gapsHeading(ar, 'ar', five)).toBe('5 أنواع من الفجوات في 12 بندًا');
    expect(gapsHeading(en, 'en', [group(1, 0)])).toBe('1 kind of gap in 1 record');
    // A record with two gaps is one record, whether it is met in its register or in the matrix.
    expect(gapsHeading(en, 'en', [{ items: [{ subject: 'deliverable:design' }] }, { items: [{ subject: 'row:deliverable:design' }] }])).toBe('2 kinds of gap in 1 record');
  });

  it('words checks by kind in Arabic too, a title isolated in its quotes', () => {
    expect(unwrap(gapLine(ar, 'ar', f('entry_without_owner', 'dependency', { title: 'Hosting approval' }), money))).toBe('لا مسؤول عن الاعتمادية «Hosting approval».');
    expect(unwrap(gapLine(ar, 'ar', f('dependency_overdue', null, { title: 'مواصفات الواجهة', date: '2027-01-25' }), money))).toContain('كانت الاعتمادية «مواصفات الواجهة» مطلوبة بحلول');
  });
});

describe('where a register lives', () => {
  it('opens a register at its view and filter, and an entry in its sheet', () => {
    expect(registerHref('risks')).toBe('/plan/risks');
    expect(registerHref('assumptions', 'e1')).toBe('/plan/risks?view=raid&filter=assumptions&entry=e1');
    expect(registerHref('responsibilities')).toBe('/plan/team?view=responsibilities');
    expect(registerHref('stakeholders', 's1')).toBe('/plan/stakeholders?entry=s1');
  });
});
