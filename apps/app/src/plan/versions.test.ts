import { describe, expect, it } from 'vitest';
import { OwnChanges, OwnLists } from './versions';

describe('the changes made in this app', () => {
  it('an edit begun before the person’s own changes is saved past them', () => {
    const own = new OwnChanges();
    // The person saved the duration (5 to 6) and then the finish (6 to 7) while the deadline field had focus at 5.
    own.record('t1', 6);
    own.record('t1', 7);
    expect(own.rebase('t1', 5)).toBe(7);
    expect(own.rebase('t1', 7)).toBe(7);
  });

  it('stops at a change made by anyone else, so the server refuses to save over it', () => {
    const own = new OwnChanges();
    // A teammate took the task from 5 to 6; the person's own change then took it to 7.
    own.record('t1', 7);
    expect(own.rebase('t1', 5)).toBe(5);
    expect(own.rebase('t1', 6)).toBe(7);
  });

  it('keeps each task apart', () => {
    const own = new OwnChanges();
    own.record('t1', 6);
    expect(own.rebase('t2', 5)).toBe(5);
  });

  it('sends changes to one task one at a time, even when one before is refused', async () => {
    const own = new OwnChanges();
    const log: string[] = [];
    let land: () => void = () => undefined;
    const first = own.inTurn('t1', () => new Promise<void>((resolve) => (land = () => (log.push('first landed'), resolve()))));
    const refused = own.inTurn('t1', async () => {
      log.push('second sent');
      throw new Error('changedElsewhere');
    });
    const third = own.inTurn('t1', async () => log.push('third sent'));
    // Another task does not wait.
    await own.inTurn('t2', async () => log.push('other task sent'));
    expect(log).toEqual(['other task sent']);
    land();
    await first;
    await expect(refused).rejects.toThrow('changedElsewhere');
    await third;
    expect(log).toEqual(['other task sent', 'first landed', 'second sent', 'third sent']);
  });
});

describe('the lists changed in this app', () => {
  type Person = { personId: string; allocation: number };
  const tariq = { personId: 'tariq', allocation: 100 };
  const sami = { personId: 'sami', allocation: 100 };
  const rana = { personId: 'rana', allocation: 50 };
  /** A list of people whose changes land at the times `clock` is set to. */
  const lists = () => {
    const time = { now: 0 };
    const own = new OwnLists<Person>((a) => `${a.personId}|${a.allocation}`, () => time.now);
    return { own, time };
  };

  it('a second change made from the same screen is saved past the first, which the plan does not show yet', () => {
    const { own, time } = lists();
    // The plan was fetched at 1. Tariq was added at 2; Sami is added from the same screen, which still shows nobody.
    time.now = 2;
    own.record('t1', [], [tariq]);
    expect(own.rebase('t1', [], 1)).toEqual([tariq]);
    time.now = 3;
    own.record('t1', [tariq], [tariq, sami]);
    expect(own.rebase('t1', [], 1)).toEqual([tariq, sami]);
    // A plan fetched after both shows them, in any order.
    expect(own.rebase('t1', [sami, tariq], 4)).toEqual([sami, tariq]);
  });

  it('passes over a change made after someone else’s, so the server refuses to save over theirs', () => {
    const { own, time } = lists();
    // A teammate added Rana after the plan on screen was fetched at 1; the person, on a newer screen, added Tariq at 3.
    time.now = 3;
    own.record('t1', [rana], [rana, tariq]);
    expect(own.rebase('t1', [], 1)).toEqual([]);
  });

  it('never replays a change the plan has already shown, even when a teammate later put the list back', () => {
    const { own, time } = lists();
    time.now = 2;
    own.record('t1', [], [tariq]);
    // The plan fetched at 5 shows nobody, because a teammate took Tariq off at 4.
    expect(own.rebase('t1', [], 5)).toEqual([]);
  });

  it('follows the person’s own change back and forth', () => {
    const { own, time } = lists();
    time.now = 2;
    own.record('t1', [], [tariq]);
    time.now = 3;
    own.record('t1', [tariq], []);
    expect(own.rebase('t1', [], 1)).toEqual([]);
    expect(own.rebase('t1', [tariq], 2)).toEqual([]);
  });

  it('keeps each task apart, and compares lists in any order', () => {
    const { own, time } = lists();
    time.now = 2;
    own.record('t1', [], [tariq]);
    expect(own.rebase('t2', [], 1)).toEqual([]);
    expect(own.same([tariq, sami], [sami, tariq])).toBe(true);
    expect(own.same([tariq], [{ ...tariq, allocation: 50 }])).toBe(false);
  });
});
