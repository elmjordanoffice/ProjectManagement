/**
 * Plan → Schedule on a project with sprints (docs/delivery-and-agile.md section 17.1): the lane of
 * sprints above the phases on a desktop and a tablet, each sprint a box with its name and dates, the
 * running one outlined in `link`, closed ones in `ink`, planned ones in `ink-muted`; on a phone, rows of
 * their own between the phases. A sprint opens Run → Sprint for it. Items not in a sprint are not on the
 * Schedule, and a line says how many, with a link to the backlog. "Add sprints until {date}" lays out
 * planned sprints on a project in Sprints (section 7.1).
 */
import { useState } from 'react';
import { View } from 'react-native';
import { useMutation, useQuery } from '@tanstack/react-query';
import { formatDate, interpolate, pluralise, sprintName, type Locale } from '@almodeer/i18n';
import { radius, space } from '@almodeer/tokens';
import { useTRPC, useTRPCClient } from '../lib/trpc';
import { useSession } from '../state/session';
import { useTheme } from '../theme/ThemeProvider';
import { Button, PressLink, Sheet, Text, Tooltip, useToast, web } from '../ui';
import { CalendarPlusIcon } from '../ui/icons';
import { sprintLabel } from '../sprints/words';
import { sprintsErrorText, useRefreshSprints } from '../sprints/data';
import { DateField } from './DatePicker';
import { day } from './format';
import { HIDDEN } from './Grid';
import { LTR } from './Timeline';
import type { PlanSnapshot } from './data';
import { type Scale } from './scale';
import { laneSprints, nextSprintStart, sprintHref, type LaneSprint } from './sprintRows';

export { laneSprints, sprintRowsAt } from './sprintRows';

type Theme = ReturnType<typeof useTheme>;

/** The height of the lane under the timeline's labels: on a touch screen its boxes are as tall as a finger needs. */
export const laneHeight = (touch: boolean) => (touch ? 56 : 44);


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


/** One sprint's box: its name, and its state where the box has room; the whole box opens it. */
function SprintBox({ sprint, x, width }: { sprint: LaneSprint; x: number; width: number }) {
  const t = useTheme();
  const tone = laneTone(t, sprint.state);
  const words = sprintWords(t.locale, t.m, sprint);
  const name = sprintLabel(t.locale, sprint);
  const label = width >= 150 ? `${name} · ${t.m.agilePlan.schedule.states[sprint.state]}` : width >= 64 ? name : String(sprint.number);
  return (
    <PressLink
      href={sprintHref(sprint)}
      ring="inner"
      style={({ hovered }) => [
        {
          position: 'absolute',
          start: x + 1,
          width: Math.max(width - 2, 18),
          top: 6,
          height: laneHeight(t.touch) - 12,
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
          {/* The box names the sprint in full to a screen reader; what fits is what shows. */}
          <Text variant="caption" weight={sprint.state === 'active' ? '600' : '500'} tone={tone.text} numberOfLines={1} align="center" tabular aria-hidden>
            {label}
          </Text>
          <Text style={HIDDEN}>{words}</Text>
          <Tooltip label={`${words}. ${t.m.agilePlan.schedule.opens}`} show={hovered || focusVisible} />
        </>
      )}
    </PressLink>
  );
}

/**
 * The lane above the phases, in the timeline: it scrolls with the timeline, so each sprint's box sits
 * over its dates, and a box reached with the keyboard is brought into view.
 */
export function SprintLaneBody({ snapshot, scale }: { snapshot: PlanSnapshot; scale: Scale }) {
  const t = useTheme();
  return (
    <View {...LTR} role="list" aria-label={t.m.agilePlan.schedule.lane} style={{ width: scale.width, height: laneHeight(t.touch), direction: 'ltr', borderBottomWidth: 1, borderColor: t.c.line }}>
      {laneSprints(snapshot).map((s) => {
        const span = scale.span(s.startsOn, s.endsOn);
        return (
          <View key={s.id} role="listitem">
            <SprintBox sprint={s} x={span.x} width={span.width} />
          </View>
        );
      })}
    </View>
  );
}

/** The lane's cell in the task list's column: its name, and "Add sprints" for those who lay them out. */
export function SprintLaneHead({ snapshot, width }: { snapshot: PlanSnapshot; width: number }) {
  const t = useTheme();
  return (
    <View style={{ width, height: laneHeight(t.touch), flexDirection: 'row', alignItems: 'center', gap: space[2], paddingHorizontal: space[3], borderBottomWidth: 1, borderColor: t.c.line }}>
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
        href={sprintHref(sprint)}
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

/** "Add sprints until {date}": a project in Sprints, for the managers and the team lead (section 7.1). */
export function AddSprintsButton({ snapshot, size }: { snapshot: PlanSnapshot; size?: 'small' }) {
  const t = useTheme();
  const [open, setOpen] = useState(false);
  const a = snapshot.agile;
  if (!a || a.approach !== 'agile' || !a.runsSprints) return null;
  const last = laneSprints(snapshot).map((s) => s.endsOn).sort().at(-1) ?? null;
  return (
    <>
      <Button label={t.m.agilePlan.addSprints.open} icon={CalendarPlusIcon} size={size} onPress={() => setOpen(true)} />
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
  // What the button would add, before it is pressed: how many sprints, and where the first and last fall.
  const trpc = useTRPC();
  const preview = useQuery(trpc.sprints.addPreview.queryOptions({ projectId: project?.id ?? '', until: until ?? '' }, { enabled: !!project && !!until }));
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
            icon={CalendarPlusIcon}
            variant="primary"
            disabled={!until || preview.data?.sprints.length === 0}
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
        <Text variant="footnote">{nextSprintLine(w, lastEndsOn, today, (d) => day(t.locale, d))}</Text>
        <DateField label={w.until} value={until} onChange={setUntil} days={{ today, weekStart }} />
        {until && preview.data ? (
          <Text variant="body" weight="600" role="status" testID="add-sprints-preview">
            {previewLine(t.locale, w, preview.data.sprints, until)}
          </Text>
        ) : null}
      </View>
    </Sheet>
  );
}

/**
 * "Adds 8 sprints: Sprint 1, 14 Mar – 25 Mar, to Sprint 8, 13 Jun – 24 Jun 2027": how many sprints the
 * button adds and where the first and last fall, the year written once at the end unless they cross one.
 */
export function previewLine(
  locale: Locale,
  w: { preview: Parameters<typeof pluralise>[1]; dates: string; noneFits: string },
  sprints: readonly { number: number; startsOn: string; endsOn: string }[],
  until: string,
): string {
  const first = sprints[0];
  const last = sprints.at(-1);
  if (!first || !last) return interpolate(w.noneFits, { date: day(locale, until) });
  const sameYear = first.startsOn.slice(0, 4) === last.endsOn.slice(0, 4);
  // Each date and sprint name is kept whole on its line, so a day is never torn from its month.
  const whole = (text: string) => text.replace(/ /g, '\u00a0');
  const span = (s: { startsOn: string; endsOn: string }, withYear: boolean) =>
    interpolate(w.dates, {
      start: whole(day(locale, s.startsOn, s.startsOn.slice(0, 4) === s.endsOn.slice(0, 4) ? 'short' : 'medium')),
      end: whole(day(locale, s.endsOn, withYear ? 'medium' : 'short')),
    });
  return pluralise(locale, w.preview, sprints.length, {
    first: whole(sprintName(locale, first.number)),
    firstDates: span(first, sprints.length === 1 || !sameYear),
    last: whole(sprintName(locale, last.number)),
    lastDates: span(last, true),
  });
}

/** Where the sprints to add start: after the last one laid out, or from today (sprints.addUntil). */
export function nextSprintLine(w: { lastEnds: string; lastEnded: string; noneYet: string }, lastEndsOn: string | null, today: string, date: (d: string) => string): string {
  const at = nextSprintStart(lastEndsOn, today);
  if (at === 'first' || !lastEndsOn) return w.noneYet;
  return interpolate(at === 'afterLast' ? w.lastEnds : w.lastEnded, { date: date(lastEndsOn) });
}
