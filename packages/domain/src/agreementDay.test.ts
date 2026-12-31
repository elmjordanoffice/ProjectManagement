import { describe, expect, it } from 'vitest';
import { agreementDays, paidOnSignature, type DayInWords } from './agreementDay';

const at = (on: string, sentence: string, words: string, clause: string | null = null): DayInWords => ({ on, clause, sentence, day: [sentence.indexOf(words), sentence.indexOf(words) + words.length] });

const START = at('2027-01-10', 'This Agreement starts on 10 January 2027 ("the Start Date") and ends twelve (12) months after Go-live.', '10 January 2027', '3.1');
const GO_LIVE = at('2027-08-31', 'Go-live shall take place no later than 31 August 2027.', '31 August 2027', '4.4');

describe('the day an agreement was made', () => {
  it('is the day its opening gives, never the day the work starts', () => {
    const made = at('2026-12-01', 'This Services Agreement is made on 1 December 2026 between Qamar Health Cluster ("the Client") and Sarab Systems ("the Supplier").', '1 December 2026');
    expect(agreementDays([made, START, GO_LIVE])).toEqual({ made: { on: '2026-12-01', clause: null }, starts: { on: '2027-01-10', clause: '3.1' } });
    expect(agreementDays([START, GO_LIVE])).toEqual({ made: null, starts: { on: '2027-01-10', clause: '3.1' } });
  });

  it('is read in the ways a contract writes it', () => {
    for (const [sentence, words] of [
      ['THIS AGREEMENT is made and entered into on Tuesday, 1 December 2026 by and between', '1 December 2026'],
      ['Dated 1 December 2026', '1 December 2026'],
      ['This contract was signed on the 1 December 2026.', '1 December 2026'],
      ['أُبرمت هذه الاتفاقية في 1 ديسمبر 2026 بين تجمع قمر الصحي وشركة سراب.', '1 ديسمبر 2026'],
      ['حُرّر هذا العقد في الرياض بتاريخ 1 ديسمبر 2026 بين كل من', '1 ديسمبر 2026'],
      ['إنه في يوم الثلاثاء الموافق 1 ديسمبر 2026 تم الاتفاق بين كل من', '1 ديسمبر 2026'],
    ] as const)
      expect([sentence, agreementDays([at('2026-12-01', sentence, words)]).made?.on]).toEqual([sentence, '2026-12-01']);
  });

  it('is left to a person where the words are another paper’s, or name two days', () => {
    expect(agreementDays([at('2026-05-03', 'The parties signed a memorandum dated 3 May 2026.', '3 May 2026', '1.4')]).made).toBeNull();
    expect(agreementDays([at('2026-12-01', 'This Agreement is made on 1 December 2026.', '1 December 2026'), at('2026-12-08', 'This Agreement was signed on 8 December 2026.', '8 December 2026', '16')]).made).toBeNull();
    expect(agreementDays([GO_LIVE])).toEqual({ made: null, starts: null });
  });

  it('starts on the day its words call the start, in either language', () => {
    expect(agreementDays([at('2027-01-10', 'تبدأ هذه الاتفاقية في 10 يناير 2027 («تاريخ البدء»).', '10 يناير 2027', '3.1')]).starts?.on).toBe('2027-01-10');
    expect(agreementDays([at('2027-01-10', '10 January 2027 (the "Effective Date")', '10 January 2027')]).starts?.on).toBe('2027-01-10');
  });
});

describe('a share paid on signature', () => {
  it('is told from one paid on another signed paper', () => {
    expect(['Signature', '10% on signature', 'On signing the contract', 'عند توقيع العقد'].map(paidOnSignature)).toEqual([true, true, true, true]);
    expect(['Signature of the acceptance certificate', 'Acceptance of the design', 'Go-live', 'توقيع محضر الاستلام'].map(paidOnSignature)).toEqual([false, false, false, false]);
  });
});
