/**
 * What Deputy did (docs/living-plans.md 12.1), in the Deputy panel: every job Deputy ran on the
 * project that the person may see, newest first, with who asked, how much was kept and dropped, and
 * what became of it. Row-level security decides whose jobs are listed, and the section shows only
 * for the roles that can have any (section 13): the managers, the team and the sponsor. No prompt,
 * no answer text and no score is ever shown; a hand-written test answer says so.
 */
import { View } from 'react-native';
import { useRouter, type Href } from 'expo-router';
import { useInfiniteQuery } from '@tanstack/react-query';
import type { ProjectRole } from '@almodeer/domain';
import { formatDate, formatNumber, interpolate } from '@almodeer/i18n';
import { radius, space } from '@almodeer/tokens';
import { useTRPC } from '../lib/trpc';
import { HandWrittenNote } from '../plans/Bits';
import { useSession } from '../state/session';
import { useTheme } from '../theme/ThemeProvider';
import { Button, DeputyStone, Skeleton, Status, Text } from '../ui';
import { ArrowRightIcon } from '../ui/icons';
import type { DeputyAction } from './data';
import { logOutcome } from './words';
import { CUSTOM_HREF } from '../customReports/SavedReportScreen';

/** The roles that can have rows: the managers read every job, the team and the sponsor their own. */
const LOG_ROLES: readonly ProjectRole[] = ['manager', 'co_manager', 'team', 'sponsor'];

/** Where a job's work can be opened. A progress draft has no page of its own: it is opened from its task. */
function hrefFor(subject: DeputyAction['subject'], task: DeputyAction['task']): Href | null {
  // A question for a custom report keeps no words once answered: its answer is used, or saved, among the custom reports.
  if (task === 'custom_report_query') return CUSTOM_HREF;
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

export function DeputyLog({ onOpen }: { onOpen?: () => void }) {
  const t = useTheme();
  const trpc = useTRPC();
  const { project, projectRole } = useSession();
  const d = t.m.deputyLog;
  const shown = !!project && projectRole !== null && LOG_ROLES.includes(projectRole);
  const log = useInfiniteQuery(
    trpc.deputy.actions.infiniteQueryOptions({ projectId: project?.id ?? '' }, { enabled: shown, getNextPageParam: (last) => last.nextCursor ?? undefined }),
  );
  const actions = log.data?.pages.flatMap((p) => p.actions) ?? [];
  // With no project open there is no log to keep, and for the other roles it would always be empty.
  if (!shown) return null;
  return (
    <View role="region" aria-label={d.title} style={{ gap: space[3] }}>
      <View style={{ gap: 2 }}>
        <Text variant="headline" level={3}>
          {d.title}
        </Text>
        <Text variant="footnote" tone="muted">
          {d.intro}
        </Text>
      </View>
      {log.isPending ? (
        <View style={{ gap: space[2] }} aria-busy>
          <Skeleton width="70%" />
          <Skeleton width="50%" />
        </View>
      ) : log.isError ? (
        <View style={{ gap: space[2], alignItems: 'flex-start' }}>
          <Text variant="footnote" tone="danger">
            {d.loadFailed}
          </Text>
          <Button label={t.m.common.retry} size="small" onPress={() => void log.refetch()} />
        </View>
      ) : actions.length === 0 ? (
        <Text variant="footnote" tone="muted">
          {d.none}
        </Text>
      ) : (
        <>
          {/* The plans' note for hand-written test answers, said once above the rows it covers; each such row is marked too. */}
          {actions.some((a) => a.handWritten) ? <HandWrittenNote /> : null}
          <View role="list" style={{ gap: space[2] }}>
            {actions.map((a) => (
              <ActionRow key={a.id} action={a} onOpen={onOpen} />
            ))}
          </View>
        </>
      )}
      {log.hasNextPage ? (
        <View style={{ flexDirection: 'row' }}>
          <Button label={d.more} size="small" variant="quiet" loading={log.isFetchingNextPage} onPress={() => void log.fetchNextPage()} />
        </View>
      ) : null}
    </View>
  );
}

function ActionRow({ action: a, onOpen }: { action: DeputyAction; onOpen?: () => void }) {
  const t = useTheme();
  const router = useRouter();
  const d = t.m.deputyLog;
  const href = a.status === 'succeeded' ? hrefFor(a.subject, a.task) : null;
  const counts = a.kept + a.dropped > 0 ? interpolate(d.keptDropped, { kept: formatNumber(t.locale, a.kept), dropped: formatNumber(t.locale, a.dropped) }) : null;
  // The project's day, which the server gives as a calendar date.
  const day = formatDate(t.locale, `${a.on}T00:00:00Z`, 'medium');
  const outcome = logOutcome(a);
  return (
    <View role="listitem" style={{ gap: space[1], padding: space[3], borderRadius: radius.m, backgroundColor: t.c.surface }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[2] }}>
        <DeputyStone size={12} />
        <Text variant="footnote" weight="600" style={{ flex: 1 }}>
          {d.tasks[a.task]}
        </Text>
        <Text variant="caption" tone="muted">
          {day}
        </Text>
      </View>
      <Text variant="caption" tone="muted" autoDirection>
        {[interpolate(d.askedBy, { name: a.requestedBy }), counts].filter(Boolean).join(' · ')}
      </Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space[2] }}>
        {outcome === 'failed' ? (
          <Status tone="red" label={d.failed} />
        ) : outcome === 'waiting' ? (
          <Status tone="grey" label={d.waiting} />
        ) : outcome ? (
          <Status tone={outcome === 'approved' ? 'green' : 'grey'} label={d.outcomes[outcome]} />
        ) : null}
        {/* In the warning tone of the hand-written note on plans, so a test answer is never read as Deputy's work. */}
        {a.handWritten ? <Status tone="amber" label={d.handWritten} /> : null}
        {href ? (
          <Button
            label={d.open}
            aria-label={interpolate(d.openFor, { task: d.tasks[a.task], date: day })}
            size="small"
            variant="quiet"
            icon={ArrowRightIcon}
            iconEnd
            iconDirectional
            onPress={() => {
              onOpen?.();
              router.push(href);
            }}
          />
        ) : null}
      </View>
    </View>
  );
}
