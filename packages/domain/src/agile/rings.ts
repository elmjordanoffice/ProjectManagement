/**
 * The health rings on a project with sprints (docs/delivery-and-agile.md section 17.4): five checks
 * join step 3c's, each in its domain; a Step by step project's rings hold step 3c's checks only. The
 * rings stay the managers' (E30), explain and never decide: no ring feeds the status. A column over
 * its limit counts in the resources ring as the board's, never against a person.
 */
import { withOff, type DayOff } from '../dayOff';
import { AGILE_RING_CHECKS, healthRings, type Ring, type RingCheck, type RingCheckKey, type RingDomain, type RingItem, type RingRecords } from '../rings';
import { likelyAfterDue, type ReleaseForecast } from './releaseForecast';

/** The records the five checks read, for the managers. */
export interface AgileRingRecords {
  /** Each release not delivered, with its forecast and its milestone's name, due date, the day off that stands behind it, and clause (null for a release no milestone names). */
  releases: readonly { forecast: Pick<ReleaseForecast, 'releaseId' | 'name' | 'case' | 'likely' | 'milestoneId'>; due: string | null; source: string | null; off?: DayOff }[];
  /** How many sprints have closed; none in continuous flow. */
  closedSprints: number;
  /** Done items of closed sprints the product owner has neither accepted nor returned. */
  unanswered: readonly { id: string; name: string }[];
  /** Whether a sprint is active, and its items with no acceptance criteria. */
  activeSprint: boolean;
  withoutCriteria: readonly { id: string; name: string }[];
  /** The board's columns over their limit; null when no column has a limit (board.ts `columnsOverLimit`). */
  overLimit: readonly { id: string; name: string; count: number; limit: number }[] | null;
  /** Closed sprints with no review or no retrospective recorded. */
  unrecorded: readonly { id: string; number: number; review: boolean; retrospective: boolean }[];
}

const check = (key: RingCheckKey, items: RingItem[] | null, when: 'attention' | 'late'): RingCheck =>
  items === null ? { key, state: 'no_data', count: 0, items: [] } : { key, state: items.length > 0 ? when : 'fine', count: items.length, items };

/** The five checks, by domain. */
export function agileRingChecks(r: AgileRingRecords): Record<keyof typeof AGILE_RING_CHECKS, RingCheck[]> {
  const tied = r.releases.filter((x) => x.forecast.milestoneId !== null);
  const late = tied
    .filter((x) => likelyAfterDue(x.forecast, x.due))
    .map((x): RingItem => ({ kind: 'release', id: x.forecast.releaseId, name: x.forecast.name, likely: x.forecast.likely, due: x.due, source: x.source, ...withOff(x) }));
  // Whether anything can be said is the forecast's own answer: in continuous flow no sprint ever closes.
  const unknown = tied.every((x) => x.forecast.case === 'too_early');
  return {
    schedule: [check('releases_after_due', unknown ? null : late, 'late')],
    scope: [
      check('items_unanswered', r.closedSprints === 0 ? null : r.unanswered.map((i) => ({ kind: 'item', id: i.id, name: i.name })), 'attention'),
      check('items_without_criteria', r.activeSprint ? r.withoutCriteria.map((i) => ({ kind: 'item', id: i.id, name: i.name })) : null, 'attention'),
    ],
    resources: [check('columns_over_limit', r.overLimit === null ? null : r.overLimit.map((c) => ({ kind: 'column', id: c.id, name: c.name, count: c.count, limit: c.limit })), 'attention')],
    governance: [
      check(
        'sprints_unrecorded',
        r.closedSprints === 0 ? null : r.unrecorded.map((s) => ({ kind: 'sprint', id: s.id, name: '', number: s.number, lacks: [...(s.review ? [] : ['review' as const]), ...(s.retrospective ? [] : ['retrospective' as const])] })),
        'attention',
      ),
    ],
  };
}

/** The seven rings with the five checks joined, each after its domain's own; with no agile records, step 3c's rings as they are. */
export function healthRingsWithSprints(records: RingRecords, agile: AgileRingRecords | null): Ring[] {
  const rings = healthRings(records);
  if (!agile) return rings;
  const extra = agileRingChecks(agile) as Partial<Record<RingDomain, RingCheck[]>>;
  return rings.map((ring) => {
    const checks = [...ring.checks, ...(extra[ring.domain] ?? [])];
    const noData = checks.filter((c) => c.state === 'no_data').length;
    return { ...ring, checks, attention: checks.filter((c) => c.state === 'attention' || c.state === 'late').length, noData, tooLittleData: noData === checks.length };
  });
}
