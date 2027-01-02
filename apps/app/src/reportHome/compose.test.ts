import { describe, expect, it } from 'vitest';
import { budgetOf, empty, PACE, UNLINKED } from '../health/test/portal';
import type { ForecastView, StatusView } from '../status/data';
import { landedSaid, landsSaid, lanesOf, sponsorSees } from './compose';

const EN = { locale: 'en', today: '2027-03-10' } as const;
const plain = (words: string | null) => words?.replaceAll('\u00a0', ' ').replace(/[\u2060\u2066-\u2069]/g, '') ?? null;
const at = { start: '2027-01-10', today: EN.today, forecast: PACE as ForecastView, budget: budgetOf() };
const kinds = (of: Partial<typeof at> | { start: null } | { forecast: null } | { budget: null }) => lanesOf({ ...at, ...of }).map(({ kind }) => kind);
const finished = { ...PACE, case: 'finished', likely: null, latest: null, pace: null, needed: null, against: null, done: { on: '2027-09-05', days: 5 } } as ForecastView;

describe('time, money and work against what was promised', () => {
  it('stand together, each with where it lands by both assumptions', () => {
    const [time, money, work] = lanesOf(at);
    expect(time).toEqual({ kind: 'time', start: '2027-01-10', today: '2027-03-10', due: { on: '2027-08-31' }, lands: { plan: '2027-09-26', pace: '2027-12-08' } });
    expect(money).toMatchObject({ kind: 'money', currency: 'SAR', budget: '360000000', spent: '40650000', spentTo: '2027-02-28', lands: { plan: '363210000', pace: '390865385' } });
    expect(work).toMatchObject({ kind: 'work', whole: '360000000', done: '37440000' });
  });

  it('keep the contract’s own day where go-live falls on a day off', () => {
    const off = { on: '2027-05-15', by: '2027-05-13', holiday: false };
    const [time] = lanesOf({ ...at, forecast: { ...PACE, contract: { ...PACE.contract!, date: '2027-05-13', off } } as ForecastView });
    expect(time).toMatchObject({ kind: 'time', due: { on: '2027-05-13', off } });
  });

  it('leave out what isn’t known, and whatever the reader isn’t given', () => {
    expect(kinds({ start: null })).toEqual(['money', 'work']);
    expect(kinds({ forecast: null, budget: null })).toEqual([]);
    expect(kinds({ budget: null })).toEqual(['time']);
    expect(kinds({ budget: budgetOf({ costs: 0, costsTo: null, spentMinor: 0n }) })).toEqual(['time', 'work']);
    expect(kinds({ budget: budgetOf({ lines: 0, plannedMinor: 0n, spentMinor: 0n, earnedMinor: 0n, costs: 0, costsTo: null }) })).toEqual(['time']);
  });

  it('draw no time once go-live is there: its day is said', () => {
    expect(kinds({ forecast: finished })).toEqual(['money', 'work']);
    expect(plain(landedSaid(EN, finished))).toBe('Finished on 5 September 2027, 5 days after its contract date');
    expect(landedSaid(EN, PACE as ForecastView)).toBeNull();
  });

  it('are said in one line, where a phone has the drawing further down', () => {
    expect(plain(landsSaid('en', lanesOf(at)))).toBe('99 days late and SAR 308,654 over');
    expect(plain(landsSaid('en', lanesOf({ ...at, budget: null })))).toBe('99 days late');
    expect(landsSaid('en', [])).toBeNull();
  });
});

describe('what the sponsor sees', () => {
  const status = (over: Partial<StatusView>) => ({ status: 'at_risk', shown: 'at_risk', since: '2027-03-08', reasons: [], building: [], forecast: PACE, sponsorName: 'Omar Saleh', updated: { on: EN.today }, ...over }) as unknown as StatusView;
  const said = (over: Partial<StatusView>, sent: { audience: string; sentOn: string | null }[] | null = []) => {
    const { says, under } = sponsorSees(EN, status(over), sent as never, '2027-01-10');
    return [plain(says.lines.join(' ')), under];
  };
  const track = { status: 'on_track', shown: 'on_track' } as const;
  const first = { status: 'on_track', shown: null, noStatus: 'no_schedule', forecast: empty().forecast as StatusView['forecast'] } as const;

  it('is the status, whatever it is', () => {
    expect(said({})).toEqual(['The sponsor sees “At risk”', 'since']);
    expect(said({ status: 'off_track', shown: 'off_track' })).toEqual(['The sponsor sees “Off track”', 'since']);
    expect(said(track)).toEqual(['The sponsor sees “On track”', 'since']);
  });

  it('is the latest report while all is well and nothing has changed since it went to the sponsor', () => {
    expect(said(track, [{ audience: 'sponsor', sentOn: '2027-03-08' }])).toEqual(['The sponsor has the latest report', 'status']);
    expect(said(track, [{ audience: 'sponsor', sentOn: '2027-03-07' }])[1]).toBe('since');
    expect(said(track, [{ audience: 'client', sentOn: '2027-03-09' }])[1]).toBe('since');
    expect(said({}, [{ audience: 'sponsor', sentOn: '2027-03-09' }])).toEqual(['The sponsor sees “At risk”', 'since']);
  });

  it('is no status at all before there is a plan', () => {
    expect(said(first)).toEqual(['Nothing reported yet', 'none']);
    expect(said(first, [{ audience: 'client', sentOn: '2027-03-09' }])[1]).toBe('none');
  });

  it('is none either while no work leads to go-live, and nothing is said to land', () => {
    const unlinked = { ...first, noStatus: 'unlinked', forecast: UNLINKED as StatusView['forecast'] } as const;
    expect(said(unlinked)).toEqual(['Nothing reported yet', 'none']);
    for (const noStatus of ['unlinked', 'building'] as const) expect(said({ ...unlinked, noStatus }, [{ audience: 'client', sentOn: '2027-03-09' }])).toEqual(['No status yet', 'none']);
    expect(lanesOf({ ...at, forecast: UNLINKED as ForecastView })[0]).toMatchObject({ kind: 'time', lands: { plan: null, pace: null, unlinked: true } });
    expect(landsSaid('en', lanesOf({ ...at, forecast: UNLINKED as ForecastView, budget: null }))).toBe('No forecast yet');
  });

  it('says nothing of the reports that were sent while they could not be read', () => {
    expect(said(first, null)).toEqual(['Too early to say how it is going', 'none']);
    expect(said(track, null)).toEqual(['The sponsor sees “On track”', 'since']);
  });

  it('is how the project stands where nobody is named as the sponsor', () => {
    expect(said({ sponsorName: null })[0]).not.toContain('sponsor');
    expect(said({ sponsorName: null })[1]).toBe('since');
  });
});
