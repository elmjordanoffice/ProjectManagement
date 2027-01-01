/** How far the reading of a contract is, from what the server says of it. No screen here, so it is tested alone. */
import type { AppRouterOutputs } from '@almodeer/server/router';
import { contractPageWords, pluralise, type Locale, type Messages } from '@almodeer/i18n';

export type ReadingState = AppRouterOutputs['reading']['state'];

/** Where the contract stands: whether there is one, whether its reading is finished or stopped partway, and whether its facts were checked. */
export type ContractStage = 'none' | 'unread' | 'reading' | 'failed' | 'partly' | 'facts' | 'read';

type Dates = AppRouterOutputs['dates']['view'];
type View = AppRouterOutputs['contractPage']['view'];

/** What the contract asks of whoever keeps it, the first that is so: the points it leaves open, once its facts are here to rest them on, then the facts to check. */
export const contractAsks = (stage: ContractStage, { points, proposed }: { points: number; proposed: number }): { is: 'settle' | 'check'; n: number } | null =>
  points && (stage === 'facts' || stage === 'read') ? { is: 'settle', n: points } : proposed ? { is: 'check', n: proposed } : null;

/** The contract's rules whose first date somebody has still to look up. */
export const undatedRules = (dates: Dates) => dates.groups.needs_a_date.filter((row) => row.rule);
/** What the contract asks for without a day: the promises nobody has dated, and those rules. */
export const undatedCount = (view: View, dates: Dates): number => view.undated.length + undatedRules(dates).length;

/** Its words are being taken out of the files, or Deputy is reading them. */
export const isReading = ({ run, documents }: ReadingState): boolean => run?.status === 'queued' || run?.status === 'running' || documents.pending > 0;

/** The copy's answers are written by hand, and none of them is for the files that are here. */
export const unwritten = ({ run }: Pick<ReadingState, 'run'>): boolean => run?.status === 'failed' && run.errorCode === 'recording_missing' && run.whole;

/** Why the last reading stopped, as a sentence of its own. */
export const whyStopped = (m: Messages, { errorCode }: Pick<NonNullable<ReadingState['run']>, 'errorCode'>): string =>
  m.reading.errors[(errorCode && errorCode in m.reading.errors ? errorCode : 'other') as keyof Messages['reading']['errors']];

/** Whether it is any use to have Deputy read the contract. */
export const canRead = (state: Pick<ReadingState, 'ai' | 'run'>): boolean => state.ai.available && !unwritten(state);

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
