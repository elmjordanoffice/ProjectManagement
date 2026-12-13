/**
 * Items as commitments (docs/delivery-and-agile.md section 17.2). A story assigned to someone in a
 * sprint is a commitment like any task: planning the sprint is the agreement, so it is due on its
 * sprint's last day unless it has a deadline of its own. An item in the backlog, in no sprint, is not
 * a commitment yet: nobody has agreed a date for it. In a sprint an item is never "behind", because a
 * sprint's work does not move evenly from 0% to 100%; the burndown answers that for the sprint as a
 * whole. "Stuck today" comes from the owner's own stand-up, and like "at risk: an owner said so" it
 * never reaches the sponsor (E32).
 */
import type { RiskReason } from '../commitments';
import type { ItemKind } from './model';

/** Whether an item is a commitment: it has an owner, is not an epic or a summary, and is in a sprint. */
export function itemIsCommitment(item: { kind: ItemKind; summary: boolean; ownerIds: readonly string[]; sprintId: string | null }): boolean {
  return item.ownerIds.length > 0 && item.kind !== 'epic' && !item.summary && item.sprintId !== null;
}

/**
 * When an item is due: its deadline when it has one; otherwise its sprint's last day. An item carried
 * over is due on its new sprint's last day, and the row says where it came from, so the move is never
 * silent: "Carried over from Sprint {n}".
 */
export function itemDue(item: { deadline: string | null }, sprint: { endsOn: string } | null): string | null {
  return item.deadline ?? sprint?.endsOn ?? null;
}

/** The reasons an item in a sprint is at risk: step 3c's, never "behind", and "Stuck today" when its owner said so in today's stand-up. */
export function sprintItemReasons(reasons: readonly RiskReason[], stuck: boolean): (RiskReason | 'stuck_today')[] {
  const kept: (RiskReason | 'stuck_today')[] = reasons.filter((r) => r !== 'behind');
  if (stuck) kept.push('stuck_today');
  return kept;
}

/** Who waits on an item when no unfinished item is linked after it: the product owner, who accepts it, or with none the project manager. */
export function itemWaitedOnBy(productOwner: string | null, projectManager: string): string {
  return productOwner ?? projectManager;
}
