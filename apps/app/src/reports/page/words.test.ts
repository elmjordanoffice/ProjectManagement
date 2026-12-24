import { describe, expect, it } from 'vitest';
import type { ReportListRow, ReportRule } from '../data';
import { leadOf, type Reports } from './compose';
import { dayCard, reportsTitle, sentToYou } from './words';

const row = (id: string, over: Partial<ReportListRow> = {}): ReportListRow => ({ id, title: id, kind: 'client_progress', audience: 'client', party: 'Qamar', period: { from: '2027-01-10', to: '2027-03-10' }, status: 'draft', ruleId: null, occursOn: null, sentOn: null, sentBy: null, recipients: [], late: false, sharedByLink: false, approvalMatches: false, ...over });
const rule = (over: Partial<ReportRule>): ReportRule => ({ id: 'r', version: 1, label: 'r', kind: 'client_progress', party: 'Qamar', next: null, nextReportId: null, late: [], skipped: false, ...over });
const plain = (words: string) => words.replaceAll('\u00a0', ' ').replace(/[\u2060\u2066-\u2069]/g, '');

describe('what is said of the project’s reports', () => {
  const said = (over: Partial<Reports>, { locale = 'en', approves = true }: { locale?: 'en' | 'ar'; approves?: boolean } = {}) => {
    const of: Reports = { today: '2027-03-10', waiting: [], sent: [], rules: [], ...over };
    return plain(reportsTitle(locale, of, leadOf(of), approves));
  };

  it('is what is late first, prepared or not, then what waits, then the next day', () => {
    const waiting = [row('a'), row('b'), row('c', { status: 'approved' })];
    expect(said({ waiting, rules: [rule({ late: ['2027-02-24'], next: '2027-03-24' })] })).toBe('1 report is late');
    expect(said({ waiting })).toBe('2 reports wait for your approval');
    expect(said({ waiting }, { approves: false })).toBe('2 reports wait for approval');
    expect(said({ waiting: [row('c', { status: 'approved' })] })).toBe('1 approved report is still with you');
    expect(said({ rules: [rule({ next: '2027-03-24' })] })).toBe('The next report is due on 24 March');
    expect(said({ rules: [rule({ next: '2027-03-10' })] })).toBe('A report is due today');
    expect(said({})).toBe('No report has its day yet');
  });

  it('is only what was sent, for whoever is sent one: not what is late, waits or comes', () => {
    const sent = [row('s', { status: 'sent', sentOn: '2027-02-10' })];
    expect(sentToYou('en', { sent })).toBe('1 report for you');
    expect(sentToYou('en', { sent: [] })).toBe('No report for you yet');
    expect(sentToYou('ar', { sent })).not.toBe(sentToYou('ar', { sent: [] }));
  });
});

describe('a report’s day as a card', () => {
  it('says how it stands and for whom, and opens the report where there is one', () => {
    const day = { id: 'd', on: '2027-03-24', kind: 'client_progress', party: 'Qamar', audience: 'client' } as const;
    expect(dayCard('en', { ...day, is: 'late', report: null })).toEqual({ id: 'd', on: '2027-03-24', tone: 'late', name: 'Client progress report', note: 'Late. For Qamar' });
    expect(dayCard('en', { ...day, is: 'waits', report: 'x' })).toMatchObject({ tone: 'risk', note: 'Waits for approval. For Qamar' });
    expect(dayCard('en', { ...day, is: 'waits', report: 'x' }).open).toBeDefined();
  });
});
