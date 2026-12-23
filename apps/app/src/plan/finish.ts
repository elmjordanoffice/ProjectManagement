/**
 * When things finish, read from one place (docs/architecture.md section 3.19). The project's finish is
 * `finishOf` over the forecast that `status.read` returns, and a milestone's dates are `datesOf` over what
 * the plan snapshot holds of it. Pages say them with packages/i18n/src/finishWords.ts; the plan's own
 * planned date belongs to the Schedule's cells and the move of unfinished work alone.
 */
import { finishOf, type Finish } from '@almodeer/domain';
import { useStatus } from '../status/data';

export { datesOf, expectedTrack, finishTone } from './finishDates';

/** The project's finish: `null` while it loads, when it failed to load, and for a reader who holds no forecast. */
export function useFinish(projectId?: string): { finish: Finish | null; loading: boolean; failed: boolean } {
  const { data, isLoading, isError } = useStatus(projectId);
  return { finish: data?.forecast ? finishOf(data.forecast) : null, loading: isLoading, failed: isError };
}
