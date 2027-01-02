/**
 * The ceremonies' and the agile charts' data (docs/delivery-and-agile.md sections 10 to 12): the
 * queries each screen reads, refreshed together after any change, and a refusal in the person's words.
 */
import { useQueryClient } from '@tanstack/react-query';
import type { Messages } from '@almodeer/i18n';
import type { AppRouterOutputs } from '@almodeer/server/router';
import { useLook } from '../kit/look';
import { puttingBack, standsAgain } from '../lib/putBack';
import { whyRefused } from '../lib/readErrorText';
import { errorCode, useTRPC } from '../lib/trpc';
import { useSaid } from '../plan/said';
import { useRefreshSprints } from '../sprints/data';
import type { Save } from '../sprints/useWork';
import { useSession } from '../state/session';

export type StandupCardView = NonNullable<AppRouterOutputs['standup']['mine']>;
export type StandupSummaryView = AppRouterOutputs['standup']['summary'];
export type StandupTeamView = AppRouterOutputs['standup']['team'];
export type ReviewView = AppRouterOutputs['sprintReview']['get'];
export type RetroView = AppRouterOutputs['retrospective']['get'];

export function useProjectId(): string {
  return useSession().project?.id ?? '';
}

/** Everything the ceremonies show, refreshed after a change: the cards on Today, the stand-up, the review, the retrospective and the charts. */
export function useRefreshRituals(): () => Promise<void> {
  const trpc = useTRPC();
  const qc = useQueryClient();
  return async () => {
    await Promise.all([
      qc.invalidateQueries(trpc.standup.pathFilter()),
      qc.invalidateQueries(trpc.sprintReview.pathFilter()),
      qc.invalidateQueries(trpc.retrospective.pathFilter()),
      qc.invalidateQueries(trpc.sprintMoments.pathFilter()),
      qc.invalidateQueries(trpc.agileCharts.pathFilter()),
      qc.invalidateQueries(trpc.since.pathFilter()),
      qc.invalidateQueries(trpc.status.pathFilter()),
    ]);
  };
}

/** A refusal in words: the ceremonies' own, or the common ones. */
export function ritualsErrorText(m: Messages, error: unknown): string {
  const code = errorCode(error);
  if (code === 'notAllowed' || code === 'FORBIDDEN') return m.common.notAllowed;
  if (code === 'notFound' || code === 'NOT_FOUND') return m.common.notFound;
  const own = m.rituals.errors as Record<string, string>;
  return (code && own[code]) || (whyRefused(m, error) ?? m.rituals.errors.failed);
}

/** The same, as `useSave` asks for it. */
export const ritualsWhy = ({ m }: { m: Messages }, error: unknown): string => ritualsErrorText(m, error);

/** Removes a line of a record with one press, and says so with Undo, which puts the same line back where it stood. `shown` names what reads the record. */
export function useRemoving(save: Save, shown: 'retrospective' | 'sprintReview') {
  const refresh = useRefreshSprints();
  const trpc = useTRPC();
  const qc = useQueryClient();
  const say = useSaid();
  const { m } = useLook();
  const undo = (run: () => void) => ({ label: m.plan.undo, run });
  return (id: string, remove: () => Promise<unknown>, putBack: () => Promise<unknown>) =>
    save.run(remove, undefined, () =>
      say.success(
        shown === 'retrospective' ? m.rituals.retro.removed : m.rituals.review.feedbackRemoved,
        undo(puttingBack(m, () => putBack().then(refresh), () => standsAgain(qc, trpc[shown].pathFilter(), id), (tone, words, again) => say[tone](words, again && undo(again)))),
      ),
    );
}
