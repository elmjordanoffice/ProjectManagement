/** How far the reading of a contract is, from what the server says of it. No screen here, so it is tested alone. */
import type { AppRouterOutputs } from '@almodeer/server/router';
import { contractPageWords, pluralise, type Locale } from '@almodeer/i18n';

export type ReadingState = AppRouterOutputs['reading']['state'];

/** Where the contract stands: whether there is one, whether its reading is finished or stopped partway, and whether its facts were checked. */
export type ContractStage = 'none' | 'unread' | 'reading' | 'failed' | 'partly' | 'facts' | 'read';

/** Its words are being taken out of the files, or Deputy is reading them. */
export const isReading = ({ run, documents }: ReadingState): boolean => run?.status === 'queued' || run?.status === 'running' || documents.pending > 0;

export function stageOf(state: ReadingState, hasContract: boolean): ContractStage {
  const { counts } = state;
  const checked = (counts?.confirmed ?? 0) + (counts?.corrected ?? 0);
  // What somebody wrote down themselves stands without the contract's own file.
  if (!hasContract) return checked ? 'read' : 'none';
  // A second reading takes nothing away: what the first one found stands until it is done.
  if (isReading(state) && !state.stands) return 'reading';
  if ((counts?.proposed ?? 0) > 0) return state.stopped && !isReading(state) ? 'partly' : 'facts';
  if (checked > 0) return 'read';
  if (state.run?.status === 'failed') return 'failed';
  return state.run ? 'read' : 'unread';
}

/** What Deputy is doing now: a line for each step that is really under way, and none that guesses how long it takes. */
export function stepWords(locale: Locale, state: ReadingState): string {
  const w = contractPageWords(locale).written.steps;
  const { run, counts } = state;
  const found = (counts?.proposed ?? 0) + (counts?.confirmed ?? 0) + (counts?.corrected ?? 0) + (counts?.rejected ?? 0);
  if (run?.step === 'issues') return pluralise(locale, w.issues, found);
  if (run?.step !== 'questions') return w.extract;
  return counts?.findingsOpen ? pluralise(locale, w.questions, counts.findingsOpen) : w.noPoints;
}
