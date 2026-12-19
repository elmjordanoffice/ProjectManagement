import { describe, expect, it } from 'vitest';
import type { WhatIfPlan } from '@almodeer/domain';
import { presetFrom } from './preset';

const ID = (n: number) => `01a230c3-0000-7000-8000-${n.toString(16).padStart(12, '0')}`;
const task = (id: string, name: string, duration: number, parentId: string | null = null) => ({ id, name, duration, parentId });
const plan = {
  today: '2027-03-10',
  schedule: {
    tasks: [task(ID(1), 'Design', 0), task(ID(2), 'UX design', 15, ID(1)), task(ID(3), 'Client review of the design', 10, ID(1)), task(ID(4), 'Production environment ready', 30)],
    links: [{ id: ID(10), predecessorId: ID(2), successorId: ID(3), type: 'FS', lag: 0, lagUnit: 'd' }],
  },
  dependencies: [{ id: ID(20), title: 'Hosting approval', taskId: ID(4), neededBy: '2027-03-15' }],
  assumptions: [{ id: ID(21), title: 'Test environments ready', taskId: ID(4), verifyBy: null }],
} as unknown as WhatIfPlan;

describe('a new scenario started from its address (the rehearsal room’s "Try it in the time machine")', () => {
  it('sets the one change each kind names, with the name filled in', () => {
    expect(presetFrom({ name: 'Review takes longer', change: 'duration', task: ID(3) }, plan)).toEqual({ name: 'Review takes longer', changes: [{ kind: 'duration', taskId: ID(3), days: 10 }] });
    expect(presetFrom({ change: 'dependency', entry: ID(20), on: '2027-05-03' }, plan).changes).toEqual([{ kind: 'dependency', entryId: ID(20), on: '2027-05-03' }]);
    expect(presetFrom({ change: 'dependency', entry: ID(20) }, plan).changes).toEqual([{ kind: 'dependency', entryId: ID(20), on: '2027-03-15' }]);
    expect(presetFrom({ change: 'assumption', entry: ID(21) }, plan).changes).toEqual([{ kind: 'assumption', entryId: ID(21), days: 5 }]);
    expect(presetFrom({ change: 'side_by_side', task: ID(3) }, plan).changes).toEqual([{ kind: 'overlap', linkId: ID(10), fromTaskId: ID(2), percent: 50 }]);
    expect(presetFrom({ change: 'days_off', on: '2027-05-16' }, plan).changes).toEqual([{ kind: 'daysOff', from: '2027-05-16', to: '2027-05-16' }]);
    expect(presetFrom({ change: 'start', task: ID(4), on: '2027-04-01' }, plan).changes).toEqual([{ kind: 'start', taskId: ID(4), on: '2027-04-01' }]);
  });

  it('opens with the name alone for a kind with no change, and empty for anything that does not read', () => {
    expect(presetFrom({ name: 'At the pace so far', change: 'base' }, plan)).toEqual({ name: 'At the pace so far', changes: [] });
    expect(presetFrom({ change: 'duration', task: ID(99) }, plan)).toEqual({ name: '', changes: [] });
    expect(presetFrom({ change: 'duration', task: ID(1) }, plan).changes).toEqual([]);
    expect(presetFrom({ change: 'days_off', on: '2027-02-30' }, plan).changes).toEqual([]);
    expect(presetFrom({ change: 'start', task: 'not-an-id' }, plan).changes).toEqual([]);
    expect(presetFrom({ change: 'rates' }, plan)).toEqual({ name: '', changes: [] });
    expect(presetFrom({}, plan)).toEqual({ name: '', changes: [] });
    expect(presetFrom({ name: ['First', 'Second'] }, plan).name).toBe('First');
  });
});
