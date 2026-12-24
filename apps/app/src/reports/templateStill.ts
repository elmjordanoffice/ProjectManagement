/** The template a row is scheduled with, while the organisation still offers it; otherwise none, so that one replaced or removed since is never sent back. */
export function templateStill(offered: readonly { id: string }[], chosen: string | null): string | null {
  return offered.some(({ id }) => id === chosen) ? chosen : null;
}
