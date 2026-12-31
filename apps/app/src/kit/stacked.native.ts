/** The pages of the apps, which lie on each other, for whoever follows a link or draws them. Whoever keeps them says so (`shell/Pages.native.tsx`). */
export const stacked: {
  /** The address of the page that is open, and of the one that lies under it. */
  open: string | null;
  under: string | null;
  /** The address a space's own tab opened last: that page lies beside the first one and not on it. */
  byTab: string | null;
} = { open: null, under: null, byTab: null };

export const addressOf = (href: string): string => href.split(/[?#]/)[0]!;
