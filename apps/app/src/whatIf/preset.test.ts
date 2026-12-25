import { describe, expect, it } from 'vitest';
import type { WhatIfPlan } from '@almodeer/domain';
import { signTry, tryHref, wayTry, type RehearsalSign } from '@almodeer/domain';
import { planHas, presetFrom, type PresetParams } from './preset';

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
  pace: { doneHundredths: 3650, plannedDays: 50 },
} as unknown as WhatIfPlan;

/** The address the rehearsal room opens, read as the page reads its query. */
const read = (href: string): PresetParams => Object.fromEntries(new URL(href, 'http://localhost').searchParams);

describe('a new scenario started from its address (the rehearsal room’s "Try it in What if…")', () => {
  it('sets the one change each kind names, with the name filled in', () => {
    expect(presetFrom({ name: 'Review takes longer', change: 'duration', task: ID(3) }, plan)).toEqual({ name: 'Review takes longer', changes: [{ kind: 'duration', taskId: ID(3), days: 10 }], base: 'plan', rehearsal: null });
    expect(presetFrom({ change: 'dependency', entry: ID(20), on: '2027-05-03' }, plan).changes).toEqual([{ kind: 'dependency', entryId: ID(20), on: '2027-05-03' }]);
    expect(presetFrom({ change: 'dependency', entry: ID(20) }, plan).changes).toEqual([{ kind: 'dependency', entryId: ID(20), on: '2027-03-15' }]);
    expect(presetFrom({ change: 'assumption', entry: ID(21) }, plan).changes).toEqual([{ kind: 'assumption', entryId: ID(21), days: 5 }]);
    expect(presetFrom({ change: 'side_by_side', task: ID(3) }, plan).changes).toEqual([{ kind: 'overlap', linkId: ID(10), fromTaskId: ID(2), percent: 50 }]);
    expect(presetFrom({ change: 'overlap', link: ID(10), from: ID(2), share: '40' }, plan).changes).toEqual([{ kind: 'overlap', linkId: ID(10), fromTaskId: ID(2), percent: 40 }]);
    expect(presetFrom({ change: 'days_off', on: '2027-05-16' }, plan).changes).toEqual([{ kind: 'daysOff', from: '2027-05-16', to: '2027-05-16' }]);
    expect(presetFrom({ change: 'start', task: ID(4), on: '2027-04-01' }, plan).changes).toEqual([{ kind: 'start', taskId: ID(4), on: '2027-04-01' }]);
  });

  it('knows whether the plan has what each kind is about, which the plan at hand may be too early for', () => {
    for (const change of ['duration', 'start', 'side_by_side']) {
      expect(planHas({ change, task: ID(3) }, plan)).toBe(true);
      expect(planHas({ change, task: ID(99) }, plan)).toBe(false);
      expect(planHas({ change }, plan)).toBe(false);
    }
    expect(planHas({ change: 'dependency', entry: ID(20) }, plan)).toBe(true);
    expect(planHas({ change: 'dependency', entry: ID(21) }, plan)).toBe(false);
    expect(planHas({ change: 'assumption', entry: ID(21) }, plan)).toBe(true);
    expect(planHas({ change: 'assumption', entry: ID(20) }, plan)).toBe(false);
    expect(planHas({ change: 'overlap', link: ID(10), from: ID(2) }, plan)).toBe(true);
    expect(planHas({ change: 'overlap', link: ID(99), from: ID(2) }, plan)).toBe(false);
    expect(planHas({ change: 'overlap', link: ID(10), from: ID(99) }, plan)).toBe(false);
    // Nothing of the plan is named, so nothing of it can be missing.
    for (const params of [{}, { change: 'days_off', on: '2027-05-16' }, { change: 'base', base: 'pace' }, { name: 'Mine' }, { change: 'else', task: ID(99) }]) expect(planHas(params, plan)).toBe(true);
  });

  it('opens with the name alone for a kind with no change, and empty for anything that does not read', () => {
    expect(presetFrom({ name: 'At the pace so far', change: 'base' }, plan)).toEqual({ name: 'At the pace so far', changes: [], base: 'plan', rehearsal: null });
    expect(presetFrom({ change: 'duration', task: ID(99) }, plan)).toEqual({ name: '', changes: [], base: 'plan', rehearsal: null });
    expect(presetFrom({ change: 'duration', task: ID(1) }, plan).changes).toEqual([]);
    expect(presetFrom({ change: 'days_off', on: '2027-02-30' }, plan).changes).toEqual([]);
    expect(presetFrom({ change: 'start', task: 'not-an-id' }, plan).changes).toEqual([]);
    expect(presetFrom({ change: 'overlap', link: ID(99), from: ID(2) }, plan).changes).toEqual([]);
    expect(presetFrom({ change: 'overlap', link: ID(10), from: ID(2), share: 'half' }, plan).changes).toEqual([]);
    expect(presetFrom({ change: 'rates' }, plan)).toEqual({ name: '', changes: [], base: 'plan', rehearsal: null });
    expect(presetFrom({}, plan)).toEqual({ name: '', changes: [], base: 'plan', rehearsal: null });
    // Days off need their dates, which only the manager knows.
    expect(presetFrom({ change: 'days_off' }, plan).changes).toEqual([]);
    expect(presetFrom({ rehearsal: 'not-an-id' }, plan).rehearsal).toBeNull();
    expect(presetFrom({ name: ['First', 'Second'] }, plan).name).toBe('First');
  });

  it('reads the address the rehearsal room’s "Try it in What if…" builds, with the way it was tried from', () => {
    const href = tryHref('Hosting approval takes weeks, not days', { kind: 'dependency', entryId: ID(20), taskId: ID(4), on: '2027-03-15' }, ID(30));
    expect(presetFrom(read(href), plan)).toEqual({ name: 'Hosting approval takes weeks, not days', changes: [{ kind: 'dependency', entryId: ID(20), on: '2027-03-15' }], base: 'plan', rehearsal: ID(30) });
    // The hosting way rests on the lesson "seven weeks": the approval arrives seven weeks after it is needed, so the scenario moves something.
    const dependency: RehearsalSign = { key: 'dependency_soon', facts: { entryIds: [ID(20)], taskIds: [ID(4)], date: '2027-03-15' }, sources: [] };
    const lesson: RehearsalSign = { key: 'lesson_offered', facts: { title: 'Hosting approval took seven weeks, not ten working days.', project: 'Qamar lab results app' }, sources: [] };
    const late = tryHref('Hosting approval takes weeks, not days', wayTry(signTry(dependency), [dependency, lesson]), ID(30));
    expect(presetFrom(read(late), plan).changes).toEqual([{ kind: 'dependency', entryId: ID(20), on: '2027-05-03' }]);
    // "Try the options": the plan at the pace so far, with no change set; with no pace to work from, as it is.
    expect(presetFrom(read(tryHref('Go-live is likely after its date', { kind: 'base', base: 'pace' }, ID(31))), plan)).toEqual({ name: 'Go-live is likely after its date', changes: [], base: 'pace', rehearsal: ID(31) });
    expect(presetFrom(read(tryHref('Go-live is likely after its date', { kind: 'base', base: 'pace' })), { ...plan, pace: null }).base).toBe('plan');
  });
});
