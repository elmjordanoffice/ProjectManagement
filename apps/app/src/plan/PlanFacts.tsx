import type { ReactNode } from 'react';
import { View } from 'react-native';
import { expectedText, finishLine, interpolate, missedCountText, pluralise } from '@almodeer/i18n';
import { identityFor, radius, space } from '@almodeer/tokens';
import { useSession } from '../state/session';
import { useTheme } from '../theme/ThemeProvider';
import { AvatarStack, Press, Status, Text } from '../ui';
import type { PlanFilter, PlanSnapshot, Viewer } from './data';
import { useFinish, finishTone } from './finish';
import { day, names } from './format';
import { refLabel } from '../plans/refLabel';

/**
 * Key dates and counts above the plan, and who else has it open. The lead date is the milestone
 * that carries the contract's finish date, named for what it is, with when it is expected and what each
 * date rests on; the plan's own end, often a warranty or handover after it, is shown plainly beside it
 * on the same basis. The counts
 * switch on the matching filter.
 */
export function PlanFacts({
  snapshot,
  viewers,
  filter,
  onFilter,
  actions,
}: {
  snapshot: PlanSnapshot;
  viewers: Viewer[];
  filter: PlanFilter;
  onFilter: (filter: PlanFilter) => void;
  /** Buttons at the end of the title row: on a tablet, the timeline's Outline and Timeline switch. */
  actions?: ReactNode;
}) {
  const t = useTheme();
  const { me } = useSession();
  const others = viewers.filter((v) => v.userId !== me.user.id);
  const c = snapshot.counts;
  const key = snapshot.keyDate;
  const end = snapshot.planEnd;
  const { finish } = useFinish(snapshot.projectId);
  // A finished project says when it finished; that nothing is late, or no date missed, says nothing beside it.
  const done = !!finish?.finished;
  // The plan's own end on the same basis as the key date's: with unfinished work moved to after today.
  const ends = expectedText(t.locale, { restToPlan: end.expected, atPace: null }, 'medium');
  return (
    <View style={{ gap: space[2] }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[3], flexWrap: 'wrap' }}>
        <Text variant={t.layout === 'phone' ? 'largeTitle' : 'title1'} level={1} display={t.layout !== 'phone'} style={{ flexShrink: 1 }}>
          {t.m.plan.title}
        </Text>
        <View style={{ flex: 1 }} />
        {others.length > 0 ? (
          <View
            role="img"
            aria-label={interpolate(t.m.plan.alsoViewing, { names: names(t.locale, others.map((o) => o.name)) })}
            style={{ flexDirection: 'row', alignItems: 'center', gap: space[2] }}
          >
            <AvatarStack people={others.map((o) => ({ name: o.name, color: identityFor(o.userId) }))} size={28} max={4} />
            {t.layout === 'desktop' ? (
              <Text variant="caption" tone="muted" numberOfLines={1} style={{ maxWidth: 220 }}>
                {interpolate(t.m.plan.alsoViewing, { names: names(t.locale, others.map((o) => o.name)) })}
              </Text>
            ) : null}
          </View>
        ) : null}
        {actions ? <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[2], flexWrap: 'wrap' }}>{actions}</View> : null}
      </View>
      {snapshot.tasks.length > 0 ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[2], flexWrap: 'wrap' }}>
          {key ? (
            <Text variant="headline" tabular testID="plan-key-date">
              {interpolate(t.m.plan.keyDue, { name: key.name, date: day(t.locale, key.deadline) })}
              {/* The clause is named in the reader's language, as the plan's other source tags are (UX-70). */}
              {key.source ? ` ${interpolate(t.m.plan.keySource, { source: refLabel(t.locale, t.m, key.source) })}` : ''}
              {finish ? (
                <Text variant="headline" tabular tone={finishTone(finish) === 'red' ? 'danger' : undefined}>
                  {` · ${finishLine(t.locale, finish, 'short').replace(/\.$/, '')}`}
                </Text>
              ) : null}
            </Text>
          ) : snapshot.contractFinish ? (
            <Text variant="headline" tabular testID="plan-key-date">
              {interpolate(t.m.plan.contractDate, { date: day(t.locale, snapshot.contractFinish) })}
            </Text>
          ) : null}
          {ends ? (
            <Text variant="footnote" tone="muted" tabular testID="plan-end">
              {end.phase ? interpolate(t.m.plan.planEndsIn, { date: ends, phase: end.phase }) : interpolate(t.m.plan.planEnds, { date: ends })}
            </Text>
          ) : null}
          <View style={{ width: space[2] }} />
          {c.late > 0 ? (
            <CountChip tone="red" label={pluralise(t.locale, t.m.plan.late, c.late)} value="late" filter={filter} onFilter={onFilter} />
          ) : done ? null : (
            <Status tone="green" label={t.m.plan.nothingLate} />
          )}
          {c.behind > 0 ? (
            <CountChip tone="amber" label={pluralise(t.locale, t.m.plan.behind, c.behind)} value="behind" filter={filter} onFilter={onFilter} />
          ) : null}
          {c.critical > 0 ? (
            <CountChip
              tone="ink"
              label={pluralise(t.locale, t.m.plan.critical, c.critical)}
              value="critical"
              filter={filter}
              onFilter={onFilter}
            />
          ) : null}
          {c.datesMissed > 0 ? <Status tone="red" label={missedCountText(t.locale, 'missed', c.datesMissed)} /> : null}
          {c.datesExpectedMissed > 0 ? <Status tone="amber" label={missedCountText(t.locale, 'expected', c.datesExpectedMissed)} /> : null}
          {c.datesMetLate > 0 ? <Status tone="ink" label={missedCountText(t.locale, 'metLate', c.datesMetLate)} /> : null}
          {!done && c.noDatePassed && c.datesExpectedMissed === 0 ? <Status tone="green" label={t.m.plan.noDateMissed} /> : null}
        </View>
      ) : null}
      {snapshot.canEdit ? null : (
        <Text variant="footnote" tone="muted">
          {t.m.plan.readOnly}
        </Text>
      )}
    </View>
  );
}


/** A count that switches on its filter, and off again when pressed a second time. */
function CountChip({
  tone,
  label,
  value,
  filter,
  onFilter,
}: {
  tone: 'red' | 'amber' | 'ink';
  label: string;
  value: PlanFilter;
  filter: PlanFilter;
  onFilter: (filter: PlanFilter) => void;
}) {
  const t = useTheme();
  const on = filter === value;
  return (
    <Press
      role="button"
      aria-pressed={on}
      onPress={() => onFilter(on ? 'all' : value)}
      style={({ hovered, pressed }) => ({
        minHeight: t.touch ? 44 : 32,
        justifyContent: 'center',
        paddingHorizontal: space[2],
        borderRadius: radius.pill,
        borderWidth: 1,
        borderColor: on ? t.c.ink : t.c.line,
        backgroundColor: pressed ? t.c.fill : hovered ? t.c.glassHover : 'transparent',
      })}
    >
      <Status tone={tone} label={label} />
    </Press>
  );
}
