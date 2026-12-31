import { describe, expect, it } from 'vitest';
import type { ReadinessItem } from '@almodeer/domain';
import { aheadOf, countOf, firstOpen, hasEarlier, inOrder, moveFrom, packSays, pathOf, stonesIn } from './compose';
import type { Checks } from './contract';
import { pack, packsOf } from './test/portal';

const item = (key: string, status: ReadinessItem['status']) => ({ key, status }) as ReadinessItem;
const checks = (items: ReadinessItem[]): Checks => ({ canMark: true, canMove: true, begun: 0, marks: [], stagesLeft: [{ stage: 'initiating', on: '2027-02-03' }], lists: [{ stage: 'initiating', items }] });

describe('how much of a stage is ready', () => {
  it('counts what applies, and leaves out what this project does not need', () => {
    expect(countOf([item('a', 'ready'), item('b', 'missing'), item('c', 'not_applicable'), item('d', 'missing')])).toEqual({ open: 2, ready: 1, total: 3 });
  });
});

describe('the path', () => {
  it('marks the stage the project is in, what is behind it and what is ahead, and ends in what runs alongside', () => {
    expect(pathOf('planning', checks([])).map(({ id, is }) => [id, is])).toEqual([
      ['initiating', 'passed'],
      ['planning', 'now'],
      ['executing', 'ahead'],
      ['closing', 'ahead'],
      ['monitoring', 'along'],
    ]);
  });

  it('counts nothing for whoever is given the path alone, who has the four stages and not what is only checks', () => {
    const alone = pathOf('planning', null);
    expect(alone.map(({ id }) => id)).toEqual(['initiating', 'planning', 'executing', 'closing']);
    expect(alone.every(({ checks: counted }) => counted === null)).toBe(true);
    expect(pathOf('planning', checks([item('a', 'ready')]))[0]!.checks).toEqual({ open: 0, ready: 1, total: 1 });
  });

  it('has the day of a stage the project moved on from, and none for one that was skipped or for whoever is given the path alone', () => {
    const days = (of: Checks | null) => pathOf('executing', of).map(({ leftOn }) => leftOn);
    expect(days(checks([]))).toEqual(['2027-02-03', null, null, null, null]);
    expect(days(null)).toEqual([null, null, null, null]);
  });
});

describe('the handover', () => {
  it('is told by the pack of the one party it goes to, unless what settled it was an earlier pack', () => {
    const accepted = pack({ state: 'accepted' });
    expect(packSays(packsOf(), false), 'no pack yet').toBe(true);
    expect(packSays(packsOf([accepted]), true)).toBe(true);
    expect(packSays(packsOf([pack({ id: 'p2', number: 2 }), accepted]), true), 'a draft after the accepted one').toBe(false);
    expect([hasEarlier(packsOf([accepted])), hasEarlier(packsOf([pack({ id: 'p2', number: 2 }), accepted]))]).toEqual([false, true]);
    const two = { parties: [{ id: 'qamar', name: 'Qamar Health Cluster' }, { id: 'noor', name: 'Noor' }] };
    expect([packSays(packsOf([], two), false), packSays('unread', false), packSays(null, false)]).toEqual([false, false, false]);
  });
});

describe('the stones of a stage', () => {
  it('stand in one row, smaller where the length is shorter', () => {
    expect(stonesIn([5, 6, 4, 4], 200, 1)).toMatchObject({ size: 1.25 });
    const narrow = stonesIn([5, 6, 4, 4], 143, 1);
    expect(narrow.size).toBe(1);
    expect(narrow.rowsOf(6)).toEqual([6]);
  });

  it('take rows of like length where even that is too long, and never none', () => {
    const { rowsOf } = stonesIn([6, 8, 4, 4], 143, 1);
    expect(rowsOf(8)).toEqual([4, 4]);
    expect(rowsOf(6)).toEqual([6]);
    expect(stonesIn([8], 143, 1.5).rowsOf(8)).toEqual([4, 4]);
    expect(rowsOf(0)).toEqual([]);
  });

  it('are at their full size until the length is known', () => {
    expect(stonesIn([8], 0, 1).size).toBe(1.25);
  });
});

describe('the order of a list', () => {
  const list = [item('a', 'ready'), item('b', 'missing'), item('c', 'not_applicable'), item('d', 'missing')];

  it('has what is open first, then what is ready, then what is not needed', () => {
    expect(inOrder(list, []).map(({ key }) => key)).toEqual(['b', 'd', 'a', 'c']);
  });

  it('stays as it was while it is looked at, with a new check after the ones that were there', () => {
    const now = [item('a', 'ready'), item('b', 'ready'), item('c', 'not_applicable'), item('d', 'missing'), item('e', 'missing')];
    expect(inOrder(now, ['b', 'd', 'a', 'c']).map(({ key }) => key)).toEqual(['b', 'd', 'a', 'c', 'e']);
  });
});

describe('what leads the page', () => {
  it('is the first thing still open that the records can settle, and then what waits for a word', () => {
    const asked = { ...item('a', 'missing'), auto: false } as ReadinessItem;
    const seen = { ...item('b', 'missing'), auto: true } as ReadinessItem;
    expect(firstOpen([item('c', 'ready'), asked, seen])?.key).toBe('b');
    expect(firstOpen([item('c', 'ready'), asked])?.key).toBe('a');
    expect(firstOpen([item('c', 'ready'), item('d', 'not_applicable')])).toBeNull();
  });

  it('counts the work that has begun only beside a stage that comes before it', () => {
    expect((['initiating', 'planning', 'executing', 'closing'] as const).map((stage) => aheadOf({ stage }))).toEqual([true, true, false, false]);
  });
});

describe('where a list moves the project', () => {
  it('goes on from the stage it is in, and to the stage whose list is open', () => {
    expect(moveFrom('planning', 'planning')).toEqual({ to: 'executing', is: 'next' });
    expect(moveFrom('planning', 'initiating')).toEqual({ to: 'initiating', is: 'other' });
    expect(moveFrom('planning', 'closing')).toEqual({ to: 'closing', is: 'other' });
  });

  it('has nowhere to go after the last stage, or from what runs alongside', () => {
    expect(moveFrom('closing', 'closing')).toBeNull();
    expect(moveFrom('planning', 'monitoring')).toBeNull();
  });
});
