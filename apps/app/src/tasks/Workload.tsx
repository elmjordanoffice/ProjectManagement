/**
 * Each person's working days, week by week: what is assigned against the days they can work,
 * weekends and holidays left out. Every cell says its numbers; red when there is more work than
 * days, "Full" with an outline when there is exactly as much, a light fill when there is room
 * (UX-63). The grid shows as many weeks as fit. Choosing a cell lists that person's tasks that
 * week. Above the grid, an early warning names the first week in the next eight in which anyone
 * has more work than working days.
 *
 * A phone has no room for the grid (UX-52): a project manager chooses a week and sees the people
 * that week, the most loaded first, each with a bar and their days; someone else sees their own
 * weeks one under another.
 */
import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { formatNumber, formatPercent, interpolate, pluralise } from '@almodeer/i18n';
import { radius, space } from '@almodeer/tokens';
import { useTRPC } from '../lib/trpc';
import { useSession } from '../state/session';
import { useTheme } from '../theme/ThemeProvider';
import { Avatar, Button, EmptyState, ErrorState, Press, Skeleton, Text } from '../ui';
import { ArrowLeftIcon, ArrowRightIcon, UsersThreeIcon } from '../ui/icons';
import type { AppRouterOutputs } from '@almodeer/server/router';
import type { PlanSnapshot } from '../plan/data';
import { PersonButton } from '../people/PersonSheet';
import { day, days } from '../plan/format';
import { dayNumber, isoOf } from '../plan/scale';
import { alpha } from '../plan/Timeline';
import { loadLevel, weeksToFit, WEEKS_MIN, type LoadLevel } from './load';
import { TaskRow } from './TaskRow';

const NAME_WIDTH = 200;
const CELL_WIDTH = 104;

export function Workload({ snapshot }: { snapshot: PlanSnapshot }) {
  const t = useTheme();
  const trpc = useTRPC();
  const { project } = useSession();
  const [offset, setOffset] = useState(0);
  const [chosen, setChosen] = useState<{ personId: string; week: number } | null>(null);
  const phone = t.layout === 'phone';
  // As many weeks as the page has room for, measured once it is laid out; eight on a phone.
  const [room, setRoom] = useState(0);
  const shown = phone ? WEEKS_MIN : weeksToFit(room, NAME_WIDTH, CELL_WIDTH);
  const from = isoOf(dayNumber(snapshot.today) + offset * 7);
  const load = useQuery(
    trpc.tasks.workload.queryOptions({ projectId: project?.id ?? '', from, weeks: shown }, { enabled: !!project, placeholderData: keepPreviousData }),
  );

  if (load.isPending) return <Skeleton height={320} round={radius.l} />;
  if (!load.data) return <ErrorState onRetry={() => void load.refetch()} detail={load.error?.message} />;
  const { weeks, people, scope } = load.data;
  if (phone) return <PhoneWorkload snapshot={snapshot} data={load.data} onOffset={(change) => setOffset((o) => o + change)} />;
  const nameWidth = NAME_WIDTH;
  const cellWidth = CELL_WIDTH;
  const chosenPerson = chosen ? people.find((p) => p.personId === chosen.personId) : undefined;
  const chosenCell = chosenPerson && chosen ? chosenPerson.cells[chosen.week] : undefined;

  return (
    <View style={{ gap: space[3] }} onLayout={(e) => setRoom(e.nativeEvent.layout.width)}>
      <Text variant="body" tone="muted" style={{ maxWidth: 680 }}>
        {scope === 'mine' ? t.m.tasks.workloadMine : t.m.tasks.workloadBody}
      </Text>
      <EarlyWarning today={snapshot.today} />
      <View style={{ flexDirection: 'row', gap: space[2], flexWrap: 'wrap', alignItems: 'center' }}>
        <Button label={t.m.tasks.previousWeeks} variant="secondary" size="small" icon={ArrowLeftIcon} iconDirectional onPress={() => setOffset((o) => o - weeks.length)} />
        <Button label={t.m.tasks.nextWeeks} variant="secondary" size="small" icon={ArrowRightIcon} iconDirectional iconEnd onPress={() => setOffset((o) => o + weeks.length)} />
        <View style={{ flex: 1 }} />
        <Legends />
      </View>
      {people.length === 0 ? (
        <EmptyState icon={UsersThreeIcon} title={t.m.tasks.workloadEmptyTitle} body={t.m.tasks.workloadEmptyBody} />
      ) : (
        <View style={{ borderRadius: radius.l, borderCurve: 'continuous', borderWidth: 1, borderColor: t.c.cardEdge, backgroundColor: t.c.card, overflow: 'hidden' }}>
          <ScrollView horizontal showsHorizontalScrollIndicator>
            <View>
              <View style={{ flexDirection: 'row', borderBottomWidth: 1, borderColor: t.c.line }}>
                <View style={{ width: nameWidth }} />
                {weeks.map((w) => (
                  <View key={w.start} style={{ width: cellWidth, paddingVertical: space[3], paddingHorizontal: space[2], alignItems: 'flex-start' }}>
                    <Text variant="caption" weight="600" tabular numberOfLines={1}>
                      {day(t.locale, w.start, 'short')}
                    </Text>
                    <Text variant="caption" tone="muted" tabular numberOfLines={1}>
                      {days(t.locale, t.m, w.workdays)}
                    </Text>
                  </View>
                ))}
              </View>
              {people.map((person) => (
                <View key={person.personId} style={{ flexDirection: 'row', borderBottomWidth: 1, borderColor: t.c.line }}>
                  {/* The name opens the person's sheet, with their tasks and commitments (UX-18). */}
                  <PersonButton
                    personId={person.personId}
                    ring="inner"
                    style={({ hovered }) => ({
                      width: nameWidth,
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: space[2],
                      paddingHorizontal: space[3],
                      paddingVertical: space[2],
                      backgroundColor: hovered ? t.c.glassHover : 'transparent',
                    })}
                  >
                    <Avatar name={person.name} size={28} />
                    <View style={{ flex: 1, minWidth: 0 }}>
                      <Text variant="footnote" weight="600" numberOfLines={1} autoDirection>
                        {person.name}
                      </Text>
                      <Text variant="caption" tone="muted" numberOfLines={1} autoDirection>
                        {person.roleTitle ?? person.partyName}
                      </Text>
                    </View>
                  </PersonButton>
                  {person.cells.map((cell, i) => {
                    const level = loadLevel(cell);
                    const look = levelLook(t, level, cell.percent);
                    const selected = chosen?.personId === person.personId && chosen.week === i;
                    // A week given exactly its working days says "Full" (UX-63).
                    const percent = level === 'full' ? t.m.tasks.full : formatPercent(t.locale, cell.percent / 100);
                    // "10 days · 5 free": the work given, then the room there was, never "10 of 5".
                    const load = pluralise(t.locale, t.m.tasks.capacity, cell.assignedDays, { capacity: formatNumber(t.locale, cell.capacityDays) });
                    // The spoken name starts with what the cell shows, then says whose week it is.
                    const label = interpolate(t.m.tasks.cellLabel, { percent, days: load, name: person.name, date: day(t.locale, weeks[i]!.start) });
                    return (
                      <Press
                        key={i}
                        role="button"
                        aria-label={label}
                        aria-pressed={selected}
                        disabled={cell.taskIds.length === 0}
                        onPress={() => setChosen(selected ? null : { personId: person.personId, week: i })}
                        style={({ hovered }) => ({
                          width: cellWidth,
                          padding: 4,
                          backgroundColor: hovered && cell.taskIds.length > 0 ? t.c.glassHover : 'transparent',
                        })}
                      >
                        <View
                          style={{
                            flex: 1,
                            minHeight: 48,
                            borderRadius: radius.s,
                            paddingHorizontal: space[2],
                            justifyContent: 'center',
                            // Numbers have no direction of their own; this keeps them at the start side in Arabic too.
                            alignItems: 'flex-start',
                            backgroundColor: look.fill,
                            borderWidth: selected ? 2 : look.edge ? 1 : 0,
                            borderColor: selected ? t.c.link : (look.edge ?? 'transparent'),
                          }}
                        >
                          {cell.assignedDays > 0 ? (
                            // One piece of text on three lines: the share, the days given, the days free. A narrow
                            // week wraps rather than cutting a line short, and the line breaks keep "Full" and "5 days"
                            // apart, so what the cell shows still reads as the start of its spoken name.
                            <Text variant="caption" tabular>
                              <Text variant="footnote" weight="700" tabular>
                                {percent}
                              </Text>
                              {'\n'}
                              {pluralise(t.locale, t.m.tasks.daysGiven, cell.assignedDays)}
                              {'\n'}
                              {interpolate(t.m.tasks.daysFree, { capacity: formatNumber(t.locale, cell.capacityDays) })}
                            </Text>
                          ) : (
                            <Text variant="caption" tone="muted" tabular>
                              –
                            </Text>
                          )}
                        </View>
                      </Press>
                    );
                  })}
                </View>
              ))}
            </View>
          </ScrollView>
        </View>
      )}
      {chosenPerson && chosenCell && chosen ? <WeekTasks snapshot={snapshot} name={chosenPerson.name} start={weeks[chosen.week]!.start} cell={chosenCell} /> : null}
    </View>
  );
}

type WorkloadData = AppRouterOutputs['tasks']['workload'];
type Cell = WorkloadData['people'][number]['cells'][number];

/** One person's tasks in one week, under the grid or the phone's list. */
function WeekTasks({ snapshot, name, start, cell }: { snapshot: PlanSnapshot; name: string; start: string; cell: Cell }) {
  const t = useTheme();
  const byId = new Map(snapshot.tasks.map((x) => [x.id, x]));
  return (
    <View style={{ gap: space[2] }}>
      <Text variant="headline" level={2}>
        {`${name} · ${interpolate(t.m.tasks.weekOf, { date: day(t.locale, start) })}`}
      </Text>
      {cell.peakPercent > 100 ? (
        <Text variant="footnote" tone="danger">
          {interpolate(t.m.tasks.peak, { percent: formatPercent(t.locale, cell.peakPercent / 100) })}
        </Text>
      ) : null}
      <View role="list" aria-label={t.m.tasks.tasksThatWeek} style={{ borderRadius: radius.l, borderWidth: 1, borderColor: t.c.cardEdge, backgroundColor: t.c.card, paddingHorizontal: space[3] }}>
        {cell.taskIds.map((id) => {
          const task = byId.get(id);
          return task ? <TaskRow key={id} snapshot={snapshot} task={task} showPeople={false} /> : null;
        })}
      </View>
    </View>
  );
}

function PhoneWorkload({ snapshot, data, onOffset }: { snapshot: PlanSnapshot; data: WorkloadData; onOffset: (change: number) => void }) {
  const t = useTheme();
  const [week, setWeek] = useState(0);
  const [chosen, setChosen] = useState<{ personId: string; week: number } | null>(null);
  const { weeks, people, scope } = data;
  const mine = scope === 'mine';
  const at = Math.min(week, weeks.length - 1);
  // The most loaded first, so who needs work moved off them is at the top; ties keep the plan's order.
  const ranked = [...people].sort((a, b) => (b.cells[at]?.percent ?? 0) - (a.cells[at]?.percent ?? 0));
  const chosenPerson = chosen ? people.find((p) => p.personId === chosen.personId) : undefined;
  const chosenCell = chosenPerson && chosen ? chosenPerson.cells[chosen.week] : undefined;
  const move = (change: number) => {
    setChosen(null);
    setWeek(0);
    onOffset(change);
  };
  return (
    <View style={{ gap: space[3] }}>
      <Text variant="body" tone="muted">
        {mine ? t.m.tasks.workloadMine : t.m.tasks.workloadBody}
      </Text>
      <EarlyWarning today={snapshot.today} />
      <View style={{ flexDirection: 'row', gap: space[2], flexWrap: 'wrap', alignItems: 'center' }}>
        <Button label={t.m.tasks.previousWeeks} variant="secondary" size="small" icon={ArrowLeftIcon} iconDirectional onPress={() => move(-weeks.length)} />
        <Button label={t.m.tasks.nextWeeks} variant="secondary" size="small" icon={ArrowRightIcon} iconDirectional iconEnd onPress={() => move(weeks.length)} />
      </View>
      <Legends />
      {people.length === 0 ? (
        <EmptyState icon={UsersThreeIcon} title={t.m.tasks.workloadEmptyTitle} body={t.m.tasks.workloadEmptyBody} />
      ) : mine ? (
        <View role="list" aria-label={t.m.handheld.yourWeeks} style={{ gap: space[2] }}>
          {weeks.map((w, i) => {
            const cell = people[0]!.cells[i]!;
            return (
              <View key={w.start} role="listitem">
                <LoadRow
                  title={interpolate(t.m.tasks.weekOf, { date: day(t.locale, w.start) })}
                  cell={cell}
                  selected={chosen?.week === i}
                  onPress={() => setChosen(chosen?.week === i ? null : { personId: people[0]!.personId, week: i })}
                />
              </View>
            );
          })}
        </View>
      ) : (
        <>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -space[4] }} contentContainerStyle={{ paddingHorizontal: space[4] }}>
            <View role="radiogroup" aria-label={t.m.handheld.week} style={{ flexDirection: 'row', gap: space[2] }}>
              {weeks.map((w, i) => {
                const on = i === at;
                return (
                  <Press
                    key={w.start}
                    role="radio"
                    aria-checked={on}
                    aria-label={interpolate(t.m.tasks.weekOf, { date: day(t.locale, w.start) })}
                    onPress={() => {
                      setWeek(i);
                      setChosen(null);
                    }}
                    style={({ hovered }) => ({
                      minHeight: 44,
                      paddingHorizontal: space[3],
                      justifyContent: 'center',
                      borderRadius: radius.pill,
                      borderWidth: 1,
                      borderColor: on ? t.c.button : t.c.line,
                      backgroundColor: on ? t.c.button : hovered ? t.c.fill : 'transparent',
                    })}
                  >
                    <Text variant="footnote" weight={on ? '600' : '500'} tabular tone={on ? 'onButton' : 'primary'}>
                      {day(t.locale, w.start, 'short')}
                    </Text>
                  </Press>
                );
              })}
            </View>
          </ScrollView>
          <View role="list" aria-label={interpolate(t.m.tasks.weekOf, { date: day(t.locale, weeks[at]!.start) })} style={{ gap: space[2] }}>
            {ranked.map((person) => {
              const cell = person.cells[at]!;
              return (
                <View key={person.personId} role="listitem">
                  <LoadRow
                    title={person.name}
                    detail={person.roleTitle ?? person.partyName}
                    cell={cell}
                    selected={chosen?.personId === person.personId && chosen.week === at}
                    onPress={() => setChosen(chosen?.personId === person.personId && chosen.week === at ? null : { personId: person.personId, week: at })}
                  />
                </View>
              );
            })}
          </View>
        </>
      )}
      {chosenPerson && chosenCell && chosen ? <WeekTasks snapshot={snapshot} name={chosenPerson.name} start={weeks[chosen.week]!.start} cell={chosenCell} /> : null}
    </View>
  );
}

/** A person or a week on the phone: the load as a bar, the percent, and the days given against the days free. */
function LoadRow({ title, detail, cell, selected, onPress }: { title: string; detail?: string | null; cell: Cell; selected: boolean; onPress: () => void }) {
  const t = useTheme();
  const level = loadLevel(cell);
  const fill = level === 'over' ? t.c.red : level === 'full' ? t.c.inkMuted : t.c.selectionFill;
  const percent = level === 'full' ? t.m.tasks.full : formatPercent(t.locale, cell.percent / 100);
  const load = pluralise(t.locale, t.m.tasks.capacity, cell.assignedDays, { capacity: formatNumber(t.locale, cell.capacityDays) });
  return (
    <Press
      role="button"
      // Named by what it shows, word for word, so speech input finds it by what is seen (WCAG 2.5.3).
      aria-pressed={selected}
      disabled={cell.taskIds.length === 0}
      onPress={onPress}
      style={({ hovered }) => ({
        gap: space[2],
        padding: space[3],
        borderRadius: radius.l,
        borderCurve: 'continuous',
        borderWidth: selected ? 2 : 1,
        borderColor: selected ? t.c.link : level === 'over' ? t.c.red : t.c.cardEdge,
        backgroundColor: hovered && cell.taskIds.length > 0 ? t.c.glassHover : t.c.card,
      })}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[2] }}>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text variant="body" weight="600" numberOfLines={1} autoDirection>
            {title}
          </Text>
          {detail ? (
            <Text variant="caption" tone="muted" numberOfLines={1} autoDirection>
              {detail}
            </Text>
          ) : null}
        </View>
        <Text variant="headline" tabular tone={level === 'over' ? 'danger' : 'primary'}>
          {percent}
        </Text>
      </View>
      <View aria-hidden style={{ height: 8, borderRadius: 4, backgroundColor: t.c.fill, overflow: 'hidden' }}>
        <View style={{ width: `${Math.min(100, cell.percent)}%`, height: '100%', borderRadius: 4, backgroundColor: fill }} />
      </View>
      <Text variant="footnote" tone="muted" tabular>
        {load}
      </Text>
    </Press>
  );
}

/** The first week in the next eight in which each person has more work than working days, from today whatever weeks the grid shows. */
function EarlyWarning({ today }: { today: string }) {
  const t = useTheme();
  const trpc = useTRPC();
  const { project } = useSession();
  const load = useQuery(trpc.tasks.workload.queryOptions({ projectId: project?.id ?? '', from: today, weeks: WEEKS_MIN }, { enabled: !!project }));
  if (!load.data || load.data.people.length === 0) return null;
  const { weeks, people, scope } = load.data;
  const over = people
    .map((p) => {
      const i = p.cells.findIndex((c) => c.assignedDays > c.capacityDays);
      return i < 0 ? null : { person: p, cell: p.cells[i]!, start: weeks[i]!.start };
    })
    .filter((x): x is NonNullable<typeof x> => x !== null);
  const mine = scope === 'mine';
  return (
    <View
      role="region"
      aria-label={t.m.tasks.earlyWarning}
      style={{
        gap: space[2],
        paddingVertical: space[3],
        paddingHorizontal: space[4],
        borderRadius: radius.m,
        backgroundColor: t.c.surface,
        borderStartWidth: 3,
        borderStartColor: over.length > 0 ? t.c.red : t.c.green,
      }}
    >
      <Text variant="footnote" weight="600" level={3}>
        {t.m.tasks.earlyWarning}
      </Text>
      {over.length === 0 ? (
        <Text variant="footnote" tone="muted">
          {mine ? t.m.tasks.warningNoneMine : t.m.tasks.warningNone}
        </Text>
      ) : (
        <View role="list" style={{ gap: space[1] }}>
          {over.map(({ person, cell, start }) => (
            <Text key={person.personId} role="listitem" variant="footnote">
              {interpolate(mine ? t.m.tasks.warningMine : t.m.tasks.warningLine, {
                name: person.name,
                date: day(t.locale, start),
                days: days(t.locale, t.m, cell.assignedDays),
                capacity: days(t.locale, t.m, cell.capacityDays),
              })}
            </Text>
          ))}
        </View>
      )}
    </View>
  );
}

type Theme = ReturnType<typeof useTheme>;

/** A cell's fill and outline: red over, neutral with an outline when full, light blue with room. */
function levelLook(t: Theme, level: LoadLevel, percent: number): { fill: string; edge: string | null } {
  if (level === 'over') return { fill: alpha(t.c.red, 0.2), edge: t.c.red };
  if (level === 'full') return { fill: t.c.fill, edge: t.c.inkMuted };
  if (level === 'room') return { fill: alpha(t.c.selectionFill, Math.min(0.1 + percent / 500, 0.24)), edge: null };
  return { fill: 'transparent', edge: null };
}

/** What each look means, the blue fill included. */
function Legends() {
  const t = useTheme();
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space[3] }}>
      <Legend look={levelLook(t, 'room', 60)} label={t.m.tasks.room} />
      <Legend look={levelLook(t, 'full', 100)} label={t.m.tasks.full} />
      <Legend look={levelLook(t, 'over', 120)} label={t.m.tasks.over} />
    </View>
  );
}

function Legend({ look, label }: { look: { fill: string; edge: string | null }; label: string }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[1] }}>
      <View style={{ width: 12, height: 12, borderRadius: 3, backgroundColor: look.fill, borderWidth: look.edge ? 1 : 0, borderColor: look.edge ?? 'transparent' }} />
      <Text variant="caption" tone="muted">
        {label}
      </Text>
    </View>
  );
}
