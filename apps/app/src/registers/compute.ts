/**
 * What the register pages work out from the rows the server returned (docs/spaces-and-registers.md
 * sections 6 and 12): the risks in their order, the links of a record and each deliverable's steps toward acceptance. Code computes every count and date here from confirmed rows; nothing here
 * judges a person or ranks anyone.
 */
import type { Level, RiskRating } from '@almodeer/domain';
import type { Check, DeliverablesData, Entry, Link } from './data';

const LEVEL_STEP: Record<Level, number> = { low: 1, medium: 2, high: 3 };

const rating = (e: Entry, key: 'likelihood' | 'impact') => ((e.fields as Record<string, unknown>)[key] ?? null) as RiskRating | null;

/** How serious a risk reads on the map, highest first: needing attention, then the folded impact and likelihood, then its number. */
function seriousness(e: Entry): number[] {
  const l = rating(e, 'likelihood');
  const i = rating(e, 'impact');
  const step = (r: RiskRating | null) => (r === null ? 0 : typeof r === 'number' ? r : LEVEL_STEP[r] * 2 - 1);
  return [e.needsAttention ? 1 : 0, step(i), step(l), -(e.number ?? 0)];
}

/** The open risks, the ones that need attention first, as the plain list and the map's numbered risks order them. */
export function risksInOrder(entries: readonly Entry[]): Entry[] {
  return entries
    .filter((e) => e.kind === 'risk')
    .sort((a, b) => {
      if (a.open !== b.open) return a.open ? -1 : 1;
      const x = seriousness(a);
      const y = seriousness(b);
      for (let k = 0; k < x.length; k++) if (x[k] !== y[k]) return y[k]! - x[k]!;
      return 0;
    });
}

/** The links of one record, each with the other end's name. */
export function linksOf(links: readonly Link[], id: string, pick: (other: Link['to'], relation: string) => boolean = () => true): { relation: string; end: Link['to'] }[] {
  return links.flatMap((l) => {
    if (l.from.id === id && pick(l.to, l.relation)) return [{ relation: l.relation, end: l.to }];
    if (l.to.id === id && pick(l.from, l.relation)) return [{ relation: l.relation, end: l.from }];
    return [];
  });
}

// The quality and acceptance checklist (section 6.11).

export type StepKey = 'criteria' | 'checks' | 'delivered' | 'accepted';
export const STEPS: readonly StepKey[] = ['criteria', 'checks', 'delivered', 'accepted'];

export interface DeliverableSteps {
  key: string;
  label: string;
  factId: string;
  taskId: string | null;
  checks: Check[];
  passed: number;
  done: Record<StepKey, boolean>;
  /** Whether each step can be told: delivery and acceptance are read through its task, so not without one. */
  known: Record<StepKey, boolean>;
  deliverable: DeliverablesData['deliverables'][number];
}

/**
 * Each confirmed deliverable's four steps: criteria set (the contract ties one to it, or a check exists),
 * checks done, delivered, accepted (step 3a). Delivery and acceptance are read through its task, so
 * without one (`taskId` null) neither is known, and the page says so in place of "not yet".
 */
export function deliverableSteps(deliverables: DeliverablesData['deliverables'], checks: readonly Check[]): DeliverableSteps[] {
  return deliverables.map((d) => {
    const own = checks.filter((c) => c.subjectKey === `deliverable:${d.key}`);
    const passed = own.filter((c) => c.status === 'passed').length;
    const settled = own.length > 0 && own.every((c) => c.status === 'passed' || c.status === 'not_applicable');
    return {
      key: d.key,
      label: d.label,
      factId: d.factId,
      taskId: d.taskId,
      checks: own,
      passed,
      done: { criteria: own.length > 0 || d.hasCriteria, checks: settled, delivered: d.deliveredOn !== null, accepted: d.acceptedOn !== null },
      known: { criteria: true, checks: true, delivered: d.taskId !== null, accepted: d.taskId !== null },
      deliverable: d,
    };
  });
}

/** The checks someone reads without step 3a's delivery and acceptance, grouped by what they check. */
export function checksBySubject(checks: readonly Check[]): { key: string; subject: string; checks: Check[] }[] {
  const groups: { key: string; subject: string; checks: Check[] }[] = [];
  for (const c of checks) {
    const g = groups.find((x) => x.key === c.subjectKey) ?? (groups.push({ key: c.subjectKey, subject: c.subject, checks: [] }), groups[groups.length - 1]!);
    g.checks.push(c);
  }
  return groups;
}
