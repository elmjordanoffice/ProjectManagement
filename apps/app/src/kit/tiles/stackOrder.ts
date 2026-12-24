/**
 * A stack's cards from the front one back. One that was brought forward leads, and those that stood before it go to the
 * back in their own order. Once it has been answered and is gone, the one that stood `after` it leads.
 */
export function turned<T extends { id: string }>(cards: readonly T[], first: string | null, after: string | null = null): readonly T[] {
  const place = (id: string | null) => cards.findIndex((card) => card.id === id);
  const at = place(first) >= 0 ? place(first) : place(after);
  return at <= 0 ? cards : [...cards.slice(at), ...cards.slice(0, at)];
}
