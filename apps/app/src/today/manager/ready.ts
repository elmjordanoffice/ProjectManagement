import type { ContractItemKind } from '@almodeer/domain';
import type { Commitment } from '../../commitments/data';

/** The facts nobody has checked, by kind, in the order the contract's page has them. */
export function factsByKind(items: readonly { kind: ContractItemKind; reviewStatus: string }[]): { kind: ContractItemKind; count: number }[] {
  const counts = new Map<ContractItemKind, number>();
  for (const { kind, reviewStatus } of items) if (reviewStatus === 'proposed') counts.set(kind, (counts.get(kind) ?? 0) + 1);
  return [...counts].map(([kind, count]) => ({ kind, count }));
}

/** The next date the contract sets that nothing has met. One delivered and waiting to be accepted has nothing left to land. */
export const nextInContract = (commitments: readonly Commitment[], today: string): Commitment | null =>
  commitments.filter((c) => c.milestone && !c.kept && !c.delivered && c.dueSource === 'deadline' && c.due >= today).sort((a, b) => a.due.localeCompare(b.due))[0] ?? null;

/** As many as the day's own column has room for. */
const FEW = 4;

/** Work that nothing holds up and nobody has begun, the first planned first; what is far off waits for its day. */
export const canStart = (commitments: readonly Commitment[], today: string, within: (on: string) => boolean): Commitment[] =>
  commitments.filter((c) => !c.milestone && !c.kept && !c.waitsToStart && c.percentComplete === 0 && (c.start <= today || within(c.start))).sort((a, b) => a.start.localeCompare(b.start)).slice(0, FEW);

/** Work that has begun, the soonest due first. */
export const underWay = (commitments: readonly Commitment[]): Commitment[] =>
  commitments.filter((c) => !c.milestone && !c.kept && c.percentComplete > 0).sort((a, b) => a.due.localeCompare(b.due)).slice(0, FEW);
