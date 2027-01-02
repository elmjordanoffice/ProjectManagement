import { describe, expect, it } from 'vitest';
import { formatDate, isolate } from './format';
import { addressParts, keepTogether, scriptRuns } from './lines';

/** Where a line may still part, shown as a bar. */
const parts = (text: string) => keepTogether(text).split(' ').join('|').replaceAll('\u00A0', ' ').replaceAll('\u2060', '~');

describe('an address at the end of a line', () => {
  it('parts after its dot, its @ or its slash, and never inside a word of it', () => {
    expect(addressParts('Write to omar.saleh@sarab.example.')).toEqual(['Write to omar.', 'saleh@', 'sarab.', 'example.']);
    expect(addressParts('أُرسلت إلى omar@sarab.example، اليوم')).toEqual(['أُرسلت إلى omar@', 'sarab.', 'example، اليوم']);
    expect(addressParts('https://app.example/invite/01a2')).toEqual(['https://', 'app.', 'example/', 'invite/', '01a2']);
  });

  it('leaves every other text whole', () => {
    for (const text of ['Clause 6.2, 15/9/2027', 'and/or', 'He said “@ home”', '']) expect(addressParts(text)).toEqual([text]);
  });
});

describe('what never parts at the end of a line', () => {
  it('holds a day, its month and its year, as the dates are written', () => {
    expect(parts('Due 26 September at the latest')).toBe('Due|26 September|at|the|latest');
    expect(parts(`Due ${formatDate('en', '2027-12-08', 'long')}`)).toBe('Due|8 December 2027');
    expect(parts(`الموعد ${formatDate('ar', '2027-12-08', 'long')}`)).toBe('الموعد|8 ديسمبر 2027');
    expect(parts('Since March 2027')).toBe('Since|March 2027');
  });

  it('holds a number and its unit, and leaves a number and any other word', () => {
    expect(parts('99 days late, 3 working days of work')).toBe('99 days|late,|3 working days|of|work');
    expect(parts('متأخر 26 يومًا، بعد 3 أيام عمل')).toBe('متأخر|26 يومًا،|بعد|3 أيام عمل');
    expect(parts('Building 3 is ready')).toBe('Building|3|is|ready');
    expect(parts('5 daylight hours')).toBe('5|daylight|hours');
  });

  it('holds two numbers that are one doubt', () => {
    expect(parts('64 or 71 days late')).toBe('64 or 71 days|late');
    expect(parts('متأخر 64 أو 71 يومًا')).toBe('متأخر|64 أو 71 يومًا');
  });

  it('holds a currency and its amount, a clause and its number, and an annex and its part', () => {
    expect(parts('SAR 308,654 over')).toBe('SAR 308,654|over');
    expect(parts('308,654 ريال فوق الميزانية')).toBe('308,654 ريال|فوق|الميزانية');
    expect(parts('in Clause 4.3 and Annex B, M2')).toBe('in|Clause 4.3|and|Annex B, M2');
    expect(parts('في البند 4.3 والملحق B، البند B.2')).toBe('في|البند 4.3|والملحق B، البند B.2');
  });

  it('holds a word at its hyphen, and lets one too long for a phone’s line part where the line needs it to', () => {
    expect(parts('Go-live moves')).toBe('Go-~live|moves');
    expect(parts('the go-live date and the kick-off')).toBe('the|go-~live|date|and|the|kick-~off');
    expect(parts('CR-1 (sign-off), day-to-day')).toBe('CR-~1|(sign-~off),|day-~to-~day');
    expect(parts('high-severity defects, 10-12 days')).toBe('high-~severity|defects,|10-~12 days');
    expect(parts('موعد Go-live')).toBe('موعد|Go-~live');
    expect(parts('a multi-organisational team')).toBe('a|multi-organisational|team');
  });

  it('ends a line with the dot between two things, and never starts one with it', () => {
    expect(parts('Recorded today · Hana Aziz · 2,350 calls')).toBe('Recorded|today ·|Hana|Aziz ·|2,350|calls');
    expect(parts('في المسار الصحيح · Qamar')).toBe('في|المسار|الصحيح ·|Qamar');
  });

  it('leaves a hyphen that stands between words, and one that was held already', () => {
    expect(parts('Riyadh - Jeddah')).toBe('Riyadh|-|Jeddah');
    expect(keepTogether(keepTogether('go-live, day-to-day'))).toBe('go-\u2060live, day-\u2060to-\u2060day');
  });

  it('lets a year go to the next line where the letters are very large, and never a day from its month', () => {
    expect(keepTogether('Finished on 5 September 2027, five days late', true)).toBe('Finished on 5\u00A0September 2027, five days late');
    expect(keepTogether('ديسمبر 2026', true)).toBe('ديسمبر 2026');
    expect(keepTogether('31\u00A0December\u00A02026', true)).toBe('31\u00A0December 2026');
  });

  it('puts nothing into an address or a file’s name, which are copied as they stand', () => {
    for (const written of ['https://almodeer.example/r/ab-cd', 'salma@qamar-health.example', 'qamar-health.example', 'plan-v2.pdf', '/p/ab-cd']) expect(keepTogether(`See ${written}`)).toBe(`See ${written}`);
  });
});

describe('the parts of a line in the other language', () => {
  const show = (runs: ReturnType<typeof scriptRuns>) => runs.map((r) => (r.apart ? `[${r.script} ${r.text}]` : r.text)).join('');

  it('stand apart in their own letters, the sentence around them untouched', () => {
    expect(show(scriptRuns('ar', 'ينتظر Salma Rahman الموافقة'))).toBe('ينتظر [en Salma Rahman] الموافقة');
    expect(show(scriptRuns('en', 'Approved by سلمى الرحمن today'))).toBe('Approved by [ar سلمى الرحمن] today');
    expect(scriptRuns('en', 'Nothing recorded since 17 February.')).toEqual([{ text: 'Nothing recorded since 17 February.', script: 'en', apart: false }]);
  });

  it('take a number only between their own words, so a date after a name stays with its sentence', () => {
    expect(show(scriptRuns('ar', 'موعد Go-live 15 سبتمبر'))).toBe('موعد [en Go-live] 15 سبتمبر');
    expect(show(scriptRuns('ar', 'مهمة Phase 2 design متأخرة'))).toBe('مهمة [en Phase 2 design] متأخرة');
    expect(show(scriptRuns('ar', 'البند B.2، والملحق B'))).toBe('البند [en B.2]، والملحق [en B]');
    expect(show(scriptRuns('ar', 'من Omar.'))).toBe('من [en Omar].');
  });

  it('are the whole line where it is a name alone, with the numbers and the stop it begins or ends with', () => {
    for (const name of ['2027 Holidays from 16 to 20 May', 'Please train 60 of our staff.', 'Release 2', '3 (three) booths', 'Is it 45 days?', 'Booking flow…']) expect(show(scriptRuns('ar', name))).toBe(`[en ${name}]`);
    expect(show(scriptRuns('en', '3 أكشاك في 2027'))).toBe('[ar 3 أكشاك في 2027]');
    expect(show(scriptRuns('ar', ' Release 2 '))).toBe(' [en Release 2] ');
  });

  it('leave what is the reader’s own line though its words are not: two names, a name and what follows it, a name before what it says', () => {
    expect(show(scriptRuns('ar', 'Omar · 3'))).toBe('[en Omar] · 3');
    expect(show(scriptRuns('ar', 'Omar، Layla'))).toBe('[en Omar]، [en Layla]');
    expect(show(scriptRuns('ar', '2027-03-10 → Go-live'))).toBe('2027-03-10 → [en Go-live]');
    expect(show(scriptRuns('ar', 'Word:'))).toBe('[en Word]:');
    expect(show(scriptRuns('en', 'عمر, ليلى'))).toBe('[ar عمر], [ar ليلى]');
    expect(scriptRuns('ar', '15/9/2027')).toEqual([{ text: '15/9/2027', script: 'ar', apart: false }]);
  });

  it('keep what was already set apart, whole and without its marks', () => {
    expect(show(scriptRuns('ar', `مهمة ${isolate('Backup connection in building 3')} متأخرة`))).toBe('مهمة [en Backup connection in building 3] متأخرة');
    expect(show(scriptRuns('en', `${isolate('العقد')} is signed`))).toBe('[ar العقد] is signed');
    expect(scriptRuns('en', '')).toEqual([]);
  });

  it('go through a word without an end once, not again from each of its letters', () => {
    const spent = process.cpuUsage();
    for (const long of ['a'.repeat(100_000), `${'a'.repeat(100_000)}!-`, `${'a'.repeat(100_000)}!@`]) {
      expect(keepTogether(long)).toBe(long);
      expect(addressParts(long).join('')).toBe(long);
    }
    expect(process.cpuUsage(spent).user / 1_000_000).toBeLessThan(5);
  });
});
