import { describe, expect, it } from 'vitest';
import type { CommitmentsData } from './data';
import { waitingOnMe } from './waiting';

const data = (mine: unknown, held: Record<string, boolean>) =>
  ({ mine, commitments: Object.entries(held).map(([taskId, heldUp]) => ({ taskId, heldUp })) }) as unknown as CommitmentsData;

describe('who waits on the reader', () => {
  it('keeps the people waiting on the commitments asked about, with those commitments', () => {
    const mine = { waitingOnMe: [{ personId: 'tariq', taskIds: ['sdd', 'golive'] }, { personId: 'lina', taskIds: ['golive'] }] };
    const list = data(mine, { sdd: false, golive: false });
    expect(waitingOnMe(list, new Set(['sdd']))).toEqual([{ personId: 'tariq', taskIds: ['sdd'] }]);
    expect(waitingOnMe(list)).toEqual(mine.waitingOnMe);
    expect(waitingOnMe(data(null, {}), new Set(['sdd']))).toEqual([]);
  });

  it('leaves out a commitment of theirs that is itself held up, so the owner of what holds it up is never said to wait', () => {
    // Layla's milestone waits for Yousef's document. Sami, Yousef and Tariq come after it, and none of them waits for Layla.
    const mine = { waitingOnMe: [{ personId: 'sami', taskIds: ['sda'] }, { personId: 'yousef', taskIds: ['sda'] }, { personId: 'tariq', taskIds: ['sda', 'own'] }] };
    const list = data(mine, { sda: true, own: false });
    expect(waitingOnMe(list, new Set(['sda', 'own']))).toEqual([{ personId: 'tariq', taskIds: ['own'] }]);
    expect(waitingOnMe(list)).toEqual([{ personId: 'tariq', taskIds: ['own'] }]);
  });
});
