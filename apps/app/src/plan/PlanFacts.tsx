import type { ReactNode } from 'react';
import { View } from 'react-native';
import { interpolate, pluralise } from '@almodeer/i18n';
import { identityFor, radius, space } from '@almodeer/tokens';
import { useSession } from '../state/session';
import { useTheme } from '../theme/ThemeProvider';
import { AvatarStack, Press, Status, Text } from '../ui';
import type { PlanFilter, PlanSnapshot, Viewer } from './data';
import { day, names } from './format';
import { refLabel } from '../plans/refLabel';

/**
 * Key dates and counts above the plan, and who else has it open. The lead date is the milestone
 * that carries the contract's finish date, named for what it is, with the date the plan gives it;
 * the plan's own end, often a warranty or handover after it, is shown plainly beside it. The counts
 * switch on the matching filter.
 */
export function PlanFacts({
  snapshot,
  viewers,
  filter,
  onFilter,
  criticalShown = false,
  actions,
}: {
  snapshot: PlanSnapshot;
  viewers: Viewer[];
  filter: PlanFilter;
  onFilter: (filter: PlanFilter) => void;
  /** Critical path is on: the critical count's dot turns red, as the critical bars and diamonds do (UX-21). */
  criticalShown?: boolean;
  /** Buttons at the end of the title row: on a tablet, the timeline's Outline and Timeline switch. */
  actions?: ReactNode;
}) {
  const t = useTheme();
  const { me } = useSession();
  const others = viewers.filter((v) => v.userId !== me.user.id);
  const c = snapshot.counts;
  const key = snapshot.keyDate;
  const end = snapshot.planEnd;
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
      {/* Says what this page is, apart from Charter and plans (UX-32). A phone says it on Plan's home instead, under the page's name. */}
      {t.layout === 'phone' ? null : (
        <Text variant="body" tone="muted" style={{ maxWidth: 640 }}>
          {t.m.plan.tagline}
        </Text>
      )}
      {snapshot.tasks.length > 0 ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[2], flexWrap: 'wrap' }}>
          {key ? (
            <Text variant="headline" tabular testID="plan-key-date">
              {interpolate(t.m.plan.keyDue, { name: key.name, date: day(t.locale, key.deadline) })}
              {/* The clause is named in the reader's language, as the plan's other source tags are (UX-70). */}
              {key.source ? ` ${interpolate(t.m.plan.keySource, { source: refLabel(t.locale, t.m, key.source) })}` : ''}
              {' · '}
              <Text variant="headline" tabular tone={key.late ? 'danger' : undefined}>
                {interpolate(t.m.plan.keyPlanned, { date: day(t.locale, key.planned, 'short') })}
              </Text>
            </Text>
          ) : snapshot.contractFinish ? (
            <Text variant="headline" tabular testID="plan-key-date">
              {interpolate(t.m.plan.contractDate, { date: day(t.locale, snapshot.contractFinish) })}
            </Text>
          ) : null}
          <Text variant="footnote" tone="muted" tabular>
            {end.phase
              ? interpolate(t.m.plan.planEndsIn, { date: day(t.locale, end.finish), phase: end.phase })
              : interpolate(t.m.plan.planEnds, { date: day(t.locale, end.finish) })}
          </Text>
          <View style={{ width: space[2] }} />
          {c.late > 0 ? (
            <CountChip tone="red" label={pluralise(t.locale, t.m.plan.late, c.late)} value="late" filter={filter} onFilter={onFilter} />
          ) : (
            <Status tone="green" label={t.m.plan.nothingLate} />
          )}
          {c.behind > 0 ? (
            <CountChip tone="amber" label={pluralise(t.locale, t.m.plan.behind, c.behind)} value="late" filter={filter} onFilter={onFilter} />
          ) : null}
          {c.critical > 0 ? (
            <CountChip
              tone={criticalShown ? 'red' : 'ink'}
              label={pluralise(t.locale, t.m.plan.critical, c.critical)}
              value="critical"
              filter={filter}
              onFilter={onFilter}
            />
          ) : null}
          {c.deadlinesMissed > 0 ? (
            <Status tone="red" label={pluralise(t.locale, t.m.plan.deadlinesMissed, c.deadlinesMissed)} />
          ) : snapshot.tasks.some((x) => x.deadline) ? (
            <Status tone="green" label={t.m.plan.noDeadlineMissed} />
          ) : null}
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
