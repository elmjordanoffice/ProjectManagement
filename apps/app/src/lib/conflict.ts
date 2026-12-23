/**
 * A change refused because someone changed the record meanwhile (CONFLICT, "changedElsewhere"): the
 * pages on screen read again, so they show what changed and the person's next try starts from it,
 * as the refusal's words promise ("It now shows as it is."). Any other refusal leaves them as they are.
 */
import type { QueryClient } from '@tanstack/react-query';
import { httpStatus } from './trpc';

export function rereadAfterConflict(qc: QueryClient, error: unknown): Promise<void> | undefined {
  return httpStatus(error) === 409 ? qc.invalidateQueries() : undefined;
}
