/**
 * The visuals under Today's cards, and the ones Plan's and Run's homes open with (docs/redesign.md
 * section 3): the work bar, the milestone track, the people who need the reader and the next thing
 * coming. Each sits on a card whose title states its answer, draws only what the reader already
 * reads, and opens what is behind it. A visual whose data the reader's role does not read is not
 * drawn at all.
 */
import { useMemo, type ReactNode } from 'react';
import { View } from 'react-native';
import { useRouter, type Href } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import type { WorkPartKind } from '@almodeer/charts';
import { pluralise } from '@almodeer/i18n';
import { partyColor, space } from '@almodeer/tokens';
import { briefTitle } from '../commitments/briefWords';
import { useCommitments, type BriefListItem, type PeoplePrompt } from '../commitments/data';
import { useTRPC } from '../lib/trpc';
import type { DatesView } from '../living/data';
import { usePersonSheet } from '../people/PersonSheet';
import { usePlan } from '../plan/data';
import { useTaskSheet } from '../plan/TaskSheet';
import { useSession } from '../state/session';
import { useTheme } from '../theme/ThemeProvider';
import { Button, Card, Icon, Skeleton, Text } from '../ui';
import { ArrowRightIcon, LockSimpleIcon } from '../ui/icons';
import { MilestoneTrack, PeopleNeedingMe, TimeBlocks, WorkBar, type PersonNeed } from '../visuals';
import { milestoneTrackEmpty } from '../visuals/names';
import { clauseOf, daysFrom, nextTitle, runSentence, scheduleSentence, stuckSentence, timelineNote, trackMilestones, trackTitle, upcoming, waitingOnMe, workState, type Dated, type WorkState } from './answers';

/** A visual on its card: the title that states its answer, the visual, and at most one link to the detail behind it. */
export function VisualCard({
  title,
  note,
  moved,
  children,
  more,
  testID,
  titleTestID,
  grow,
}: {
  title: string;
  /** A muted line under the title, for what the visual says beside the answer. */
  note?: string;
  /** The line under the title saying what moved since the reader last opened the space (docs/design-system.md section 14.5). */
  moved?: ReactNode;
  children?: ReactNode;
  more?: { label: string; onPress: () => void };
  testID?: string;
  /** Names the title alone, where a check reads the sentence without the visual's labels. */
  titleTestID?: string;
  /** Shares a row with the card beside it. */
  grow?: boolean;
}) {
  const phone = useTheme().layout === 'phone';
  return (
    <Card padding={phone ? space[5] : space[6]} style={grow ? GROW : undefined}>
      <View style={{ gap: space[3] }} testID={testID}>
        <Text variant="headline" level={2} testID={titleTestID}>
          {title}
        </Text>
        {note ? (
          <Text variant="footnote" tone="muted" testID={testID ? `${testID}-note` : undefined}>
            {note}
          </Text>
        ) : null}
        {moved}
        {children}
        {more ? (
          <View style={{ alignItems: 'flex-start' }}>
            <Button label={more.label} variant="quiet" size="small" icon={ArrowRightIcon} iconEnd iconDirectional onPress={more.onPress} />
          </View>
        ) : null}
      </View>
    </Card>
  );
}

/** A card in a row shares the row's width with the card beside it. */
const GROW = { flexGrow: 1, flexBasis: 0, minWidth: 0 } as const;

/** A card's place while its data loads, shaped like a title over a visual. */
export function LoadingCard({ grow }: { grow?: boolean }) {
  return (
    <Card style={grow ? GROW : undefined}>
      <View aria-busy style={{ gap: space[3] }}>
        <Skeleton width="55%" />
        <Skeleton height={44} />
      </View>
    </Card>
  );
}

/**
 * The work bar's figures, from the commitments and the plan's start dates, for those who read both.
 * The sponsor counts the dated reasons only. 'loading' while either loads; null for a role that reads
 * neither, or when one failed to load.
 */
export function useWork(): { state: WorkState; waiting: { personId: string; taskIds: string[] }[] } | null | 'loading' {
  const { projectRole } = useSession();
  const commitments = useCommitments();
  const plan = usePlan();
  const data = commitments.data;
  const snapshot = plan.data;
  return useMemo(() => {
    if (!data || !snapshot) return commitments.isLoading || plan.isLoading ? 'loading' : null;
    const starts = new Map(snapshot.tasks.map((t) => [t.id, t.start]));
    const state = workState(data.commitments, starts, data.today, projectRole === 'sponsor');
    return { state, waiting: waitingOnMe(data, state.stuckIds) };
  }, [data, snapshot, commitments.isLoading, plan.isLoading, projectRole]);
}

/**
 * Where a part of the bar opens the commitments behind it: the list kept to that part by the same
 * rule the bar counts by (workPlace), so it holds exactly the commitments the part counts.
 */
export function partList(...parts: WorkPartKind[]): Href {
  return `/run/commitments?view=list&work=${parts.join(',')}`;
}

/**
 * The work bar, titled with how many of the commitments that have started are stuck: its answer on
 * Today. On Run's home (`answer`) its title is Run's sentence, which goes on to the people waiting on
 * the reader's own stuck commitments, so the space's answer is said once.
 */
export function WorkCard({ grow, answer, since }: { grow?: boolean; answer?: boolean; since?: ReactNode }) {
  const t = useTheme();
  const router = useRouter();
  const work = useWork();
  if (work === 'loading') return <LoadingCard grow={grow} />;
  if (!work) return null;
  const { state } = work;
  const title = answer ? runSentence(t.m, t.locale, state, work.waiting.length) : stuckSentence(t.m, t.locale, state);
  return (
    <VisualCard title={title} testID="work-card" grow={grow} moved={since}>
      {state.started > 0 ? <WorkBar counts={state.counts} title={title} onPartPress={(kind) => router.push(partList(kind))} /> : null}
    </VisualCard>
  );
}

/**
 * The milestone track, with the contract date, for those who read the Schedule; a milestone opens its
 * task. Its title says how far the key date sits from its contract date. On Plan's home (`answer`) the
 * title is Plan's sentence instead, and how far apart the dates are is the muted line under it. On the
 * Schedule (`schedule`) the title is the Schedule's own sentence, the key date's planned day and its
 * distance from the contract date (docs/spaces-and-registers.md section 6.9). Wherever it is drawn, a
 * muted note under the timeline says these are the planned dates and where the key date lands with
 * unfinished work moved after today, worked out without changing the plan.
 */
export function TrackCard({ answer, schedule, since }: { answer?: string; schedule?: boolean; since?: ReactNode }) {
  const t = useTheme();
  const trpc = useTRPC();
  const { project } = useSession();
  const plan = usePlan();
  const sheet = useTaskSheet();
  const snapshot = plan.data;
  const moved = useQuery(trpc.plan.movedKeyDate.queryOptions({ projectId: project?.id ?? '' }, { enabled: !!project && !!snapshot?.keyDate }));
  if (plan.isLoading) return <LoadingCard />;
  if (!snapshot) return null;
  // The key date's milestone, once done, is read on the day it was done (its actual finish), never the planned one.
  const keyTask = snapshot.keyDate ? snapshot.tasks.find((x) => x.id === snapshot.keyDate!.taskId) : undefined;
  const key = snapshot.keyDate ? { ...snapshot.keyDate, done: keyTask?.status === 'done', doneOn: keyTask?.status === 'done' ? (keyTask.actualFinishOn ?? null) : null } : null;
  const milestones = trackMilestones(snapshot.tasks, key?.taskId ?? null, snapshot.today);
  // With no milestone yet, only those who edit the Schedule are asked to add one.
  const title = milestones.length === 0 ? milestoneTrackEmpty({ m: t.m, locale: t.locale }, snapshot.canEdit) : trackTitle(t.m, t.locale, key, milestones);
  const heading = schedule && milestones.length > 0 ? scheduleSentence(t.m, t.locale, key, milestones) : (answer ?? title);
  const contractDate = key?.deadline ?? snapshot.contractFinish;
  return (
    <VisualCard title={heading} note={answer ? title : undefined} moved={since} testID="track-card">
      {milestones.length > 0 ? (
        <>
          <MilestoneTrack
            milestones={milestones}
            today={snapshot.today}
            contractDate={contractDate}
            contractClause={key ? clauseOf(key.source) : null}
            title={schedule ? heading : title}
            onMilestonePress={(id) => sheet.open(id)}
          />
          <Text variant="footnote" tone="muted" testID="track-note">
            {timelineNote(t.m, t.locale, moved.data ?? null, key?.done && key.doneOn ? { name: key.name } : null)}
          </Text>
        </>
      ) : null}
    </VisualCard>
  );
}

/**
 * The people who need the reader: those waiting on the reader's stuck commitments and, for the
 * project manager alone, the people their prompts are about, each in a ring of their planned week
 * where the reader sees it. A person opens their sheet; the managers find everyone in the Workload.
 */
export function PeopleCard({ prompts, grow }: { prompts: readonly PeoplePrompt[]; grow?: boolean }) {
  const t = useTheme();
  const trpc = useTRPC();
  const router = useRouter();
  const persons = usePersonSheet();
  const { project, projectRole } = useSession();
  const commitments = useCommitments();
  const work = useWork();
  const manages = projectRole === 'manager' || projectRole === 'co_manager';
  const reads = manages || projectRole === 'team';
  const plan = usePlan();
  const today = commitments.data?.today;
  // Asked only of those the server gives a workload to, as Team asks it (workloadScope).
  const week = useQuery(trpc.tasks.workload.queryOptions({ projectId: project?.id ?? '', from: today, weeks: 1 }, { enabled: !!project && reads && !!today && !!plan.data?.workload }));
  const data = commitments.data;
  if (!reads || work === null || !data) return null;
  if (work === 'loading') return <LoadingCard grow={grow} />;
  const byId = new Map(data.people.map((p) => [p.id, p]));
  const cells = new Map((week.data?.people ?? []).map((p) => [p.personId, p.cells[0]]));
  const need = new Map<string, { count: number; reason: string; prompted: boolean }>();
  for (const w of work.waiting) need.set(w.personId, { count: w.taskIds.length, reason: t.m.todayScreen.waitsOnYou, prompted: false });
  // People prompts are the project manager's alone; the server gives them to nobody else.
  for (const p of prompts) {
    const before = need.get(p.personId);
    need.set(p.personId, { count: (before?.count ?? 0) + 1, reason: before?.reason ?? t.m.peoplePrompts.kinds[p.kind], prompted: !before || before.prompted });
  }
  const people: PersonNeed[] = [...need.entries()].flatMap(([id, n]) => {
    const person = byId.get(id);
    if (!person) return [];
    const cell = cells.get(id);
    return [{ id, name: person.name, color: partyColor[person.partyKind as keyof typeof partyColor], assigned: cell?.assignedDays ?? null, capacity: cell?.capacityDays ?? null, attention: n.count, reason: n.reason }];
  });
  if (people.length === 0) return null;
  const title = pluralise(t.locale, t.m.todayScreen.peopleTitle, people.length);
  // A prompt's reason is the project manager's private word, so it carries the note that says so, as the prompts do everywhere.
  const promptShown = people.some((p) => need.get(p.id)?.prompted);
  return (
    <VisualCard title={title} testID="people-card" grow={grow} more={manages ? { label: t.m.todayScreen.seeWorkload, onPress: () => router.push('/run/tasks?view=workload') } : undefined}>
      <PeopleNeedingMe people={people} title={title} onPersonPress={(id) => persons.open(id)} />
      {promptShown ? <PrivateNote /> : null}
    </VisualCard>
  );
}

/** "Only you can see these.", with the lock, wherever the people prompts' reasons show. */
function PrivateNote() {
  const t = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[1] }}>
      <Icon icon={LockSimpleIcon} size={14} color={t.c.inkMuted} />
      <Text variant="footnote" tone="muted">
        {t.m.peoplePrompts.private}
      </Text>
    </View>
  );
}

/** How many days of the coming week the time blocks show. */
const WEEK = 7;

/**
 * The next thing coming, for the managers: the contract's dates and the meeting briefs that exist,
 * as time blocks for the week from today. With nothing in that week the blocks are not drawn and
 * the title still names the next date.
 */
export function NextCard({ dates, briefs }: { dates: DatesView | undefined; briefs: readonly BriefListItem[] | undefined }) {
  const t = useTheme();
  const router = useRouter();
  const plan = usePlan();
  const today = dates?.today ?? plan.data?.today;
  const items = useMemo(() => {
    const out: (Dated & { href: Href })[] = [];
    for (const [i, row] of [...(dates?.groups.coming_up ?? []), ...(dates?.groups.later ?? [])].entries()) {
      const on = row.occurrence?.on;
      if (on) out.push({ id: `date:${i}:${on}`, date: on, title: row.label, href: '/plan/contract?view=dates' });
    }
    for (const b of briefs ?? []) if (!b.past) out.push({ id: `brief:${b.id}`, date: b.meetsOn, title: briefTitle(t.locale, t.m, b), href: `/today/brief/${b.id}` });
    return out;
  }, [dates, briefs, t.locale, t.m]);
  if (!today || (!dates && !briefs)) return null;
  const coming = upcoming(items, today);
  const days = daysFrom(today, WEEK);
  // Days nobody works, by the project's calendar, drawn as filled columns.
  const calendar = plan.data?.calendar;
  const daysOff = calendar ? days.filter((d) => !calendar.workingWeekdays.includes(new Date(`${d}T00:00:00Z`).getUTCDay()) || calendar.holidays.includes(d)) : [];
  const thisWeek = coming.filter((i) => i.date <= days.at(-1)!);
  const title = nextTitle(t.m, t.locale, coming[0], today);
  const hrefs = new Map(coming.map((i) => [i.id, i.href]));
  return (
    <VisualCard title={title} testID="next-card" more={{ label: t.m.today.comingUpSeeAll, onPress: () => router.push('/plan/contract?view=dates') }}>
      {thisWeek.length > 0 ? (
        <TimeBlocks
          days={days}
          items={thisWeek.map((i) => ({ id: i.id, date: i.date, title: i.title, mine: true }))}
          today={today}
          daysOff={daysOff}
          title={title}
          skipEmptyDays
          onItemPress={(id) => {
            const href = hrefs.get(id);
            if (href) router.push(href);
          }}
        />
      ) : coming.length > 0 ? (
        <Text variant="body" tone="muted">
          {t.m.todayScreen.nextNoneThisWeek}
        </Text>
      ) : null}
    </VisualCard>
  );
}
