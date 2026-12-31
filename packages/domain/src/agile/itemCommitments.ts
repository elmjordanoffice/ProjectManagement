/**
 * Items as commitments (docs/delivery-and-agile.md section 17.2). Which work is a commitment is `buildCommitments`'s to say, and
 * when it is due `dueOf`'s, for items as for any other work. Who waits on an item is said here.
 */

/**
 * Who accepts an item, and so waits on it while nothing unfinished comes after it: the product owner. One of the
 * client's own people reads and accepts only what is shared with their party, so nothing else waits for them. Null
 * where nobody accepts it: then the project manager waits on it, as on any other work.
 */
export function itemAcceptedBy(productOwner: { personId: string; partyId: string; ours: boolean } | null, sharedWith: readonly string[]): string | null {
  return productOwner && (productOwner.ours || sharedWith.includes(productOwner.partyId)) ? productOwner.personId : null;
}
