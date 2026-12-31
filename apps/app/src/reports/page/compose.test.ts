import { describe, expect, it } from 'vitest';
import type { ReportListRow, ReportRule } from '../data';
import { daysOf, leadOf, othersWaiting, toShow, type Reports } from './compose';

const row = (id: string, over: Partial<ReportListRow> = {}): ReportListRow => ({ id, title: id, kind: 'client_progress', audience: 'client', party: 'Qamar', period: { from: '2027-01-10', to: '2027-03-10' }, status: 'draft', ruleId: null, occursOn: null, sentOn: null, sentBy: null, recipients: [], late: false, sharedByLink: false, approvalMatches: false, ...over });
const rule = (id: string, over: Partial<ReportRule> = {}): ReportRule => ({ id, version: 1, label: id, kind: 'client_progress', party: 'Qamar', next: null, nextReportId: null, late: [], skipped: false, ...over });
const of = (over: Partial<Reports> = {}): Reports => ({ today: '2027-03-10', waiting: [], sent: [], rules: [], ...over });

describe('what leads the page of reports', () => {
  it('is the one that is late, prepared or not, the oldest first', () => {
    const prepared = row('a', { late: true, occursOn: '2027-03-08', ruleId: 'r' });
    expect(leadOf(of({ waiting: [prepared], rules: [rule('r', { late: ['2027-03-08'] })] }))).toMatchObject({ is: 'late', days: 2, report: prepared, rule: null });
    expect(leadOf(of({ waiting: [prepared], rules: [rule('r', { late: ['2027-02-24', '2027-03-08'] })] }))).toMatchObject({ is: 'late', days: 14, report: null, on: '2027-02-24' });
  });

  it('then a draft, the one due first, then an approved one that nobody has', () => {
    const [undated, due, ready] = [row('a'), row('b', { occursOn: '2027-03-12' }), row('c', { status: 'approved' })];
    const all = of({ waiting: [undated, ready, due] });
    const lead = leadOf(all);
    expect(lead).toMatchObject({ is: 'approve', report: due });
    expect(othersWaiting(all, lead).map((r) => r.id)).toEqual(['a', 'c']);
    expect(leadOf(of({ waiting: [ready] }))).toMatchObject({ is: 'give', report: ready });
  });

  it('then the next day, but not one whose days nobody stands behind any more', () => {
    const rules = [rule('later', { next: '2027-04-08' }), rule('soon', { next: '2027-03-24' }), rule('left', { next: '2027-03-11', skipped: true })];
    expect(leadOf(of({ rules }))).toMatchObject({ is: 'next', days: 14, on: '2027-03-24' });
  });

  it('and with none of them, writing one', () => {
    expect(leadOf(of())).toEqual({ is: 'first', another: false });
    expect(leadOf(of({ sent: [row('s', { status: 'sent', sentOn: '2027-02-10' })] }))).toEqual({ is: 'first', another: true });
  });
});

describe('the days of reports', () => {
  const sent = ['2027-01-20', '2027-02-10'].map((on) => row(on, { status: 'sent', sentOn: on }));

  it('are in the order they lie, what comes and what is missing before what went', () => {
    const all = of({ sent, waiting: [row('d', { occursOn: '2027-03-24', ruleId: 'r' })], rules: [rule('r', { next: '2027-03-24' }), rule('m', { next: '2027-04-08', kind: 'steering_pack', late: ['2027-03-08'] })] });
    expect(daysOf(all, 6).map((d) => [d.on, d.is])).toEqual([
      ['2027-01-20', 'sent'],
      ['2027-02-10', 'sent'],
      ['2027-03-08', 'late'],
      ['2027-03-24', 'waits'],
      ['2027-04-08', 'next'],
    ]);
    expect(daysOf(all, 4).map((d) => d.on)).toEqual(['2027-02-10', '2027-03-08', '2027-03-24', '2027-04-08']);
  });

  it('hold nothing of a rule that nobody stands behind', () => {
    expect(daysOf(of({ rules: [rule('left', { next: '2027-03-11', skipped: true })] }), 3)).toEqual([]);
  });
});

describe('what a tile of the reports lists', () => {
  it('is every report that waits, the one that leads first', () => {
    const [ready, due] = [row('c', { status: 'approved' }), row('b', { occursOn: '2027-03-12' })];
    expect(toShow(of({ waiting: [ready, due] }), 3)).toMatchObject({ lead: { is: 'approve' }, waiting: [due, ready], days: [] });
  });

  it('is the days where none waits, and where one went by with nothing prepared', () => {
    expect(toShow(of({ rules: [rule('r', { next: '2027-03-24' })] }), 3)).toMatchObject({ waiting: [], days: [{ on: '2027-03-24', is: 'next' }] });
    const missed = toShow(of({ waiting: [row('d')], rules: [rule('r', { late: ['2027-02-24'] })] }), 3);
    expect(missed).toMatchObject({ lead: { is: 'late', report: null }, waiting: [], days: [{ on: '2027-02-24', is: 'late' }] });
  });

  it('is nothing at all where none waits and none has its day, so there is no tile', () => {
    expect(toShow(of(), 3)).toBeNull();
    expect(toShow(of({ rules: [rule('undated'), rule('left', { next: '2027-03-11', skipped: true })] }), 3)).toBeNull();
  });
});
