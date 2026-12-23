import { describe, expect, it } from 'vitest';
import { answeringPart } from './answering';

describe('the part of an answer that is read at a glance', () => {
  it('is the number with its unit that the record holds too, and not one worked out from it', () => {
    expect(answeringPart('The agreement gave Qamar ten working days, about two weeks, to approve the hosting.', ['approve the hosting environment within ten working days'])).toBe('ten working days');
    expect(answeringPart('The approval came seven weeks after the request.', ['approved the hosting environment seven weeks after our request'])).toBe('seven weeks');
  });

  it('is found across the two languages, in words and in figures', () => {
    expect(answeringPart('منحت الاتفاقية العميل عشرة أيام عمل، أي نحو أسبوعين، لاعتماد الاستضافة.', ['approve the hosting environment within ten working days'])).toBe('عشرة أيام عمل');
    expect(answeringPart('The clause pays 40% of the contract value once the plan is approved.', ['يصرف الطرف الأول ٤٠٪ من قيمة العقد'])).toBe('40%');
    expect(answeringPart('The penalty is SAR 15,432 a week.', ['a delay penalty of 15,432 riyals for each week'])).toBe('SAR 15,432');
  });

  it('is a whole date', () => {
    expect(answeringPart('Go-live is due on 31 August 2027, in Annex B.', ['go-live on 31 August 2027'])).toBe('31 August 2027');
  });

  it('is nothing where the answer isn’t a number, or where its number has no unit', () => {
    expect(answeringPart('Salma Rahman approves the design.', ['the Client’s representative approves the design'])).toBeNull();
    expect(answeringPart('Clause 4 says who approves it.', ['4 The Client approves'])).toBeNull();
    expect(answeringPart('It takes nine days.', ['within ten working days'])).toBeNull();
  });
});
