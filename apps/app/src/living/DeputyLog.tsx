/**
 * What Deputy did (docs/living-plans.md 12.1), in the Deputy panel: every job Deputy ran on the
 * project that the person may see, newest first, with who asked, how much was kept and dropped, and
 * what became of it. Row-level security decides whose jobs are listed, and the section shows only
 * for the roles that can have any (section 13): the managers, the team and the sponsor. No prompt,
 * no answer text and no score is ever shown; an answer written by hand is marked. Several jobs of
 * one kind on one day stand in one row that opens.
 */
import { useInfiniteQuery } from '@tanstack/react-query';
import type { ProjectRole } from '@almodeer/domain';
import { formatNumber, frameWords, interpolate, isolate, keptOf, slipDay } from '@almodeer/i18n';
import { DeputyDid, useLook, type Deed } from '../kit';
import { useTRPC } from '../lib/trpc';
import { useProject } from '../screens/hooks';
import { useSession } from '../state/session';
import type { DeputyAction } from './data';
import { logDays, shared } from './logDays';
import { logOutcome } from './words';
import { CUSTOM_PAGE } from '../reports/page/hrefs';

/** The roles that can have rows: the managers read every job, the team and the sponsor their own. */
const LOG_ROLES: readonly ProjectRole[] = ['manager', 'co_manager', 'team', 'sponsor'];

/** Whether a person can have anything to read here. */
export const readsDeputyLog = (role: ProjectRole | null): boolean => role !== null && LOG_ROLES.includes(role);

/** Where a job's work can be opened. A progress draft has no page of its own: it is opened from its task. */
function hrefFor(subject: DeputyAction['subject'], task: DeputyAction['task']): string | null {
  // A question for a custom report keeps no words once answered: its answer is used, or saved, among the custom reports.
  if (task === 'custom_report_query') return CUSTOM_PAGE;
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
      return `/run/decisions/${subject.id}`;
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
  const asked = (by: string) => (by ? interpolate(d.askedBy, { name: isolate(by) }) : d.whenOpened);
  const became = (a: DeputyAction) => {
    const outcome = logOutcome(a);
    return outcome === null ? null : outcome === 'failed' ? d.failed : outcome === 'waiting' ? d.waiting : d.outcomes[outcome];
  };
  const note = (...parts: (string | null | undefined)[]) => parts.filter(Boolean).join(' · ');
  // Where every answer was written by hand, the log says so once. What failed has none.
  const gave = actions.filter((a) => a.status === 'succeeded');
  const demo = gave.length > 0 && gave.every((a) => a.handWritten);
  /** `among`: it stands in a row of several of its kind, so it is known by what it was about; who asked is said there where one person asked for them all. */
  const deed = (a: DeputyAction, { among = false, by = true } = {}): Deed => {
    const href = a.status === 'succeeded' ? hrefFor(a.subject, a.task) : null;
    const about = a.about && 'plan' in a.about ? m.planKinds[a.about.plan] : a.about?.title;
    return {
      id: a.id,
      words: (among && about) || d.tasks[a.task],
      note: note(by ? asked(a.requestedBy) : null, became(a), a.kept + a.dropped > 0 ? keptOf(locale, a.kept, a.dropped) : null),
      open: href ? { href, before: onOpen } : null,
      demo: a.handWritten && a.status === 'succeeded' && !demo,
    };
  };
  const row = (did: readonly DeputyAction[]): Deed => {
    const [first] = did as [DeputyAction];
    if (did.length === 1) return deed(first);
    const by = shared(did, (a) => a.requestedBy);
    return {
      id: first.id,
      words: interpolate(d.several, { what: d.many[first.task], count: formatNumber(locale, did.length) }),
      note: note(by === null ? null : asked(by), shared(did, became)),
      did: did.map((a) => deed(a, { among: true, by: by === null })),
    };
  };
  // The project's days, which the server gives as calendar dates, newest first.
  const days = logDays(actions).map(({ on, did }) => ({ day: on === today ? frameWords(locale).today : slipDay({ locale, today: today ?? on }, on, true), did: did.map(row) }));
  const status = log.isPending
    ? { words: m.common.loading }
    : log.isError
      ? { words: d.loadFailed, ways: [{ words: m.common.retry, onPress: () => void log.refetch() }] }
      : days.length
        ? null
        : { words: d.none };
  return <DeputyDid days={days} demo={demo} status={status} more={log.hasNextPage && !log.isFetchingNextPage ? { words: d.more, onPress: () => void log.fetchNextPage() } : null} />;
}
