import { describe, expect, it } from 'vitest';
import { sourceLabel } from './sourceLabel';

const plain = (said: string) => said.replace(/[\u2066-\u2069]/g, '').replace(/\u00a0/g, ' ');

describe('what a register row was drafted from', () => {
  it('names a comment and an acceptance as what they are, on a day as people write it', () => {
    const of = { kind: 'comment', label: 'Write the solution design document, 2027-03-08' };
    expect(plain(sourceLabel('en', of))).toBe('A comment on Write the solution design document, 8 March 2027');
    expect(plain(sourceLabel('ar', of))).toBe('تعليق على Write the solution design document، 8 مارس 2027');
    expect(plain(sourceLabel('en', { kind: 'acceptance', label: 'Solution design accepted, 2027-03-10' }))).toBe('The acceptance of Solution design accepted, 10 March 2027');
    expect(plain(sourceLabel('ar', { kind: 'acceptance', label: 'اعتماد التصميم، المرحلة الأولى, 2027-03-10' }))).toBe('قبول اعتماد التصميم، المرحلة الأولى، 10 مارس 2027');
  });

  it('keeps every other source as it is written', () => {
    expect(sourceLabel('en', { kind: 'fact', label: 'Clause 4.3' })).toBe('Clause 4.3');
    expect(sourceLabel('en', { kind: 'comment', label: 'Comment of 8 March 2027' })).toBe('Comment of 8 March 2027');
  });
});
