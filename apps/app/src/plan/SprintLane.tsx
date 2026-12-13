/**
 * Plan → Schedule on a project with sprints (docs/delivery-and-agile.md section 17.1): the lane of
 * sprints above the phases on a desktop and a tablet, each sprint a box with its name and dates, the
 * running one outlined in `link`, closed ones in `ink`, planned ones in `ink-muted`; on a phone, rows of
 * their own between the phases. A sprint opens Run → Sprint for it. Items not in a sprint are not on the
 * Schedule, and a line says how many, with a link to the backlog. "Add sprints until {date}" lays out
 * planned sprints on a project in Sprints (section 7.1).
 */
import { useState } from 'react';
import { Animated, View } from 'react-native';
import type { Href } from 'expo-router';
import { useMutation } from '@tanstack/react-query';
import { formatDate, interpolate, pluralise, type Locale } from '@almodeer/i18n';
import { radius, space } from '@almodeer/tokens';
import { useTRPCClient } from '../lib/trpc';
import { useSession } from '../state/session';
import { useTheme } from '../theme/ThemeProvider';
import { Button, PressLink, Sheet, Text, Tooltip, useToast, web } from '../ui';
import { ArrowsClockwiseIcon, PlusIcon } from '../ui/icons';
import { sprintLabel } from '../sprints/words';
import { sprintsErrorText, useRefreshSprints } from '../sprints/data';
import { DateField } from './DatePicker';
import { day } from './format';
import { LTR } from './Timeline';
import type { PlanSnapshot } from './data';
import { dayNumber, type Scale } from './scale';

type Theme = ReturnType<typeof useTheme>;
export type LaneSprint = NonNullable<PlanSnapshot['agile']>['sprints'][number];

/** The height of the lane under the timeline's labels. */
export const LANE_HEIGHT = 44;

/** Where a sprint opens: the running one on Run → Sprint, any other on its own page there. */
export function sprintHref(s: Pick<LaneSprint, 'number' | 'state'>): Href {
  return (s.state === 'active' ? '/run/sprint' : `/run/sprint/${s.number}`) as Href;
}

/** "Sprint 4, 28 Feb 2027 to 11 Mar 2027, running": what a sprint's box says to a screen reader, and its tooltip. */
export function sprintWords(locale: Locale, m: Theme['m'], s: LaneSprint): string {
  return interpolate(m.agilePlan.schedule.sprint, {
    name: sprintLabel(locale, s),
    from: formatDate(locale, `${s.startsOn}T00:00:00Z`, 'medium'),
    to: formatDate(locale, `${s.endsOn}T00:00:00Z`, 'medium'),
    state: m.agilePlan.schedule.states[s.state].toLowerCase(),
  });
}

/** The colours of a sprint's box by its state, each beside its words: running outlined in link, closed in ink, planned in ink-muted. */
export function laneTone(t: Theme, state: LaneSprint['state']): { fill: string; edge: string; text: 'primary' | 'onButton' | 'muted'; width: number } {
  if (state === 'active') return { fill: t.c.card, edge: t.c.link, text: 'primary', width: 2 };
  if (state === 'closed') return { fill: t.c.ink, edge: t.c.ink, text: 'onButton', width: 1 };
  return { fill: t.c.card, edge: t.c.inkMuted, text: 'primary', width: 1 };
}

/** The sprints the lane draws: every sprint but a cancelled one, which takes no days. */
export const laneSprints = (snapshot: PlanSnapshot) => (snapshot.agile?.sprints ?? []).filter((s) => s.state !== 'cancelled');

/** One sprint's box: its name, and its state where the box has room; the whole box opens it. */
function SprintBox({ sprint, x, width }: { sprint: LaneSprint; x: number; width: number }) {
  const t = useTheme();
  const tone = laneTone(t, sprint.state);
  const words = sprintWords(t.locale, t.m, sprint);
  const name = sprintLabel(t.locale, sprint);
  const label = width >= 150 ? `${name} · ${t.m.agilePlan.schedule.states[sprint.state]}` : width >= 64 ? name : String(sprint.number);
  return (
    <PressLink
      href={sprintHref(sprint) as string}
      aria-label={words}
      ring="inner"
      style={({ hovered }) => [
        {
          position: 'absolute',
          start: x + 1,
          width: Math.max(width - 2, 18),
          top: 6,
          height: LANE_HEIGHT - 12,
          borderRadius: radius.s,
          borderWidth: tone.width,
          borderStyle: sprint.state === 'planned' ? 'dashed' : 'solid',
          borderColor: tone.edge,
          backgroundColor: hovered && sprint.state !== 'closed' ? t.c.glassHover : tone.fill,
          justifyContent: 'center',
          paddingHorizontal: space[1],
          overflow: 'hidden',
        },
        web({ cursor: 'pointer' }),
      ]}
    >
      {({ hovered, focusVisible }) => (
        <>
          <Text variant="caption" weight={sprint.state === 'active' ? '600' : '500'} tone={tone.text} numberOfLines={1} align="center" tabular>
            {label}
          </Text>
          <Tooltip label={`${words}. ${t.m.agilePlan.schedule.opens}`} show={hovered || focusVisible} />
        </>
      )}
    </PressLink>
  );
}

/**
 * The lane above the phases, beside the task list: it scrolls with the timeline, so each sprint's box
 * sits over its dates. Rendered under the timeline's labels in the plan's sticky header.
 */
export function SprintLaneBody({ snapshot, scale, scrollX }: { snapshot: PlanSnapshot; scale: Scale; scrollX: Animated.Value }) {
  const t = useTheme();
  const translateX = Animated.multiply(scrollX, -1);
  return (
    <View {...LTR} style={{ height: LANE_HEIGHT, overflow: 'hidden', direction: 'ltr', borderTopWidth: 1, borderColor: t.c.line }}>
      <Animated.View role="list" aria-label={t.m.agilePlan.schedule.lane} style={{ width: scale.width, height: LANE_HEIGHT, transform: [{ translateX }] }}>
        {laneSprints(snapshot).map((s) => {
          const span = scale.span(s.startsOn, s.endsOn);
          return (
            <View key={s.id} role="listitem">
              <SprintBox sprint={s} x={span.x} width={span.width} />
            </View>
          );
        })}
      </Animated.View>
    </View>
  );
}

/** The lane's cell in the task list's column: its name, and "Add sprints" for those who lay them out. */
export function SprintLaneHead({ snapshot, width }: { snapshot: PlanSnapshot; width: number }) {
  const t = useTheme();
  return (
    <View style={{ width, height: LANE_HEIGHT, flexDirection: 'row', alignItems: 'center', gap: space[2], paddingHorizontal: space[3], borderTopWidth: 1, borderColor: t.c.line }}>
      <Text variant="footnote" weight="600" style={{ flex: 1 }} numberOfLines={1}>
        {t.m.agilePlan.schedule.lane}
      </Text>
      <AddSprintsButton snapshot={snapshot} size="small" />
    </View>
  );
}

/** "{n} backlog items are not in a sprint yet." with a link to Plan → Backlog: those items are not on the Schedule. */
export function NotInSprintLine({ snapshot }: { snapshot: PlanSnapshot }) {
  const t = useTheme();
  const n = snapshot.agile?.notInSprint ?? 0;
  if (n === 0) return null;
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space[2] }} testID="schedule-not-in-sprint">
      <Text variant="footnote" tone="muted">
        {pluralise(t.locale, t.m.agilePlan.schedule.notInSprint, n)}
      </Text>
      <PressLink href="/plan/backlog" style={{ minHeight: 44, justifyContent: 'center' }}>
        <Text variant="footnote" weight="600" tone="link">
          {t.m.agilePlan.schedule.openBacklog}
        </Text>
      </PressLink>
    </View>
  );
}

/** On a phone, a sprint is a row of its own between the phases: its name, dates and state in words; the row opens it. */
export function SprintRow({ sprint, level }: { sprint: LaneSprint; level: number }) {
  const t = useTheme();
  const tone = laneTone(t, sprint.state);
  return (
    <View role="listitem" style={{ flexDirection: 'row', borderTopWidth: 1, borderColor: t.c.line }}>
      <View style={{ width: space[2] + (level - 1) * 14 + 12 }} />
      <PressLink
        href={sprintHref(sprint) as string}
        aria-label={sprintWords(t.locale, t.m, sprint)}
        style={({ pressed }) => ({ flex: 1, minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: space[2], paddingVertical: space[2], paddingEnd: space[4], backgroundColor: pressed ? t.c.fill : 'transparent' })}
      >
        <View style={{ width: 14, height: 14, borderRadius: 3, borderWidth: tone.width, borderStyle: sprint.state === 'planned' ? 'dashed' : 'solid', borderColor: tone.edge, backgroundColor: tone.fill }} />
        <View style={{ flex: 1, gap: 2 }}>
          <Text variant="footnote" weight="600" numberOfLines={1}>
            {sprintLabel(t.locale, sprint)}
          </Text>
          <Text variant="caption" tone="muted" tabular numberOfLines={1}>
            {`${day(t.locale, sprint.startsOn, 'short')} – ${day(t.locale, sprint.endsOn)}`}
          </Text>
        </View>
        <Text variant="footnote" weight="600">
          {t.m.agilePlan.schedule.states[sprint.state]}
        </Text>
      </PressLink>
    </View>
  );
}

/**
 * Where each sprint sits among the outline's rows on a phone: a phase's own sprints just under the
 * phase, and the sprints of a project in Sprints, which sit in no phase, before the first top-level
 * row that starts after them.
 */
export function sprintRowsAt<T extends { id: string; parentId: string | null; start: string; inSprints: boolean }>(rows: readonly T[], sprints: readonly LaneSprint[]): Map<string, LaneSprint[]> {
  const at = new Map<string, LaneSprint[]>();
  const push = (key: string, s: LaneSprint) => at.set(key, [...(at.get(key) ?? []), s]);
  for (const s of sprints) {
    if (s.phaseId) {
      if (rows.some((r) => r.id === s.phaseId && r.inSprints)) push(`after:${s.phaseId}`, s);
      continue;
    }
    const next = rows.find((r) => r.parentId === null && dayNumber(r.start) > dayNumber(s.startsOn));
    push(next ? `before:${next.id}` : 'end', s);
  }
  return at;
}

/** "Add sprints until {date}": a project in Sprints, for the managers and the team lead (section 7.1). */
export function AddSprintsButton({ snapshot, size }: { snapshot: PlanSnapshot; size?: 'small' }) {
  const t = useTheme();
  const [open, setOpen] = useState(false);
  const a = snapshot.agile;
  if (!a || a.approach !== 'agile' || !a.runsSprints) return null;
  const last = laneSprints(snapshot).map((s) => s.endsOn).sort().at(-1) ?? null;
  return (
    <>
      <Button label={t.m.agilePlan.addSprints.open} icon={PlusIcon} size={size} onPress={() => setOpen(true)} />
      {open ? <AddSprintsSheet weeks={a.sprintWeeks} lastEndsOn={last} today={snapshot.today} weekStart={snapshot.calendar.workingWeekdays.includes(0) ? 0 : 1} onClose={() => setOpen(false)} /> : null}
    </>
  );
}

/** The sheet: until which day, then its one main action, "Add sprints until {date}". */
export function AddSprintsSheet({ weeks, lastEndsOn, today, weekStart, onClose }: { weeks: number; lastEndsOn: string | null; today: string; weekStart: number; onClose: () => void }) {
  const t = useTheme();
  const w = t.m.agilePlan.addSprints;
  const client = useTRPCClient();
  const toast = useToast();
  const refresh = useRefreshSprints();
  const { project } = useSession();
  const [until, setUntil] = useState<string | null>(null);
  const phone = t.layout === 'phone';
  const add = useMutation({
    mutationFn: (date: string) => client.sprints.addUntil.mutate({ projectId: project!.id, until: date }),
    onSuccess: async (r, date) => {
      await refresh();
      if (r.added === 0) toast.error(interpolate(w.noneFits, { date: day(t.locale, date) }));
      else {
        toast.success(pluralise(t.locale, w.added, r.added));
        onClose();
      }
    },
    onError: (e) => toast.error(sprintsErrorText(t, e)),
  });
  return (
    <Sheet
      open
      onClose={onClose}
      title={w.title}
      width={480}
      footer={
        <>
          <Button label={t.m.common.cancel} onPress={onClose} block={phone} />
          <Button
            label={until ? interpolate(t.m.agile.sprint.addSprintsUntil, { date: day(t.locale, until) }) : w.title}
            icon={ArrowsClockwiseIcon}
            variant="primary"
            disabled={!until}
            loading={add.isPending}
            block={phone}
            onPress={() => until && add.mutate(until)}
          />
        </>
      }
    >
      <View style={{ gap: space[4] }} testID="add-sprints">
        <Text variant="footnote" tone="muted">
          {interpolate(w.help, { weeks: pluralise(t.locale, t.m.agile.phrases.weeks, weeks) })}
        </Text>
        <Text variant="footnote">{lastEndsOn ? interpolate(w.lastEnds, { date: day(t.locale, lastEndsOn) }) : w.noneYet}</Text>
        <DateField label={w.until} value={until} onChange={setUntil} days={{ today, weekStart }} />
      </View>
    </Sheet>
  );
}
