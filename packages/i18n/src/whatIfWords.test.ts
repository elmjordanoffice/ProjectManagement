import { describe, expect, it } from 'vitest';
import { changeShortName } from './whatIfWords';

describe('a change in two or three words', () => {
  it('says what kind of change it is, with the month of its days off', () => {
    expect([changeShortName('en', { kind: 'overlap' }), changeShortName('en', { kind: 'daysOff', from: '2027-05-16' }), changeShortName('en', { kind: 'defer' })]).toEqual(['Earlier start', 'Days off in May', 'After go-live']);
    expect([changeShortName('ar', { kind: 'overlap' }), changeShortName('ar', { kind: 'daysOff', from: '2027-05-16' }), changeShortName('ar', { kind: 'defer' })]).toEqual(['بدء أبكر', 'عطلة في مايو', 'بعد التشغيل']);
  });

  it('counts a week’s days in each language’s own plural, and says when it holds more than one change', () => {
    expect([changeShortName('en', { kind: 'weekdays', days: 6 }), changeShortName('ar', { kind: 'weekdays', days: 6 }), changeShortName('ar', { kind: 'weekdays', days: 2 })]).toEqual(['6-day week', 'أسبوع من 6 أيام', 'أسبوع من يومين']);
    expect([changeShortName('en', { kind: 'longer' }, 2), changeShortName('ar', { kind: 'longer' }, 2)]).toEqual(['Longer task and more', 'مهمة أطول وغير ذلك']);
  });
});
