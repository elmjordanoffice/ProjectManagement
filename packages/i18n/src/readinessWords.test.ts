import { describe, expect, it } from 'vitest';
import { ar, en } from './index';
import { openCountsText, openIssuesText, reviewDoneText } from './readinessWords';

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

describe('the words of a stage', () => {
  it('say what a stage is for, never that it is done', () => {
    for (const [key, text] of Object.entries(en.stageSummaries)) expect(text, key).toMatch(/\b(is|are) to (be|have)\b/);
    for (const [key, text] of Object.entries(ar.stageSummaries)) expect(text, key).toMatch(/^المطلوب: /);
    expect(en.stageSummaries.closing).toBe('The work is to be accepted, paid for and handed over, and the lessons are to be written down.');
  });

  it('call a stage behind the current one passed, whatever was ready in it', () => {
    expect([en.stagesPage.done, ar.stagesPage.done]).toEqual(['Passed', 'سابقة']);
  });

  it('do not list which stages are checked, since each item says it', () => {
    expect(en.stagesPage.readyNote).toBe('Almodeer checks the items it can see in the project; the project manager confirms the rest.');
    expect(ar.stagesPage.readyNote).toBe('تُفحص آليًا البنود التي يظهر دليلها في المشروع، ويؤكد مدير المشروع البقية.');
  });
});

describe('a finished review of the facts', () => {
  it('names what is still open, and says the facts are ready for planning only when nothing is', () => {
    expect(reviewDoneText('en', { issues: 4, questions: 3 })).toBe('4 issues and 3 questions are still open; settle them before planning.');
    expect(reviewDoneText('en', { issues: 1, questions: 0 })).toBe('1 issue is still open; settle it before planning.');
    expect(reviewDoneText('ar', { issues: 4, questions: 3 })).toBe('ما زال مفتوحًا: 4 مسائل و3 أسئلة، ويلزم حسمها قبل التخطيط.');
    expect(reviewDoneText('en', { issues: 0, questions: 0 })).toContain('ready for planning');
    expect(reviewDoneText('ar', { issues: 0, questions: 0 })).toContain('جاهزة للتخطيط');
  });

  it('claims nothing over a list that did not load', () => {
    for (const locale of ['en', 'ar'] as const) {
      expect(reviewDoneText(locale, { issues: null, questions: 0 })).not.toMatch(/ready for planning|جاهزة للتخطيط/);
      expect(reviewDoneText(locale, { issues: 0, questions: null })).not.toMatch(/ready for planning|جاهزة للتخطيط/);
    }
    // What is known to be open is still said.
    expect(reviewDoneText('en', { issues: null, questions: 2 })).toBe('2 questions are still open; settle them before planning.');
  });
});
