import { describe, expect, it } from 'vitest';
import { areasWorstFirst, leadCheck, checksWorstFirst } from './ringOrder';
import { AGILE_RING_CHECKS, RING_CHECKS, RING_DOMAINS, type CheckState, type RingCheck, type RingCheckKey, type RingDomain } from './rings';

const check = (key: RingCheckKey, state: CheckState): RingCheck => ({ key, state, count: state === 'late' || state === 'attention' ? 1 : 0, items: [] });
const area = (domain: RingDomain, states: readonly CheckState[]) => ({ domain, checks: states.map((state, i) => check(RING_CHECKS[domain][i]!, state)) });

/** The patient portal on 10 March 2027, as the design has it. */
const PORTAL = [
  area('governance', ['fine', 'fine']),
  area('scope', ['attention', 'no_data', 'fine']),
  area('schedule', ['late', 'attention', 'fine', 'attention', 'late', 'fine', 'no_data']),
  area('finance', ['fine', 'late', 'fine', 'fine']),
  area('stakeholders', ['no_data', 'attention', 'attention', 'no_data', 'attention']),
  area('resources', ['attention', 'fine', 'no_data']),
  area('risk', ['attention', 'fine', 'late', 'no_data']),
];

describe('project health, worst first', () => {
  it('puts the areas with the most to see to first, and of as many the one with more late', () => {
    expect(areasWorstFirst(PORTAL).map((a) => a.domain)).toEqual(['schedule', 'stakeholders', 'risk', 'finance', 'scope', 'resources', 'governance']);
  });

  it('puts an area with nothing recorded after one that is fine', () => {
    expect(areasWorstFirst([area('governance', ['no_data', 'no_data']), area('scope', ['no_data', 'fine', 'fine'])]).map((a) => a.domain)).toEqual(['scope', 'governance']);
  });

  it('puts what is late before what needs attention, then what is fine, then what has no data, and keeps the order within each', () => {
    expect(checksWorstFirst(PORTAL[2]!.checks).map((c) => c.key)).toEqual(['dates_missed', 'finish_after_contract', 'dates_expected_missed', 'critical_at_risk', 'dates_unlinked', 'dependencies_late', 'duties_late']);
  });

  it('takes an area’s one reason from what is late, and of those from what says the most', () => {
    const lead = (domain: RingDomain) => leadCheck(PORTAL.find((a) => a.domain === domain)!)?.key ?? null;
    expect(lead('schedule')).toBe('finish_after_contract');
    expect(lead('risk')).toBe('assumptions_unverified');
    expect(lead('stakeholders')).toBe('parties_quiet');
    expect(lead('governance')).toBeNull();
  });

  it('knows where every check of an area stands', () => {
    for (const domain of RING_DOMAINS) {
      const keys: RingCheckKey[] = [...RING_CHECKS[domain], ...((AGILE_RING_CHECKS as Partial<Record<RingDomain, readonly RingCheckKey[]>>)[domain] ?? [])];
      // Alone in trouble beside the rest, each is found; two in trouble are never a tie that the order leaves open.
      for (const [i, key] of keys.entries())
        for (const other of keys.slice(i + 1)) {
          const [one, two] = [
            [key, other],
            [other, key],
          ].map((pair) => leadCheck({ domain, checks: pair.map((k) => check(k!, 'attention')) })?.key);
          expect(one, `${key} and ${other}`).toBe(two);
        }
    }
  });
});
