/**
 * Readiness on a project with sprints (docs/delivery-and-agile.md section 17.7): four keys join the
 * stages, each worked out from the records with no threshold Almodeer chose. `app.readiness_evidence`
 * gains them as counts only. A Step by step project's readiness is unchanged: these keys are assessed
 * only for a project with sprints, after the stage's own.
 */
import { READINESS_AGILE, type Stage } from '../path';
import type { ReadinessMark, ReadinessStatus } from '../readiness';
import type { EstimateMode } from './model';

/** What the four keys read: counts and a release's name, never an entry or a person. */
export interface AgileReadinessEvidence {
  /** How the work runs names a product owner. */
  productOwnerNamed: boolean;
  /** Lines in the definition of done. */
  doneLines: number;
  estimates: EstimateMode;
  /** The first release, in order, and how many of its items have no estimate; null with no release. */
  firstRelease: { name: string; unestimated: number } | null;
  /** Closed sprints, and those with no review or no retrospective recorded. */
  closedSprints: number;
  closedWithoutRecords: number;
}

export type AgileReadinessReason =
  | 'product_owner_named'
  | 'product_owner_missing'
  | 'done_defined'
  | 'done_empty'
  | 'no_release'
  | 'release_unestimated'
  | 'release_estimated'
  | 'items_counted'
  | 'no_sprint_closed'
  | 'sprints_unreviewed'
  | 'sprints_reviewed'
  | 'marked_not_applicable';

export interface AgileReadinessItem {
  key: string;
  status: ReadinessStatus;
  auto: true;
  reason: AgileReadinessReason;
  /** The number the reason speaks of, when it has one. */
  count: number | null;
  /** The release the reason names, for "{n} items in {release} have no estimate." */
  release: string | null;
  note: string | null;
}

type Outcome = Pick<AgileReadinessItem, 'status' | 'reason'> & { count?: number; release?: string };

const CHECKS: Readonly<Record<string, (e: AgileReadinessEvidence) => Outcome>> = {
  productOwnerNamed: (e) => (e.productOwnerNamed ? { status: 'ready', reason: 'product_owner_named' } : { status: 'missing', reason: 'product_owner_missing' }),
  doneDefined: (e) => (e.doneLines > 0 ? { status: 'ready', reason: 'done_defined', count: e.doneLines } : { status: 'missing', reason: 'done_empty' }),
  firstReleaseEstimated: (e) => {
    if (!e.firstRelease) return { status: 'missing', reason: 'no_release' };
    if (e.estimates === 'items') return { status: 'ready', reason: 'items_counted', release: e.firstRelease.name };
    if (e.firstRelease.unestimated > 0) return { status: 'missing', reason: 'release_unestimated', count: e.firstRelease.unestimated, release: e.firstRelease.name };
    return { status: 'ready', reason: 'release_estimated', release: e.firstRelease.name };
  },
  sprintsReviewed: (e) => {
    if (e.closedSprints === 0) return { status: 'missing', reason: 'no_sprint_closed' };
    if (e.closedWithoutRecords > 0) return { status: 'missing', reason: 'sprints_unreviewed', count: e.closedWithoutRecords };
    return { status: 'ready', reason: 'sprints_reviewed', count: e.closedSprints };
  },
};

/** The agile keys of a stage, assessed from the evidence; a key the project manager marked as not applying stays so. */
export function assessAgileReadiness(stage: Stage | 'monitoring', evidence: AgileReadinessEvidence, marks: readonly ReadinessMark[]): AgileReadinessItem[] {
  const byKey = new Map(marks.map((m) => [m.key, m]));
  const keys = stage === 'monitoring' ? [] : (READINESS_AGILE[stage] ?? []);
  return keys.map((key): AgileReadinessItem => {
    const mark = byKey.get(key);
    if (mark?.status === 'not_applicable') return { key, status: 'not_applicable', auto: true, reason: 'marked_not_applicable', count: null, release: null, note: mark.note };
    const o = CHECKS[key]!(evidence);
    return { key, status: o.status, auto: true, reason: o.reason, count: o.count ?? null, release: o.release ?? null, note: null };
  });
}
