/** What the plan pages share, kept free of React so pure modules can use it. */
import { PLAN_KINDS } from '@almodeer/domain';
import { formatDate, interpolate, type Locale, type Messages } from '@almodeer/i18n';

/**
 * How many plans a reader reads versions of, the charter among them: a team member reads none of the
 * stakeholder register, the risk register or the communication plan (decision E37). The page's line, its
 * sentence and its bar all count these.
 */
export const plansCounted = (projectRole: string | null): number => (projectRole === 'team' ? PLAN_KINDS.length - 3 : PLAN_KINDS.length);

/** Deputy's work on a plan (drafting, a second opinion, a kickoff draft) is under way. Kept free of React so pure modules can use it. */
export const isRunning = (status: string | null | undefined): boolean => status === 'queued' || status === 'running';

/** Once the work has started: the day its kick-off was held, never as the day the project started, and that the drafts are for it. */
export const startedText = (m: Messages, locale: Locale, started: { on: string | null }): string =>
  started.on ? interpolate(m.kickoff.heldOn, { date: formatDate(locale, started.on, 'long') }) : m.kickoff.started;
