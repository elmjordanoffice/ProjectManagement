/**
 * Items as commitments (docs/delivery-and-agile.md section 17.2). A story assigned to someone in a
 * sprint is a commitment like any task: planning the sprint is the agreement, so it is due on its
 * sprint's last day unless it has a deadline of its own. An item in the backlog, in no sprint, is not
 * a commitment yet: nobody has agreed a date for it. In a sprint an item is never "behind", because a
 * sprint's work does not move evenly from 0% to 100%; the burndown answers that for the sprint as a
 * whole. What puts an item at risk is `buildCommitments`'s to say, as of any other work.
 */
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

/**
 * Who accepts an item, and so waits on it while nothing unfinished comes after it: the product owner. One of the
 * client's own people reads and accepts only what is shared with their party, so nothing else waits for them. Null
 * where nobody accepts it: then the project manager waits on it, as on any other work.
 */
export function itemAcceptedBy(productOwner: { personId: string; partyId: string; ours: boolean } | null, sharedWith: readonly string[]): string | null {
  return productOwner && (productOwner.ours || sharedWith.includes(productOwner.partyId)) ? productOwner.personId : null;
}
