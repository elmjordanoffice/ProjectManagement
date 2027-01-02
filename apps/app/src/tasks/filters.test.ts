import { describe, expect, it } from 'vitest';
import { WORK_PARTS } from '@almodeer/charts';
import { ar, en } from '@almodeer/i18n';
import type { Commitment } from '../commitments/data';
import type { PlanSnapshot } from '../plan/data';
import { visibleRows } from '../plan/visibleRows';
import {
  activeCount,
  filterFacts,
  filterNames,
  filtersFrom,
  filtersParse,
  inWindow,
  keeps,
  NOBODY,
  NO_FILTERS,
  paramsOf,
  sameFilters,
  type Filterable,
  type Filters,
} from './filters';

// Wednesday 10 March 2027; the working week starts on Sunday, so this week ends after Saturday 13 March.
const today = '2027-03-10';
const week = 0;

const item = (extra: Partial<Filterable> = {}): Filterable => ({
  people: ['tariq'],
  nobody: false,
  parties: ['internal'],
  phase: 'build',
  status: 'in_progress',
  due: '2027-03-12',
  late: false,
  critical: false,
  waiting: false,
  risk: false,
  work: null,
  ...extra,
});
const with_ = (extra: Partial<Filters>): Filters => ({ ...NO_FILTERS, ...extra });

describe('the filter in the address', () => {
  it('reads every choice, and nothing when the address names none', () => {
    expect(filtersFrom({ view: 'list' })).toBeNull();
    expect(filtersFrom({ people: 'a,b', party: 'p', phase: 'x', status: 'done', due: 'thisWeek', filter: 'risk,late', group: 'phase' })).toEqual({
      people: ['a', 'b'],
      party: 'p',
      phase: 'x',
      status: 'done',
      due: 'thisWeek',
      switches: ['late', 'risk'],
      work: [],
      group: 'phase',
      start: null,
    });
    // The work bar's parts, as a part of the bar opens the list.
    expect(filtersFrom({ view: 'list', work: 'atRisk,late,nonsense' })).toEqual(with_({ work: ['late', 'atRisk'] }));
  });

  it('keeps the old single filter word working, and drops words it does not know', () => {
    expect(filtersFrom({ filter: 'risk' })).toEqual(with_({ switches: ['risk'] }));
    expect(filtersFrom({ filter: 'mine', status: 'finished', due: 'someday' })).toEqual(NO_FILTERS);
  });

  it('writes the same filter back, leaving out what is not chosen', () => {
    const f = with_({ people: ['a'], switches: ['risk', 'late'] });
    expect(paramsOf(f)).toEqual({ people: 'a', party: undefined, phase: undefined, status: undefined, due: undefined, filter: 'late,risk', work: undefined, group: undefined });
    expect(paramsOf(with_({ work: ['atRisk', 'late'] })).work).toBe('late,atRisk');
    expect(filtersFrom(paramsOf(f) as Record<string, string | undefined>)).toEqual({ ...f, switches: ['late', 'risk'] });
  });

  it('counts the choices that narrow the list, and compares filters whatever the order of people', () => {
    expect(activeCount(with_({ people: ['a', 'b'], due: 'overdue', switches: ['late'], group: 'person' }))).toBe(4);
    expect(activeCount(with_({ work: ['late', 'atRisk'] }))).toBe(1);
    expect(sameFilters(with_({ people: ['a', 'b'] }), with_({ people: ['b', 'a'] }))).toBe(true);
    expect(sameFilters(with_({ people: ['a'] }), with_({ people: ['a'], switches: ['late'] }))).toBe(false);
  });

  it('reads back a filter kept on the device, and nothing from a broken one', () => {
    expect(filtersParse(JSON.stringify(with_({ party: 'p', switches: ['waiting'] })))).toEqual(with_({ party: 'p', switches: ['waiting'] }));
    expect(filtersParse(JSON.stringify(with_({ work: ['late'] })))).toEqual(with_({ work: ['late'] }));
    expect(filtersParse('{"people":"not a list","switches":["late","nonsense"]}')).toEqual(with_({ switches: ['late'] }));
    expect(filtersParse('not json')).toBeNull();
    expect(filtersParse(null)).toBeNull();
  });
});

describe('what the filter keeps', () => {
  it('keeps work by any one of the people chosen, or with nobody on it', () => {
    expect(keeps(item(), with_({ people: ['dana', 'tariq'] }), today, week)).toBe(true);
    expect(keeps(item(), with_({ people: ['dana'] }), today, week)).toBe(false);
    expect(keeps(item({ people: [], nobody: true }), with_({ people: [NOBODY] }), today, week)).toBe(true);
    expect(keeps(item(), with_({ people: [NOBODY] }), today, week)).toBe(false);
  });

  it('narrows by party, phase and status', () => {
    expect(keeps(item({ parties: ['internal', 'client'] }), with_({ party: 'client' }), today, week)).toBe(true);
    expect(keeps(item(), with_({ party: 'client' }), today, week)).toBe(false);
    expect(keeps(item(), with_({ phase: 'design' }), today, week)).toBe(false);
    expect(keeps(item(), with_({ status: 'in_progress' }), today, week)).toBe(true);
    expect(keeps(item(), with_({ status: 'done' }), today, week)).toBe(false);
  });

  it('switches combine: every one that is on must hold', () => {
    const lateOnly = item({ late: true });
    const both = item({ late: true, risk: true });
    expect(keeps(lateOnly, with_({ switches: ['late'] }), today, week)).toBe(true);
    expect(keeps(lateOnly, with_({ switches: ['late', 'risk'] }), today, week)).toBe(false);
    expect(keeps(both, with_({ switches: ['late', 'risk'] }), today, week)).toBe(true);
    expect(keeps(both, with_({ switches: ['late', 'risk'], people: ['dana'] }), today, week)).toBe(false);
  });

  it('reads due windows from today, and never counts done work as due', () => {
    expect(inWindow('overdue', '2027-03-09', false, today, week)).toBe(true);
    expect(inWindow('overdue', '2027-03-09', true, today, week)).toBe(false);
    expect(inWindow('overdue', today, false, today, week)).toBe(false);
    expect(inWindow('thisWeek', today, false, today, week)).toBe(true);
    expect(inWindow('thisWeek', '2027-03-13', false, today, week)).toBe(true);
    expect(inWindow('thisWeek', '2027-03-14', false, today, week)).toBe(false);
    expect(inWindow('thisWeek', '2027-03-09', false, today, week)).toBe(false);
    expect(inWindow('twoWeeks', '2027-03-23', false, today, week)).toBe(true);
    expect(inWindow('twoWeeks', '2027-03-24', false, today, week)).toBe(false);
    // A milestone delivered and waiting for its party is neither overdue nor still due.
    for (const due of ['2027-03-07', '2027-03-12']) expect((['overdue', 'thisWeek', 'twoWeeks'] as const).some((w) => keeps(item({ due, delivered: true }), with_({ due: w }), today, week)), due).toBe(false);
    expect(keeps(item({ due: '2027-03-20' }), with_({ due: 'thisWeek' }), today, week)).toBe(false);
    expect(keeps(item({ due: '2027-03-20' }), with_({ due: 'twoWeeks' }), today, week)).toBe(true);
  });
});

describe('the Late filter', () => {
  // Late by its due date; behind on its own work; held up behind late work; past only its planned day; done.
  const rows = [
    { id: 'late', late: true },
    { id: 'lateAndWaiting', late: true, waiting: true },
    { id: 'behind', progress: 'behind' },
    { id: 'pastItsDay', progress: 'late' },
    { id: 'done', status: 'done', progress: 'done' },
  ].map((x) => ({ parentId: null, status: 'not_started', critical: false, ready: true, start: '2027-02-01', finish: '2027-03-01', due: '2027-03-20', assignees: [], waitingOn: [], late: false, waiting: false, ...x }));
  const snapshot = { tasks: rows, people: [], counts: { late: 2 } } as unknown as PlanSnapshot;

  it('keeps exactly the tasks the plan counts as late, and none only behind or past its planned day', () => {
    const facts = filterFacts(snapshot, new Set());
    const kept = snapshot.tasks.filter((x) => keeps(facts.task(x), with_({ switches: ['late'] }), today, week));
    expect(kept.map((x) => x.id)).toEqual(['late', 'lateAndWaiting']);
    expect(kept.length).toBe(snapshot.counts.late);
    expect(visibleRows(snapshot.tasks, new Set(), 'late', null).map((x) => x.id)).toEqual(['late', 'lateAndWaiting']);
  });

  it('keeps what holds go-live, and nothing while no work leads to it', () => {
    const held = { ...snapshot, tasks: rows.map((x) => ({ ...x, critical: x.id === 'late' })) } as unknown as PlanSnapshot;
    const kept = (keyDate: object) => {
      const facts = filterFacts({ ...held, keyDate: keyDate as PlanSnapshot['keyDate'] }, new Set());
      return held.tasks.filter((x) => keeps(facts.task(x), with_({ switches: ['critical'] }), today, week)).map((x) => x.id);
    };
    expect([kept({ taskId: 'live' }), kept({ taskId: 'live', unlinked: { workEnds: '2027-04-30', work: true } })]).toEqual([['late'], []]);
  });
});

describe('the words for what can start', () => {
  const rows = [
    { id: 'gone' },
    { id: 'ahead', start: '2027-03-20', finish: '2027-03-30' },
    { id: 'waits', ready: false, waiting: true, waitingOn: ['gone'] },
    { id: 'begun', status: 'in_progress' },
    { id: 'given', milestone: true, delivered: { on: today, daysAfter: 1, to: 'client' } },
  ].map((x) => ({ parentId: null, status: 'not_started', critical: false, ready: true, start: '2027-02-01', finish: '2027-02-20', due: '2027-03-20', assignees: [], waitingOn: [], late: false, waiting: false, ...x }));
  const snapshot = { tasks: rows, people: [], today } as unknown as PlanSnapshot;
  const kept = (start: Filters['start']) => {
    const facts = filterFacts(snapshot, new Set());
    return snapshot.tasks.filter((x) => keeps(facts.task(x), with_({ start }), today, week)).map((x) => x.id);
  };

  it('parts what should have started from what can, and holds neither what waits nor what was delivered', () => {
    expect(kept('should')).toEqual(['gone']);
    expect(kept('can')).toEqual(['ahead']);
    expect(kept(null)).toHaveLength(5);
  });

  it('stands in the address and is kept with the rest', () => {
    expect(filtersFrom({ start: 'can' })).toEqual(with_({ start: 'can' }));
    expect(paramsOf(with_({ start: 'should' })).start).toBe('should');
    expect(filtersParse(JSON.stringify(with_({ start: 'can' })))).toEqual(with_({ start: 'can' }));
    expect(activeCount(with_({ start: 'can' }))).toBe(1);
    expect(sameFilters(with_({ start: 'can' }), NO_FILTERS)).toBe(false);
  });
});

describe('a part of the work bar opening the commitments list', () => {
  // Done, on track, late, at risk for every reason but being late, and work that starts later.
  const commitments: Commitment[] = [];
  const tasks: Pick<PlanSnapshot['tasks'][number], 'id' | 'parentId' | 'status' | 'critical' | 'ready' | 'start'>[] = [];
  const add = (id: string, start: string, over: Partial<Commitment> = {}) => {
    commitments.push({ taskId: id, name: id, kept: false, reasons: [], percentComplete: 0, owners: [], owedToPartyId: null, due: '2027-04-01', overdue: false, confidence: null, start, ...over } as unknown as Commitment);
    tasks.push({ id, parentId: null, status: over.kept ? 'done' : 'not_started', critical: false, ready: true, start });
  };
  for (let i = 0; i < 4; i++) add(`done${i}`, '2027-01-10', { kept: true, percentComplete: 100 });
  add('onTrack', '2027-03-01', { percentComplete: 40 });
  add('notYetProgressed', '2027-03-08');
  for (let i = 0; i < 5; i++) add(`overdue${i}`, '2027-02-01', { reasons: ['overdue'], overdue: true });
  add('landsLate', '2027-03-01', { reasons: ['lands_late'] });
  add('willMiss', '2027-03-01', { reasons: ['will_miss'] });
  add('behind', '2027-03-01', { reasons: ['behind'] });
  add('heldUp', '2027-03-01', { reasons: ['held_up'] });
  add('ownerAtRisk', '2027-03-01', { reasons: ['at_risk'] });
  add('laterButAtRisk', '2027-05-01', { reasons: ['held_up'] });
  for (let i = 0; i < 3; i++) add(`later${i}`, '2027-04-20');
  const snapshot = { tasks, people: [] } as unknown as PlanSnapshot;

  it('keeps exactly the commitments the part counts, for everyone and for the sponsor', () => {
    for (const dated of [false, true]) {
      // The sponsor reads no owner's mark (will miss, at risk): those two count by their dates, on track.
      const counts = dated ? { done: 4, onTrack: 4, late: 5, atRisk: 4 } : { done: 4, onTrack: 2, late: 5, atRisk: 6 };
      const facts = filterFacts(snapshot, new Set(), { today, dated });
      for (const part of WORK_PARTS) {
        const shown = commitments.filter((c) => keeps(facts.commitment(c), with_({ work: [part] }), today, week));
        expect(shown.length, `${part}${dated ? ' (sponsor)' : ''}`).toBe(counts[part]);
      }
      const stuck = commitments.filter((c) => keeps(facts.commitment(c), with_({ work: ['late', 'atRisk'] }), today, week));
      expect(stuck.length).toBe(counts.late + counts.atRisk);
    }
  });

  it('keeps no task that is not a commitment, and nothing that starts later', () => {
    const facts = filterFacts(snapshot, new Set(), { today, dated: false });
    expect(keeps(item(), with_({ work: ['onTrack'] }), today, week)).toBe(false);
    expect(keeps(facts.commitment(commitments.find((c) => c.taskId === 'later0')!), with_({ work: ['atRisk'] }), today, week)).toBe(false);
    // Work at risk is at risk whenever it is planned to start: it is not hidden among the work to come.
    expect(keeps(facts.commitment(commitments.find((c) => c.taskId === 'laterButAtRisk')!), with_({ work: ['atRisk'] }), today, week)).toBe(true);
    // Without the bar's facts, the list reads no place on the bar.
    expect(filterFacts(snapshot, new Set()).commitment(commitments[0]!).work).toBeNull();
  });
});

describe('the names of what narrows a list', () => {
  const choices = { people: [{ id: 'yousef', name: 'Yousef Karim' }], parties: [{ id: 'client', name: 'Qamar Health Cluster' }], phases: [{ id: '1', name: 'Build' }], myPersonId: null };
  const chosen: Filters = { ...NO_FILTERS, switches: ['risk'], due: 'thisWeek', people: ['yousef', NOBODY], party: 'client', phase: '1', work: ['late'] };

  it('are the words each was chosen by, as they stand within a line', () => {
    expect(filterNames(chosen, choices, { m: en, locale: 'en' })).toEqual(['late or at risk', 'late', 'this week', 'Yousef Karim', 'no one assigned', 'Qamar Health Cluster', 'Build']);
    expect(filterNames(chosen, choices, { m: ar, locale: 'ar' })).toHaveLength(activeCount(chosen));
  });

  it('leave out whoever is no longer there to choose', () => {
    expect(filterNames({ ...NO_FILTERS, people: ['gone'] }, choices, { m: en, locale: 'en' })).toEqual([]);
  });
});
