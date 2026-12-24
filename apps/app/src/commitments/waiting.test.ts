import { describe, expect, it } from 'vitest';
import { ar, en } from '@almodeer/i18n';
import type { Commitment, CommitmentsData } from './data';
import { laterGroups, waitingOnMe } from './waiting';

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

describe('the reader’s later commitments', () => {
  const later = (taskId: string, over: Partial<Commitment>) => ({ taskId, heldUp: false, waitingSource: 'linked', waiting: [], owedToPartyId: null, ...over }) as Commitment;

  it('keeps what is held up apart from what is far off, and says the rest holds nobody up only when that is so', () => {
    const held = later('sda', { heldUp: true, waiting: ['tariq'] });
    const free = later('hypercare', {});
    const waited = later('training', { waiting: ['yousef'] });
    expect(laterGroups([held, free], 'me')).toEqual({ held: [held], rest: [free], restHelp: 'laterHelpFree' });
    expect(laterGroups([held, free, waited], 'me').restHelp).toBe('laterHelp');
    expect(laterGroups([later('own', { waiting: ['me'] })], 'me').restHelp).toBe('laterHelpFree');
    expect(laterGroups([later('milestone', { owedToPartyId: 'client' })], 'me').restHelp).toBe('laterHelp');
    expect(en.now.laterHelp).not.toMatch(/holding/);
    expect(ar.now.laterHelp).not.toMatch(/تعطّل/);
  });
});
