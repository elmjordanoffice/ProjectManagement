/**
 * The version that this person's last press on a page left each record at. What is taken back stands on the page again at once,
 * as it was read before the press, until the page's read comes round: pressed again meanwhile, it would be refused for a change
 * that was their own. Versions only grow, so somebody else's change, read or not, still comes first.
 */
export function ownVersions() {
  const left = new Map<string, number>();
  return {
    /** What the next change to it sends, where the page read it at `read`. */
    of: (id: string, read: number): number => Math.max(read, left.get(id) ?? read),
    /** A change to it was kept, and left it at this version. */
    keep: (id: string, { version }: { version: number }): void => void left.set(id, version),
  };
}
