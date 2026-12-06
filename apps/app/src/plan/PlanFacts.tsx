import { View } from 'react-native';
import { interpolate, pluralise } from '@almodeer/i18n';
import { identityFor, space } from '@almodeer/tokens';
import { useSession } from '../state/session';
import { useTheme } from '../theme/ThemeProvider';
import { AvatarStack, Status, Text } from '../ui';
import type { PlanSnapshot, Viewer } from './data';
import { day, names } from './format';

/** Key dates and counts above the plan, and who else has it open. */
export function PlanFacts({ snapshot, viewers }: { snapshot: PlanSnapshot; viewers: Viewer[] }) {
  const t = useTheme();
  const { me } = useSession();
  const others = viewers.filter((v) => v.userId !== me.user.id);
  const c = snapshot.counts;
  const after = snapshot.contractFinish && snapshot.projectFinish > snapshot.contractFinish;
  return (
    <View style={{ gap: space[2] }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[3], flexWrap: 'wrap' }}>
        <Text variant={t.layout === 'phone' ? 'largeTitle' : 'title1'} level={1} display style={{ flexShrink: 1 }}>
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
      </View>
      {snapshot.tasks.length > 0 ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[2], flexWrap: 'wrap' }}>
          <Text variant="headline" tabular tone={after ? 'danger' : undefined}>
            {interpolate(t.m.plan.finishes, { date: day(t.locale, snapshot.projectFinish) })}
          </Text>
          {snapshot.contractFinish ? (
            <Text variant="footnote" tone="muted" tabular>
              {interpolate(t.m.plan.contractFinish, { date: day(t.locale, snapshot.contractFinish) })}
            </Text>
          ) : null}
          <View style={{ width: space[2] }} />
          {c.late > 0 ? <Status tone="red" label={pluralise(t.locale, t.m.plan.late, c.late)} /> : <Status tone="green" label={t.m.plan.nothingLate} />}
          {c.behind > 0 ? <Status tone="amber" label={pluralise(t.locale, t.m.plan.behind, c.behind)} /> : null}
          {c.critical > 0 ? <Status tone="grey" label={pluralise(t.locale, t.m.plan.critical, c.critical)} /> : null}
          {c.deadlinesMissed > 0 ? (
            <Status tone="red" label={pluralise(t.locale, t.m.plan.deadlinesMissed, c.deadlinesMissed)} />
          ) : snapshot.tasks.some((x) => x.deadline) ? (
            <Status tone="green" label={t.m.plan.deadlinesMet} />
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

