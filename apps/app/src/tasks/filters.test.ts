import { describe, expect, it } from 'vitest';
import {
  activeCount,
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
  parties: ['internal'],
  phase: 'build',
  status: 'in_progress',
  due: '2027-03-12',
  late: false,
  critical: false,
  waiting: false,
  risk: false,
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
      group: 'phase',
    });
  });

  it('keeps the old single filter word working, and drops words it does not know', () => {
    expect(filtersFrom({ filter: 'risk' })).toEqual(with_({ switches: ['risk'] }));
    expect(filtersFrom({ filter: 'mine', status: 'finished', due: 'someday' })).toEqual(NO_FILTERS);
  });

  it('writes the same filter back, leaving out what is not chosen', () => {
    const f = with_({ people: ['a'], switches: ['risk', 'late'] });
    expect(paramsOf(f)).toEqual({ people: 'a', party: undefined, phase: undefined, status: undefined, due: undefined, filter: 'late,risk', group: undefined });
    expect(filtersFrom(paramsOf(f) as Record<string, string | undefined>)).toEqual({ ...f, switches: ['late', 'risk'] });
  });

  it('counts the choices that narrow the list, and compares filters whatever the order of people', () => {
    expect(activeCount(with_({ people: ['a', 'b'], due: 'overdue', switches: ['late'], group: 'person' }))).toBe(4);
    expect(sameFilters(with_({ people: ['a', 'b'] }), with_({ people: ['b', 'a'] }))).toBe(true);
    expect(sameFilters(with_({ people: ['a'] }), with_({ people: ['a'], switches: ['late'] }))).toBe(false);
  });

  it('reads back a filter kept on the device, and nothing from a broken one', () => {
    expect(filtersParse(JSON.stringify(with_({ party: 'p', switches: ['waiting'] })))).toEqual(with_({ party: 'p', switches: ['waiting'] }));
    expect(filtersParse('{"people":"not a list","switches":["late","nonsense"]}')).toEqual(with_({ switches: ['late'] }));
    expect(filtersParse('not json')).toBeNull();
    expect(filtersParse(null)).toBeNull();
  });
});

describe('what the filter keeps', () => {
  it('keeps work by any one of the people chosen, or with nobody on it', () => {
    expect(keeps(item(), with_({ people: ['dana', 'tariq'] }), today, week)).toBe(true);
    expect(keeps(item(), with_({ people: ['dana'] }), today, week)).toBe(false);
    expect(keeps(item({ people: [] }), with_({ people: [NOBODY] }), today, week)).toBe(true);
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
    expect(keeps(item({ due: '2027-03-20' }), with_({ due: 'thisWeek' }), today, week)).toBe(false);
    expect(keeps(item({ due: '2027-03-20' }), with_({ due: 'twoWeeks' }), today, week)).toBe(true);
  });
});
