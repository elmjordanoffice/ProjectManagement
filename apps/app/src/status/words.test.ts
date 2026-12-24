import { describe, expect, it } from 'vitest';
import type { ReasonView, SponsorMilestone, StatusView, Warning } from './data';
import { buildingLines, forWords, milestoneRows, rowFinish, statusTone, topRisks, warningKey, warningText, whyLines, wordsReader } from './words';

const MONEY = { currency: 'SAR', digits: 2 };
const base = { since: '2027-03-08', counting: true, countsFrom: null, count: 1 };

/** The demo's status on 10 March 2027, as the server sends it to each reader (docs/reports-and-sponsor.md section 9.8). */
const contract: ReasonView = { ...base, key: 'contract_date_missed', items: [{ name: 'Solution design accepted', due: '2027-03-07', source: 'Annex B, M2', other: null, owedToParty: true }] };
const likely: ReasonView = { since: '2027-03-10', counting: false, countsFrom: '2027-03-24', count: 1, key: 'likely_after_contract', firstOn: '2027-03-10', likely: '2027-12-08', contract: '2027-08-31', back: null };
const cost = (amounts: boolean): ReasonView => ({
  since: '2027-03-10',
  counting: false,
  countsFrom: '2027-03-24',
  count: 1,
  key: 'cost_forecast_over',
  firstOn: '2027-03-10',
  forecastMinor: amounts ? 390_865_385n : null,
  plannedMinor: amounts ? 360_000_000n : null,
  currency: 'SAR',
  digits: 2,
  back: null,
});

const view = (reader: StatusView['reader'], reasons: ReasonView[], building: ReasonView[] = []) => ({ reader, reasons, building, money: MONEY, owedNames: [] });

describe('the status in each reader’s words', () => {
  it('reads the managers’ reasons and what is not counting yet, with the day each counts from', () => {
    expect(whyLines('en', view('manager', [contract])).map((l) => l.text)).toEqual(['Solution design accepted was due on 7 March 2027 (Annex B, M2) and is not done or accepted.']);
    expect(buildingLines('en', view('manager', [], [likely, cost(true)])).map((l) => [l.text, l.countsFrom])).toEqual([
      ['The likely finish at the pace so far, 8 December 2027, has been after the contract date, 31 August 2027, since 10 March 2027.', 'Counts from 24 March 2027 if it still holds.'],
      ['Since 10 March 2027, the work would cost SAR 3,908,653.85 if costs carry on as they have so far, above the budget of SAR 3,600,000.00.', 'Counts from 24 March 2027 if it still holds.'],
    ]);
  });

  it('gives a team member or an observer the cost reason without an amount, which the server never sends them', () => {
    const counting = { ...cost(false), counting: true, since: '2027-03-24', countsFrom: null };
    expect(whyLines('en', view('other', [counting])).map((l) => l.text)).toEqual(['Since 10 March 2027, the work would cost more than the budget if costs carry on as they have so far.']);
    expect(wordsReader({ reader: 'sponsor' })).toBe('sponsor');
    expect(wordsReader({ reader: 'leader' })).toBe('other');
  });

  it('reads a payment overdue by its day alone outside the managers', () => {
    const payment: ReasonView = { ...base, key: 'payment_overdue', items: [{ label: null, due: '2027-04-10', amountMinor: null }] };
    expect(forWords(payment)).toEqual({ key: 'payment_overdue', items: [{ label: '', due: '2027-04-10', amountMinor: 0n }] });
    expect(whyLines('en', view('sponsor', [payment])).map((l) => l.text)).toEqual(['A payment the client owes has been overdue since 11 April 2027.']);
  });

  it('puts each status on its stone: neutral on track, amber at risk, red off track', () => {
    expect(['on_track', 'at_risk', 'off_track'].map((s) => statusTone(s as StatusView['status']))).toEqual(['ink', 'amber', 'red']);
  });
});

describe('the sponsor’s blocks', () => {
  const m = (name: string, x: Partial<SponsorMilestone>): SponsorMilestone => ({ id: name, name, done: false, doneOn: null, due: null, source: null, other: null, restToPlan: null, atPace: null, late: false, after: false, key: false, ...x });

  it('show the last two milestones done and the next two open, each in date order', () => {
    const rows = milestoneRows([
      m('Go-live', { restToPlan: '2027-09-26', atPace: '2027-12-08', key: true }),
      m('Project kick-off', { done: true, doneOn: '2027-01-17' }),
      m('Integration complete', { atPace: '2027-05-30' }),
      m('Solution design accepted', { restToPlan: '2027-04-04', late: true }),
    ]);
    expect(rows.done.map((x) => x.name)).toEqual(['Project kick-off']);
    expect(rows.next.map((x) => x.name)).toEqual(['Solution design accepted', 'Integration complete']);
  });

  it('count how late a project’s finish was to the day it was delivered while it waits, and never call it finished', () => {
    const row = { status: 'on_track' as const, contract: '2027-08-31', doneOn: null, deliveredOn: '2027-09-05' };
    expect(rowFinish(row)).toEqual({ shown: 'on_track', doneDays: null, deliveredDays: 5 });
    expect(rowFinish({ ...row, doneOn: '2027-09-05' })).toEqual({ shown: 'finished', doneDays: 5, deliveredDays: null });
  });

  it('take the three open risks that matter most: needing attention, then the folded cell, then likelihood, impact and register order', () => {
    const r = (id: string, number: number, needsAttention: boolean, likelihood: unknown, impact: unknown, open = true) => ({ id, number, open, needsAttention, fields: { likelihood, impact } });
    const top = topRisks([
      r('closed', 1, true, 5, 5, false),
      r('low', 2, false, 1, 1),
      r('quiet-high', 3, false, 5, 5),
      r('attention', 4, true, 2, 2),
      r('level-high', 5, false, 'high', 'medium'),
      r('also-high', 6, false, 4, 5),
    ]);
    expect(top.map((x) => x.id)).toEqual(['attention', 'quiet-high', 'also-high']);
  });
});

describe('Today’s warning', () => {
  const warning: Warning = {
    today: '2027-03-10',
    status: 'on_track',
    worse: {
      on: '2027-03-15',
      status: 'at_risk',
      reasons: [{ ...base, key: 'contract_date_missed', items: [{ name: 'Clinic list loaded', due: '2027-03-14', source: 'Clause 3.2', other: null, owedToParty: false }] }],
    },
    better: null,
    sponsorName: 'Omar Saleh',
    owedNames: [],
    money: MONEY,
  };

  it('names the day, the sponsor, the status and what would keep it from changing, and counts once in the ring', () => {
    expect(warningText('en', warning).worse).toBe('From Monday 15 March 2027, Omar Saleh will see At risk unless Clinic list loaded is done.');
    expect(warningKey(warning)).toBe('sponsorWarning:2027-03-15:at_risk');
    expect(warningKey({ ...warning, worse: null })).toBeNull();
    expect(warningText('en', null)).toEqual({ worse: null, better: null });
  });
});
