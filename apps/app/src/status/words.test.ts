import { describe, expect, it } from 'vitest';
import type { ReasonView, StatusView } from './data';
import { buildingLines, forWords, topRisks, whyLines, wordsReader, workingSaid } from './words';

const MONEY = { currency: 'SAR', digits: 2 };
const base = { since: '2027-03-08', counting: true, countsFrom: null, held: null, count: 1 };

/** The demo's status on 10 March 2027, as the server sends it to each reader (docs/reports-and-sponsor.md section 9.8). */
const contract: ReasonView = { ...base, key: 'contract_date_missed', items: [{ name: 'Solution design accepted', due: '2027-03-07', source: 'Annex B, M2', other: null, owedToParty: true }] };
const likely: ReasonView = { since: '2027-03-10', counting: false, countsFrom: '2027-03-24', held: { days: 3, of: 10 }, count: 1, key: 'likely_after_contract', firstOn: '2027-03-10', likely: '2027-12-08', contract: '2027-08-31', back: null };
const cost = (amounts: boolean): ReasonView => ({
  since: '2027-03-10',
  counting: false,
  countsFrom: '2027-03-24',
  held: { days: 3, of: 10 },
  count: 1,
  key: 'cost_forecast_over',
  firstOn: '2027-03-10',
  forecastMinor: amounts ? 390_865_385n : null,
  plannedMinor: amounts ? 360_000_000n : null,
  currency: 'SAR',
  digits: 2,
  back: null,
});

const view = (reader: StatusView['reader'], reasons: ReasonView[], building: ReasonView[] = []) => ({ reader, reasons, building, first: [] as StatusView['first'], money: MONEY, owedNames: [], noStatus: null, forecast: null });

describe('the status in each reader’s words', () => {
  it('reads the managers’ reasons and what is not counting yet, with the day each counts from', () => {
    expect(whyLines('en', view('manager', [contract])).map((l) => l.text)).toEqual(['Solution design accepted was due on 7 March 2027 (Annex B, M2) and is not done or accepted.']);
    expect(buildingLines('en', view('manager', [], [likely, cost(true)])).map((l) => [l.text, l.countsFrom])).toEqual([
      ['The likely finish at the pace so far, 8 December 2027, has been after the contract date, 31 August 2027, since 10 March 2027.', 'Counts from 24 March 2027 if it still holds: 3 of 10 working days so far.'],
      ['Since 10 March 2027, the work would cost SAR\u00a03,908,653.85 if costs carry on as they have so far, above the budget of SAR\u00a03,600,000.', 'Counts from 24 March 2027 if it still holds: 3 of 10 working days so far.'],
    ]);
  });

  it('gives a team member or an observer the cost reason without an amount, which the server never sends them', () => {
    const counting = { ...cost(false), counting: true, since: '2027-03-24', countsFrom: null, held: null };
    expect(whyLines('en', view('other', [counting])).map((l) => l.text)).toEqual(['Since 10 March 2027, the work would cost more than the budget if costs carry on as they have so far.']);
    expect(wordsReader({ reader: 'sponsor' })).toBe('sponsor');
    expect(wordsReader({ reader: 'leader' })).toBe('other');
  });

  it('names the working by what a reader finds in it: the leaders of the organisation the rule alone', () => {
    expect((['manager', 'sponsor', 'other', 'leader'] as const).map((reader) => workingSaid('en', { reader }))).toEqual(['How we know', 'How we know', 'How we know', 'How this status is set']);
    expect(workingSaid('ar', { reader: 'leader' })).toBe('كيف تُحدَّد هذه الحالة');
  });

  it('says why there is no status in the place of reasons, while no work leads to go-live', () => {
    const forecast = { today: '2027-03-10', contract: { date: '2027-08-31', source: 'Clause 4.4' }, unlinked: { workEnds: '2027-10-31', work: true } } as StatusView['forecast'];
    for (const reader of ['manager', 'sponsor'] as const)
      expect(whyLines('en', { ...view(reader, []), noStatus: 'unlinked', forecast })).toEqual([{ key: 'unlinked', text: 'No work leads to go-live yet. The contract asks for 31 August (Clause 4.4). The work ends on 31 October if the rest goes to plan.' }]);
  });

  it('says what builds up and what becomes of the status, while that keeps the first one back, and to whoever isn’t told, that there is something', () => {
    const forecast = { today: '2027-03-10', case: 'no_baseline', key: { name: 'Go-live' }, against: { side: 'after', days: 99, workingDays: 70 } } as StatusView['forecast'];
    const none = (reader: StatusView['reader'], first: StatusView['first']) => whyLines('en', { ...view(reader, []), noStatus: 'building', first, forecast }).map((l) => l.text);
    const first: StatusView['first'] = [{ on: '2027-03-24', status: 'off_track', reasons: [{ ...likely, held: null }] }];
    for (const reader of ['manager', 'sponsor'] as const) expect(none(reader, first)).toEqual(['Go-live lands 99 days after its contract date. If that stays so, the status is Off track from 24 March.']);
    // Before the turn of the year, a day of the next one has its year.
    const december = whyLines('en', { ...view('sponsor', []), noStatus: 'building', first, forecast: { ...forecast!, today: '2026-12-28' } });
    expect(december[0]!.text).toContain('Off track from 24 March 2027.');
    for (const reader of ['other', 'leader'] as const) expect(none(reader, [])).toEqual(['Something may count against it, but it hasn’t lasted long enough yet. If it lasts, it sets the project’s first status.']);
  });

  it('reads a payment overdue by its day alone outside the managers', () => {
    const payment: ReasonView = { ...base, key: 'payment_overdue', items: [{ label: null, due: '2027-04-10', amountMinor: null }] };
    expect(forWords(payment)).toEqual({ key: 'payment_overdue', items: [{ label: '', due: '2027-04-10', amountMinor: 0n }] });
    expect(whyLines('en', view('sponsor', [payment])).map((l) => l.text)).toEqual(['A payment the client owes has been overdue since 11 April 2027.']);
  });
});

describe('the sponsor’s blocks', () => {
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
