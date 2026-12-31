import { describe, expect, it } from 'vitest';
import { at, tasks } from './planForTests';
import { behind, betweenOf, datesOf, monthsRound, soonest, storyOf, triedOn } from './reach';

const ids = (rows: readonly { id: string }[]) => rows.map((r) => r.id);

describe('what a slip does to the work behind it', () => {
  it('holds everything that waits on it, itself first and the rest as they land, against the Schedule or the contract', () => {
    const rows = behind(at, tasks, 'review');
    expect(ids(rows)).toEqual(['review', 'accepted', 'booking', 'training', 'results', 'built', 'testing', 'released', 'live']);
    expect(rows[0]).toMatchObject({ planned: ['2027-02-01', '2027-02-10'], due: null, who: ['salma'], dated: false, drives: true });
    expect(rows[1]).toMatchObject({ planned: null, due: { on: '2027-04-01' }, dated: true });
    expect(rows.find((r) => r.id === 'training')!.drives).toBe(false);
    // Done work, and work the Schedule doesn't hold, holds nothing.
    expect(behind(at, tasks, 'kickoff')).toEqual([]);
    expect(behind(at, tasks, 'gone')).toEqual([]);
  });

  it('leaves out a date that was delivered and waits for its party, and keeps the work that waits for the answer', () => {
    const waiting = tasks.map((t) => (t.id === 'accepted' ? { ...t, delivered: { on: '2027-03-09', daysAfter: 0, to: 'client' as const } } : t));
    expect(ids(behind(at, waiting, 'review'))).toEqual(['review', 'booking', 'training', 'results', 'built', 'testing', 'released', 'live']);
  });

  it('measures work with no date in the contract by the one agreed in the first plan, and by nothing where none was', () => {
    const agreed = tasks.map((t) => (t.id === 'booking' ? { ...t, due: '2027-04-18', dueSource: 'baseline' as const } : t.id === 'results' ? { ...t, due: '2027-05-02', dueSource: 'plan' as const } : t));
    const rows = behind(at, agreed, 'review');
    expect(rows.find((r) => r.id === 'booking')).toMatchObject({ due: { on: '2027-04-18' }, dated: false });
    expect(rows.find((r) => r.id === 'results')!.due).toBeNull();
    const booking = rows.filter((r) => r.id === 'booking');
    expect(betweenOf(booking)!.least).toBe((Date.parse(booking[0]!.lands[1]) - Date.parse('2027-04-18')) / 86_400_000);
  });

  it('draws the slip, the first date, the work that waits, the next date after it and the last', () => {
    const rows = behind(at, tasks, 'review');
    expect(ids(storyOf(rows))).toEqual(['review', 'accepted', 'booking', 'results', 'released', 'live']);
    expect(ids(storyOf(behind(at, tasks, 'accepted')))).toEqual(['accepted', 'booking', 'results', 'released', 'live']);
    expect(ids(storyOf(behind(at, tasks, 'live')))).toEqual(['live']);
    expect(ids(datesOf(rows))).toEqual(['accepted', 'built', 'released', 'live']);
    expect(ids(datesOf(behind(at, tasks, 'review').filter((r) => !r.dated)))).toEqual(['review', 'booking', 'training', 'results', 'testing']);
  });

  it('says how far the work between lands from its place', () => {
    const rows = behind(at, tasks, 'results');
    const { least, most } = betweenOf(rows)!;
    expect(least).toBeGreaterThan(0);
    expect(most).toBeGreaterThan(least);
    expect(betweenOf(rows.filter((r) => r.dated))).toBeNull();
  });
});

describe('what would bring go-live back', () => {
  it('is the work behind the slip that starts beside what comes before it, with every date that moves', () => {
    const got = soonest(at, 'review')!;
    expect(got).toMatchObject({ change: { kind: 'overlap', linkId: 'l3', fromTaskId: 'design', percent: 50 }, starts: 'booking' });
    const rows = triedOn(behind(at, tasks, 'review'), got);
    const live = rows.find((r) => r.id === 'live')!;
    expect(got.goLive.plan).toBe(live.tried![1]);
    expect(live.tried![1] < live.lands[1]).toBe(true);
    // The review is where it was: only what stopped waiting for it moved.
    expect(rows[0]!.tried).toBeUndefined();
    expect(triedOn(rows, null)).toEqual(rows);
  });

  it('is nothing where no work waits, or where starting sooner brings no date forward', () => {
    expect(soonest(at, 'live')).toBeNull();
    expect(soonest(at, 'training')).toBeNull();
    expect(soonest(at, 'gone')).toBeNull();
  });
});

it('stands on whole months, from the first day shown to the last', () => {
  expect(monthsRound([{ id: 'a', name: 'a', planned: ['2027-02-15', '2027-02-28'], lands: ['2027-03-22', '2027-04-04'], tried: ['2027-03-22', '2027-12-04'] }], '2027-03-10')).toEqual(['2027-02-01', '2027-12-31']);
});
