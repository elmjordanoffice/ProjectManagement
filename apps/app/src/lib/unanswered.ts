/** Told when a save got no answer, or only that the server can't take it just now: the toasts say so, whatever the page that made it says itself. */
const hearers = new Set<(error: unknown) => void>();

export function onSaveUnanswered(tell: (error: unknown) => void): () => void {
  hearers.add(tell);
  return () => void hearers.delete(tell);
}

export const tellUnanswered = (error: unknown): void => hearers.forEach((tell) => tell(error));
