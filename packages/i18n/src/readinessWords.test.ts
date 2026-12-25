import { describe, expect, it } from 'vitest';
import { openCountsText, openIssuesText } from './readinessWords';

describe('open issues and open questions', () => {
  it('are said apart, never as one total', () => {
    expect(openIssuesText('en', { issues: 4, questions: 3 })).toBe('4 issues and 3 questions are still open.');
    expect(openIssuesText('en', { issues: 1, questions: 0 })).toBe('1 issue is still open.');
    expect(openIssuesText('en', { issues: 0, questions: 1 })).toBe('1 question is still open.');
    expect(openIssuesText('en', { issues: 0, questions: 3 })).toBe('3 questions are still open.');
    expect(openIssuesText('ar', { issues: 4, questions: 3 })).toBe('ما زال مفتوحًا: 4 مسائل و3 أسئلة.');
    expect(openIssuesText('ar', { issues: 1, questions: 2 })).toBe('ما زال مفتوحًا: مسألة واحدة وسؤالان.');
    expect(openIssuesText('ar', { issues: 0, questions: 11 })).toBe('ما زال مفتوحًا: 11 سؤالًا.');
    for (const locale of ['en', 'ar'] as const) expect(openCountsText(locale, { issues: 4, questions: 3 })).not.toContain('7');
  });
});

