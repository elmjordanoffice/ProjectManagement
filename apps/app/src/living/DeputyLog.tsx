/**
 * What Deputy did (docs/living-plans.md 12.1), in the Deputy panel: every job Deputy ran on the
 * project that the person may see, newest first, with who asked, how much was kept and dropped, and
 * what became of it. Row-level security decides whose jobs are listed, and the section shows only
 * for the roles that can have any (section 13): the managers, the team and the sponsor. No prompt,
 * no answer text and no score is ever shown; a hand-written test answer says so.
 */
import { useInfiniteQuery } from '@tanstack/react-query';
import type { ProjectRole } from '@almodeer/domain';
import { formatDate, frameWords, interpolate, isolate, keptDroppedText } from '@almodeer/i18n';
import { DeputyDid, useLook, type Deed } from '../kit';
import { useTRPC } from '../lib/trpc';
import { useProject } from '../screens/hooks';
import { useSession } from '../state/session';
import type { DeputyAction } from './data';
import { logOutcome } from './words';
import { CUSTOM_HREF } from '../customReports/SavedReportScreen';

/** The roles that can have rows: the managers read every job, the team and the sponsor their own. */
const LOG_ROLES: readonly ProjectRole[] = ['manager', 'co_manager', 'team', 'sponsor'];

/** Whether a person can have anything to read here. */
export const readsDeputyLog = (role: ProjectRole | null): boolean => role !== null && LOG_ROLES.includes(role);

/** Where a job's work can be opened. A progress draft has no page of its own: it is opened from its task. */
function hrefFor(subject: DeputyAction['subject'], task: DeputyAction['task']): string | null {
  // A question for a custom report keeps no words once answered: its answer is used, or saved, among the custom reports.
  if (task === 'custom_report_query') return CUSTOM_HREF as string;
  // A suggested approach waits in Project settings, under How the work runs, where it is chosen.
  if (task === 'suggest_approach') return '/settings/project';
  // A suggested habit is on its holder's private review, which opens only from Today (docs/foresight.md section 3.1).
  if (task === 'suggest_habit') return null;
  // A closure pack's letter opens the pack (docs/closure-and-portfolio.md section 11.1).
  if (task === 'draft_handover_letter') return `/report/stages/closure/${subject.id}`;
  switch (subject.type) {
    case 'extraction_run':
      return '/plan/documents/review';
    case 'plan_run':
      return '/plan/plans';
    case 'kickoff_draft':
      return '/plan/plans/kickoff';
    case 'meeting_brief':
      return `/today/brief/${subject.id}`;
    // Drafting the registers is about the whole project: its drafts wait on Plan's home.
    case 'project':
      return '/plan';
    // Options for a decision, or the reading of a client request, open the decision; a request's decision links on to its request.
    case 'decision':
      return `/plan/decisions/${subject.id}`;
    // The words of a report open the report.
    case 'outgoing':
      return `/report/reports/${subject.id}`;
    default:
      return null;
  }
}

/** Opened from its panel, whose title it stands under. `onOpen` puts the panel away first, where it lies over the page. */
export function DeputyLog({ onOpen }: { onOpen?: () => void }) {
  const { locale, m } = useLook();
  const trpc = useTRPC();
  const { project } = useSession();
  const today = useProject().data?.today;
  const d = m.deputyLog;
  const log = useInfiniteQuery(trpc.deputy.actions.infiniteQueryOptions({ projectId: project?.id ?? '' }, { enabled: !!project, getNextPageParam: (last) => last.nextCursor ?? undefined }));
  const actions = log.data?.pages.flatMap((p) => p.actions) ?? [];
  const deed = (a: DeputyAction): Deed => {
    const href = a.status === 'succeeded' ? hrefFor(a.subject, a.task) : null;
    const outcome = logOutcome(a);
    const became = outcome === null ? null : outcome === 'failed' ? d.failed : outcome === 'waiting' ? d.waiting : d.outcomes[outcome];
    return {
      id: a.id,
      words: d.tasks[a.task],
      // A test's own answer is marked, so that it is never read as Deputy's work.
      note: [interpolate(d.askedBy, { name: isolate(a.requestedBy) }), became, a.handWritten ? d.handWritten : null].filter(Boolean).join(' · '),
      end: a.kept + a.dropped > 0 ? keptDroppedText(locale, a.kept, a.dropped) : undefined,
      open: href ? { href, onPress: onOpen } : null,
    };
  };
  // The project's days, which the server gives as calendar dates, newest first.
  const days = [...new Set(actions.map((a) => a.on))].map((on) => ({ day: on === today ? frameWords(locale).today : formatDate(locale, on, 'medium'), did: actions.filter((a) => a.on === on).map(deed) }));
  const status = log.isPending
    ? { words: m.common.loading }
    : log.isError
      ? { words: d.loadFailed, ways: [{ words: m.common.retry, onPress: () => void log.refetch() }] }
      : days.length
        ? null
        : { words: d.none };
  return <DeputyDid days={days} status={status} more={log.hasNextPage && !log.isFetchingNextPage ? { words: d.more, onPress: () => void log.fetchNextPage() } : null} />;
}
