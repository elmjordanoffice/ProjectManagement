import { describe, expect, it } from 'vitest';
import { ar, en } from '@almodeer/i18n';
import type { Commitment, CommitmentsData } from './data';
import { laterGroups, waitingOnMe, yoursText } from './waiting';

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

describe('the managers’ own commitments on Today', () => {
  const plain = (s: string) => s.replace(/[\u2066-\u2069\u200e\u200f]/g, '');
  const next = { name: 'Solution design accepted', due: '2027-03-07', otherDue: null } as Commitment;
  const own = (overdue: boolean, heldUp: boolean) => ({ overdue, heldUp }) as Commitment;

  it('tells work that earlier work holds up as waiting, never as past its due date', () => {
    const open = [own(true, true), own(false, false), own(false, false)];
    expect(plain(yoursText(en, 'en', open, next))).toBe('3 open · 1 waits for earlier work · next Solution design accepted (7 Mar)');
    expect(plain(yoursText(ar, 'ar', open, undefined))).toBe('3 التزامات مفتوحة · واحد منها ينتظر عملًا سابقًا');
  });

  it('counts what is late and can start apart from what waits', () => {
    expect(yoursText(en, 'en', [own(true, false), own(true, true), own(false, true), own(false, false)], undefined)).toBe('4 open · 1 past its due date · 2 wait for earlier work');
    expect(yoursText(en, 'en', [own(false, true), own(false, true)], undefined)).toBe('2 open · both wait for earlier work');
    expect(plain(yoursText(ar, 'ar', [own(true, true), own(false, true)], undefined))).toBe('التزامان مفتوحان · كلاهما ينتظر عملًا سابقًا');
    expect(yoursText(en, 'en', [own(false, false)], undefined)).toBe('1 open');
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
