import { describe, expect, it } from 'vitest';
import type { CalendarRowView, DatesView } from '../living/data';
import { datesOnTheLine, milestoneOf, ON_THE_LINE, termsOf } from './terms';
import type { ContractShare, ContractView } from './useContract';

const occurrence = (id: string | null, on: string, over: object = {}) => ({ subject: id ? { kind: 'task', id, label: '' } : null, on, candidates: null, state: 'upcoming', mark: null, ...over });
const inPlan = (id: string, on: string, over: object = {}) => ({ source: 'plan', label: id, occurrence: occurrence(id, on, over), standsFor: null }) as unknown as CalendarRowView;
/** The row of a confirmed rule that gives the same day of the same clause as the plan's milestone. */
const inRule = (label: string, on: string, standsFor: { id: string; name: string } | null) => ({ source: 'rule', label, occurrence: occurrence(null, on), standsFor }) as unknown as CalendarRowView;
const view = (...later: CalendarRowView[]) => ({ today: '2027-03-10', groups: { earlier: [], passed: [], coming_up: [], later } }) as unknown as DatesView;
const share = (id: string, taskId: string | null, over: object = {}) => ({ id, taskId, trigger: id, percentage: 30, happenedOn: null, request: null, ...over }) as unknown as ContractShare;
const contract = (...shares: ContractShare[]) => ({ shares }) as unknown as ContractView;
const said = { notRequested: 'not requested', requested: 'requested', paid: 'paid' };

describe('the contract’s line', () => {
  const release = { id: 'm4', name: 'Release for testing' };

  it('keeps a milestone whose date stands in a rule’s own row, by its own name, and the share it releases joined to it', () => {
    const { dates, shares } = termsOf(view(inPlan('m3', '2027-04-30'), inRule('The portal release', '2027-06-15', release)), contract(share('30% on release', 'm4')), said);
    expect(dates.map((d) => [d.id, d.name, d.due.on])).toEqual([['m3', 'm3', '2027-04-30'], ['m4', 'Release for testing', '2027-06-15']]);
    expect(shares[0]!.date).toBe('m4');
  });

  it('has the day a milestone was met beside the contract’s, which stays its own', () => {
    const { dates } = termsOf(view(inPlan('Go-live', '2026-09-30', { state: 'marked', mark: { status: 'done', note: null, on: '2026-10-28' } }), inPlan('m3', '2027-04-30')), contract(), said);
    expect(dates.map((d) => [d.due.on, d.met, d.metOn])).toEqual([['2026-09-30', true, '2026-10-28'], ['2027-04-30', false, null]]);
  });

  it('leaves out a rule’s date that is no milestone’s', () => {
    expect(milestoneOf(inRule('A progress report', '2027-03-11', null))).toBeNull();
    expect(datesOnTheLine(view(inRule('A progress report', '2027-03-11', null), inPlan('m3', '2027-04-30')), []).shown.map((r) => r.label)).toEqual(['m3']);
  });

  it('keeps those that release a share where there are more than fit, and counts the rest', () => {
    const many = Array.from({ length: ON_THE_LINE + 2 }, (_, i) => inPlan(`m${i}`, `2027-04-${10 + i}`));
    const { shown, rest } = datesOnTheLine(view(...many, inRule('The portal release', '2027-06-15', { id: 'last', name: 'Last' })), [share('10%', 'last')]);
    expect(rest).toBe(3);
    expect(shown).toHaveLength(ON_THE_LINE);
    expect(milestoneOf(shown.at(-1)!)).toEqual({ id: 'last', name: 'Last' });
  });

  it('has the dates that were kept from the contract before the Schedule has them, and as many as there is room for', () => {
    const kept = (date: string) => ({ factId: `f ${date}`, name: 'Practical completion', date });
    const { dates, rest } = termsOf(view(inPlan('m3', '2027-04-30')), contract(), said, [kept('2027-05-31'), kept('2027-02-01')]);
    expect(dates.map((d) => [d.id, d.due.on, d.met])).toEqual([['f 2027-02-01', '2027-02-01', false], ['m3', '2027-04-30', false], ['f 2027-05-31', '2027-05-31', false]]);
    expect(rest).toBe(0);
    const full = termsOf(view(...Array.from({ length: ON_THE_LINE - 1 }, (_, i) => inPlan(`m${i}`, `2027-04-${10 + i}`))), contract(), said, [kept('2027-02-01'), kept('2027-05-31')]);
    expect(full.dates.at(-1)!.id).toBe('f 2027-05-31');
    expect([full.dates.length, full.rest]).toEqual([ON_THE_LINE, 1]);
  });
});
