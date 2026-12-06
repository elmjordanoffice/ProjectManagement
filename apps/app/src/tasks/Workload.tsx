/**
 * Each person's working days, week by week: what is assigned against the days they can work,
 * weekends and holidays left out. Every cell says its numbers; amber from 80%, red above 100%.
 * Choosing a cell lists that person's tasks that week.
 */
import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { formatNumber, formatPercent, interpolate } from '@almodeer/i18n';
import { radius, space } from '@almodeer/tokens';
import { useTRPC } from '../lib/trpc';
import { useSession } from '../state/session';
import { useTheme } from '../theme/ThemeProvider';
import { Avatar, Button, EmptyState, ErrorState, Press, Skeleton, Text } from '../ui';
import { ArrowLeftIcon, ArrowRightIcon, UsersThreeIcon } from '../ui/icons';
import type { PlanSnapshot } from '../plan/data';
import { day, days } from '../plan/format';
import { dayNumber, isoOf } from '../plan/scale';
import { alpha } from '../plan/Timeline';
import { TaskRow } from './TaskRow';

const WEEKS = 8;
const NEAR = 80;

export function Workload({ snapshot }: { snapshot: PlanSnapshot }) {
  const t = useTheme();
  const trpc = useTRPC();
  const { project } = useSession();
  const [offset, setOffset] = useState(0);
  const [chosen, setChosen] = useState<{ personId: string; week: number } | null>(null);
  const from = isoOf(dayNumber(snapshot.today) + offset * 7);
  const load = useQuery(trpc.tasks.workload.queryOptions({ projectId: project?.id ?? '', from, weeks: WEEKS }, { enabled: !!project }));
  const phone = t.layout === 'phone';

  if (load.isPending) return <Skeleton height={320} round={radius.l} />;
  if (!load.data) return <ErrorState onRetry={() => void load.refetch()} detail={load.error?.message} />;
  const { weeks, people, scope } = load.data;
  const nameWidth = phone ? 132 : 200;
  const cellWidth = phone ? 84 : 104;
  const chosenPerson = chosen ? people.find((p) => p.personId === chosen.personId) : undefined;
  const chosenCell = chosenPerson && chosen ? chosenPerson.cells[chosen.week] : undefined;
  const byId = new Map(snapshot.tasks.map((x) => [x.id, x]));

  return (
    <View style={{ gap: space[3] }}>
      <Text variant="body" tone="muted" style={{ maxWidth: 680 }}>
        {scope === 'mine' ? t.m.tasks.workloadMine : t.m.tasks.workloadBody}
      </Text>
      <View style={{ flexDirection: 'row', gap: space[2], flexWrap: 'wrap', alignItems: 'center' }}>
        <Button label={t.m.tasks.previousWeeks} variant="secondary" size="small" icon={ArrowLeftIcon} iconDirectional onPress={() => setOffset((o) => o - WEEKS)} />
        <Button label={t.m.tasks.nextWeeks} variant="secondary" size="small" icon={ArrowRightIcon} iconDirectional iconEnd onPress={() => setOffset((o) => o + WEEKS)} />
        <View style={{ flex: 1 }} />
        <Legend colour={t.c.amber} label={t.m.tasks.near} />
        <Legend colour={t.c.red} label={t.m.tasks.over} />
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
                  <View style={{ width: nameWidth, flexDirection: 'row', alignItems: 'center', gap: space[2], paddingHorizontal: space[3], paddingVertical: space[2] }}>
                    {phone ? null : <Avatar name={person.name} size={28} />}
                    <View style={{ flex: 1, minWidth: 0 }}>
                      <Text variant="footnote" weight="600" numberOfLines={1} autoDirection>
                        {person.name}
                      </Text>
                      <Text variant="caption" tone="muted" numberOfLines={1} autoDirection>
                        {person.roleTitle ?? person.partyName}
                      </Text>
                    </View>
                  </View>
                  {person.cells.map((cell, i) => {
                    const level = cell.percent > 100 ? 'over' : cell.percent >= NEAR ? 'near' : 'ok';
                    const fill = level === 'over' ? t.c.red : level === 'near' ? t.c.amber : t.c.accentFill;
                    const selected = chosen?.personId === person.personId && chosen.week === i;
                    const percent = formatPercent(t.locale, cell.percent / 100);
                    const label = interpolate(t.m.tasks.cellLabel, {
                      name: person.name,
                      date: day(t.locale, weeks[i]!.start),
                      assigned: formatNumber(t.locale, cell.assignedDays),
                      capacity: formatNumber(t.locale, cell.capacityDays),
                      percent,
                    });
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
                            backgroundColor: cell.assignedDays > 0 ? alpha(fill, level === 'ok' ? Math.min(0.12 + cell.percent / 400, 0.32) : 0.22) : 'transparent',
                            borderWidth: selected ? 2 : level === 'ok' ? 0 : 1,
                            borderColor: selected ? t.c.link : level === 'over' ? t.c.red : t.c.amberEdge,
                          }}
                        >
                          {cell.assignedDays > 0 ? (
                            <>
                              <Text variant="footnote" weight="700" tabular style={level === 'over' ? { color: t.c.redInk } : undefined}>
                                {percent}
                              </Text>
                              <Text variant="caption" tone="muted" tabular numberOfLines={1}>
                                {interpolate(t.m.tasks.capacity, { assigned: formatNumber(t.locale, cell.assignedDays), capacity: formatNumber(t.locale, cell.capacityDays) })}
                              </Text>
                            </>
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
      {chosenPerson && chosenCell && chosen ? (
        <View style={{ gap: space[2] }}>
          <Text variant="headline" level={2}>
            {`${chosenPerson.name} · ${interpolate(t.m.tasks.weekOf, { date: day(t.locale, weeks[chosen.week]!.start) })}`}
          </Text>
          {chosenCell.peakPercent > 100 ? (
            <Text variant="footnote" tone="danger">
              {interpolate(t.m.tasks.peak, { percent: formatPercent(t.locale, chosenCell.peakPercent / 100) })}
            </Text>
          ) : null}
          <View role="list" aria-label={t.m.tasks.tasksThatWeek} style={{ borderRadius: radius.l, borderWidth: 1, borderColor: t.c.cardEdge, backgroundColor: t.c.card, paddingHorizontal: space[3] }}>
            {chosenCell.taskIds.map((id) => {
              const task = byId.get(id);
              return task ? <TaskRow key={id} snapshot={snapshot} task={task} showPeople={false} /> : null;
            })}
          </View>
        </View>
      ) : null}
    </View>
  );
}

function Legend({ colour, label }: { colour: string; label: string }) {
  const t = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[1] }}>
      <View style={{ width: 12, height: 12, borderRadius: 3, backgroundColor: alpha(colour, 0.3), borderWidth: 1, borderColor: colour === t.c.red ? t.c.red : t.c.amberEdge }} />
      <Text variant="caption" tone="muted">
        {label}
      </Text>
    </View>
  );
}
