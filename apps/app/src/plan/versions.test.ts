import { describe, expect, it } from 'vitest';
import { OwnChanges } from './versions';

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
