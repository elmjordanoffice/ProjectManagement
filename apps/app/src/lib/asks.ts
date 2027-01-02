/** What a question to the server is, read from the name its answer is kept under. */
import type { Query } from '@tanstack/react-query';

type Kept = Pick<Query, 'queryKey'>;

/** The server's own name for it, in its parts; null for what isn't asked by one. */
export const pathOf = ({ queryKey: [root] }: Kept): readonly string[] | null => (Array.isArray(root) ? (root as string[]) : null);

/** The project it is about, where it names one. */
export function projectOf({ queryKey: [, of] }: Kept): string | null {
  const input = (of as { input?: { projectId?: unknown } } | undefined)?.input;
  return typeof input?.projectId === 'string' ? input.projectId : null;
}
