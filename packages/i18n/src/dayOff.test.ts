import { describe, expect, it } from 'vitest';
import { contractDateText, unlinkedDates } from './finishWords';
import { chancesSaid, releaseChancesSaid } from './foresightWords';
import { conditionsSaid, forecastSentence, reasonLines, ruleWording, type ForecastForWords } from './reportingWords';
import { goLiveDays, goLiveSaid, slipDue, slipSoBy, slipText, slipTwice } from './slipWords';

const saturday = { on: '2027-05-15', by: '2027-05-13', holiday: false };
const plain = (s: string) => s.replace(/[\u2066-\u2069]/g, '').replaceAll('\u00a0', ' ');

describe('a contract date on a day off', () => {
  it('is said with the working day the work is due by', () => {
    const due = { on: saturday.by, off: saturday };
    expect(plain(slipDue({ locale: 'en', today: '2027-03-10' }, due, true))).toBe('15 May (a Saturday, so by 13 May)');
    expect(plain(slipDue({ locale: 'ar', today: '2027-03-10' }, due))).toBe('15 مايو (يوم السبت، أي بحلول 13 مايو)');
    expect(plain(slipSoBy({ locale: 'en', today: '2027-03-10' }, saturday))).toBe('a Saturday, so by 13 May');
    expect(plain(slipSoBy({ locale: 'en', today: '2027-03-10' }, { ...saturday, holiday: true }))).toBe('a holiday, so by 13 May');
  });

  it('is said in a line with its clause, and its year once', () => {
    const d = { due: saturday.by, source: 'Annex B, B.5', other: null, off: saturday };
    expect(plain(contractDateText('en', d, { sources: true }))).toBe('due 15 May 2027 (a Saturday, so by 13 May; Annex B, B.5)');
    expect(plain(contractDateText('ar', d, { sources: true }))).toBe('الاستحقاق 15 مايو 2027 (يوم السبت، أي بحلول 13 مايو؛ الملحق ب، B.5)');
    expect(plain(contractDateText('en', { ...d, off: { on: '2028-01-01', by: '2027-12-30', holiday: false } }))).toBe('due 1 January 2028 (a Saturday, so by 30 December 2027)');
  });

  it('is said so where no work leads to it yet', () => {
    const contract = { date: saturday.by, off: saturday };
    expect(plain(unlinkedDates('en', { contract: { ...contract, source: 'Annex B, B.5' } }))).toBe('The contract asks for 15 May 2027 (a Saturday, so by 13 May; Annex B, B.5).');
    expect(plain(unlinkedDates('ar', { contract }))).toContain('15 مايو 2027 (يوم السبت، أي بحلول 13 مايو)');
  });

  it('gives way to two dates that nobody has settled', () => {
    expect(plain(slipDue({ locale: 'en', today: '2027-03-10' }, { on: '2027-05-13', or: '2027-05-20', off: saturday }))).toBe('13 or 20 May');
  });
});

describe('go-live on a day off', () => {
  const en = { locale: 'en', today: '2027-03-10' } as const;
  const lands = { plan: '2027-05-20', pace: '2027-06-01' };

  it('is said so in every sentence of the finish, and counted from the working day', () => {
    const f = { case: 'range', key: { name: 'Go-live' }, contract: { date: saturday.by, source: 'Annex B, B.5', off: saturday }, earliest: lands.plan, likely: lands.pace, pace: null, remaining: 1, needed: 1, baselineSavedOn: null, against: { side: 'after', days: 19, workingDays: 13 }, oneDate: false } as ForecastForWords;
    expect(plain(forecastSentence('en', f, 'manager'))).toMatch(/The contract date is 15 May 2027 \(a Saturday, so by 13 May; Annex B, B\.5\)\.$/);
    expect(plain(forecastSentence('en', { ...f, oneDate: true }, 'manager'))).toMatch(/19 days after the contract date, 15 May 2027 \(a Saturday, so by 13 May; Annex B, B\.5\)\.$/);
    expect(plain(forecastSentence('en', { ...f, case: 'finished', done: { on: '2027-06-01', days: 19 } }, 'manager'))).toBe('Finished on 1 June 2027, 19 days after its contract date, 15 May 2027 (a Saturday, so by 13 May).');
    const reason = { key: 'likely_after_contract', firstOn: '2027-03-01', likely: lands.pace, contract: saturday.by, off: saturday, back: null } as const;
    expect(reasonLines('en', reason, 'manager', { money: { currency: 'SAR', digits: 2 } }).map(plain)).toEqual(['The likely finish at the pace so far, 1 June 2027, has been after the contract date, 15 May 2027 (a Saturday, so by 13 May), since 1 March 2027.']);
    expect(reasonLines('en', { ...reason, back: { since: '2027-03-08', clearsOn: '2027-03-15' } }, 'manager', { money: { currency: 'SAR', digits: 2 } })[0]).toContain('the contract date, 15 May 2027 (a Saturday, so by 13 May), from');
  });

  it('is said so where the page tells how the status is set, and in Today’s warning', () => {
    const rule = (locale: 'en' | 'ar', key: { name: string; due: string; source: string | null; off?: typeof saturday }) => plain(ruleWording(locale, { key, timeZone: 'Asia/Riyadh', rule: { version: 2, since: '2027-01-01' } }).offTrack.lines[0]!);
    const key = { name: 'Go-live', due: saturday.by, source: 'Annex B, B.5', off: saturday };
    expect(rule('en', key)).toContain('(15 May 2027, a Saturday, so by 13 May, Annex B, B.5)');
    expect(rule('en', { ...key, source: null })).toContain('(15 May 2027, a Saturday, so by 13 May)');
    expect(rule('ar', { ...key, source: null })).toContain('(15 مايو 2027، يوم السبت، أي بحلول 13 مايو)');
    expect(rule('en', { ...key, off: { on: '2028-01-01', by: '2027-12-30', holiday: false }, source: null })).toContain('(1 January 2028, a Saturday, so by 30 December 2027)');
    const reason = { key: 'likely_after_contract', firstOn: '2027-03-01', likely: lands.pace, contract: saturday.by, off: saturday, back: null } as const;
    expect(plain(conditionsSaid('en', [reason], { money: { currency: 'SAR', digits: 2 } }))).toBe('the likely finish comes back to 15 May 2027 (a Saturday, so by 13 May) or earlier');
  });

  it('is said so of its chances and a release’s', () => {
    const c = { case: 'chances', k: 6, m: 2, contract: saturday.by, off: saturday, fastest: '2027-05-01', slowest: '2027-08-01', slowestBeyond: false, percent: null, firstStart: null, keptFrom: '2027-01-01', historyLate: false, stretches: [], paces: null, critical: null, allPace: null } as const;
    expect(plain(chancesSaid('en', c)!.said)).toContain('15 May 2027 (a Saturday, so by 13 May)');
    expect(plain(chancesSaid('en', c, { dates: 'short' })!.said)).toContain('15 May 2027 (a Saturday, so by 13 May)');
    const release = { case: 'chances', cadence: 'sprints', k: 6, m: 2, due: saturday.by, slowest: saturday.by, slowestBeyond: false, nothing: 0 } as const;
    expect(plain(releaseChancesSaid('en', release, (day) => day, 'the due day')!.count!)).toBe('2 of 6 make the due day. Slowest: 2027-05-13.');
  });

  it('is said with two days, as a date the contract gives twice is, so no landing is joined to one of them', () => {
    expect([slipTwice({ on: saturday.by, off: saturday }), slipTwice({ on: '2027-06-15', or: '2027-06-22' }), slipTwice({ on: '2027-08-31', or: null }), slipTwice({ on: '2027-08-31' })]).toEqual([true, true, false, false]);
  });
  it('stands so in its small line and in what is heard of it', () => {
    const due = { on: saturday.by, off: saturday };
    expect(goLiveDays(en, due, lands).map((bits) => plain(slipText(bits)))).toEqual(['15 May (a Saturday, so by 13 May) in the contract', '1 Jun at the pace so far']);
    expect(plain(goLiveSaid(en, due, lands))).toBe('Go-live: 15 May (a Saturday, so by 13 May) in the contract, 20 May if the rest goes to plan, 1 June at the pace so far.');
    expect(plain(goLiveSaid(en, due, { plan: saturday.by, pace: null }))).toMatch(/^Go-live: 15 May \(a Saturday, so by 13 May\) in the contract, 13 May if the rest goes to plan\./);
  });
});
