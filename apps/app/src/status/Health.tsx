/**
 * Report → Health, for the project manager and the co-manager only (docs/reports-and-sponsor.md
 * sections 5 to 7; decision E30): the seven health rings with their reasons, grouped by domain, each
 * reason opening the items behind it; the finish forecast with its method; and budget against work
 * done with the forecast to completion. The rings explain; the status rule decides: no ring feeds the
 * status. A ring whose checks all lack data says what would feed it, as an action.
 */
import { useState } from 'react';
import { View } from 'react-native';
import { Redirect, useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { RING_DOMAINS } from '@almodeer/domain';
import { checkReason, outsideCard, ringFeed, ringState, ringsShowMore, ringTitle, type RingDomainWord } from '@almodeer/i18n';
import { radius, space } from '@almodeer/tokens';
import { VisualCard } from '../overview/TodayVisuals';
import { useTaskSheet } from '../plan/TaskSheet';
import { useTheme } from '../theme/ThemeProvider';
import { CHART_HEIGHT, ChartSkeleton, ReleaseCards } from '../rituals/Charts';
import { useReleases } from '../rituals/data';
import { Button, Card, ErrorState, PageHeader, PageSkeleton, Press, Text } from '../ui';
import { HealthRings } from '../visuals';
import { BudgetCard, ForecastCard } from './Cards';
import { useHealth, useManages, type HealthRing } from './data';

type Item = HealthRing['checks'][number]['items'][number];

/** Where an item behind a ring's reason opens: its own page, or the list it sits in. */
export function itemTarget(item: Pick<Item, 'kind' | 'id' | 'number' | 'lacks'>, check?: string): { task: string } | { href: string } | null {
  // A party gone quiet opens its Not heard yet line (docs/foresight.md section 8.5).
  if (check === 'parties_quiet') return { href: `/run/not-heard?party=${item.id}` };
  switch (item.kind) {
    case 'task':
    case 'item':
      return { task: item.id };
    case 'release':
      return { href: '/plan/backlog?view=releases' };
    case 'column':
      return { href: '/run/sprint?view=board' };
    case 'sprint':
      // A closed sprint with no review opens its review; with a review but no retrospective, its retrospective.
      return { href: `/run/sprint/${item.number}/${(item.lacks ?? []).includes('review') ? 'review' : 'retrospective'}` };
    case 'decision':
      return { href: `/run/decisions/${item.id}` };
    case 'request':
      return { href: `/plan/scope/changes/${item.id}` };
    case 'deliverable':
    case 'quality_check':
    case 'acceptance':
      return { href: '/plan/scope' };
    case 'entry':
      return { href: `/plan/risks?view=raid&entry=${item.id}` };
    case 'line':
      return { href: `/plan/budget?view=costs&line=${item.id}` };
    case 'payment':
      return { href: `/plan/documents/outgoing/${item.id}` };
    case 'report':
    case 'duty':
      return { href: '/plan/contract?view=dates' };
    case 'party':
      return { href: '/plan/stakeholders?view=communication' };
    case 'row':
      return { href: '/plan/team?view=responsibilities' };
    case 'budget':
      return { href: '/plan/budget' };
    case 'forecast':
      return null;
  }
}

/**
 * One reason's item, in the link's blue, opening what it names. Its words wrap inside the card, as long
 * as they run, rather than being cut on one line; on touch it is at least a fingertip tall.
 */
function ReasonLink({ label, onPress }: { label: string; onPress: () => void }) {
  const t = useTheme();
  return (
    <Press
      role="button"
      onPress={onPress}
      ring="inner"
      style={({ pressed }) => ({ minHeight: t.touch ? 44 : 28, justifyContent: 'center', paddingVertical: space[1], borderRadius: radius.xs, opacity: pressed ? 0.6 : 1 })}
    >
      <Text variant="body" tone="link">
        {label}
      </Text>
    </Press>
  );
}

/** Where a check that counts without naming opens: the people over capacity on Workload, the engagement gaps on the stakeholder register. */
const COUNT_TARGET: Partial<Record<string, string>> = { over_capacity: '/run/tasks?view=workload', engagement_gaps: '/plan/stakeholders' };

function RingReasons({ ring, money }: { ring: HealthRing; money: { currency: string; digits: number } }) {
  const t = useTheme();
  const router = useRouter();
  const sheet = useTaskSheet();
  const h = t.m.sponsor.health;
  const open = (target: ReturnType<typeof itemTarget>) => {
    if (!target) return;
    if ('task' in target) sheet.open(target.task);
    else router.push(target.href as Href);
  };
  const reasons = ring.checks.flatMap((c) => {
    const reason = checkReason(t.locale, c, money);
    return reason ? [{ check: c, reason }] : [];
  });
  return (
    <View style={{ gap: space[2] }} testID={`ring-${ring.domain}`}>
      <Text variant="headline" level={3}>
        {`${ringTitle(t.locale, ring.domain)} · ${ringState(t.locale, ring)}`}
      </Text>
      {ring.tooLittleData ? (
        <Text variant="body">{ringFeed(t.locale, ring.feed)}</Text>
      ) : reasons.length === 0 ? (
        <Text variant="footnote" tone="muted">
          {h.noReasons}
        </Text>
      ) : (
        reasons.map(({ check, reason }) => (
          <View key={check.key} style={{ gap: space[1] }}>
            <Text variant="body" weight="500">
              {/* A heading that already ends in its count after a colon («…فاتت: موعد واحد») takes no second one. */}
              {reason.items.length > 0 && !reason.heading.includes(':') ? `${reason.heading}:` : reason.heading}
            </Text>
            {reason.items.map((text, i) => {
              const target = itemTarget(check.items[i]!, check.key);
              return target ? (
                <ReasonLink key={`${check.key}-${i}`} label={text} onPress={() => open(target)} />
              ) : (
                <Text key={`${check.key}-${i}`} variant="body">
                  {text}
                </Text>
              );
            })}
            {reason.items.length === 0 && COUNT_TARGET[check.key] ? (
              <View style={{ alignItems: 'flex-start' }}>
                <Button label={h.opensList} variant="quiet" size="small" onPress={() => router.push(COUNT_TARGET[check.key] as Href)} />
              </View>
            ) : null}
          </View>
        ))
      )}
    </View>
  );
}

/** The rings' card: titled with how many need attention, then each ring's reasons, one ring opened from its ring. */
export function RingsCard({ rings, money, reasons = true, initial = null }: { rings: HealthRing[]; money: { currency: string; digits: number }; reasons?: boolean; initial?: RingDomainWord | null }) {
  const t = useTheme();
  const router = useRouter();
  const [chosen, setChosen] = useState<RingDomainWord | null>(initial);
  const title = ringsShowMore(t.locale, rings.filter((r) => r.attention > 0).length);
  const shown = chosen ? rings.filter((r) => r.domain === chosen) : rings;
  return (
    <VisualCard title={title} titleTestID="rings-title">
      <HealthRings rings={rings} title={title} onRing={(d) => (reasons ? setChosen(chosen === d ? null : d) : router.push(`/report/health?ring=${d}` as Href))} />
      {reasons ? (
        <View style={{ gap: space[5], marginTop: space[3] }} testID="ring-reasons">
          <Text variant="headline" level={2}>
            {t.m.sponsor.health.reasonsHeading}
          </Text>
          {shown.map((r) => (
            <RingReasons key={r.domain} ring={r} money={money} />
          ))}
        </View>
      ) : null}
    </VisualCard>
  );
}

/** On a project that runs in sprints, each release against its milestone and done per sprint, which the forecast rests on (docs/delivery-and-agile.md section 12). */
function HealthReleases() {
  const t = useTheme();
  const releases = useReleases();
  if (releases.isPending)
    return (
      <View style={{ gap: space[3] }}>
        <ChartSkeleton kind="line" height={CHART_HEIGHT.release[t.layout]} />
        <ChartSkeleton kind="bars" height={CHART_HEIGHT.velocity[t.layout]} />
      </View>
    );
  if (!releases.data) return null;
  return <ReleaseCards releases={releases.data} />;
}

/** The outside view (docs/foresight.md section 5.6), titled with its answer, its basis beneath. */
function OutsideCard({ outside }: { outside: Parameters<typeof outsideCard>[1] }) {
  const t = useTheme();
  const card = outsideCard(t.locale, outside);
  return (
    <Card padding={t.layout === 'phone' ? space[5] : space[6]}>
      <View style={{ gap: space[2] }} testID="health-outside">
        <Text variant="headline" level={2}>
          {card.title}
        </Text>
        {card.body ? <Text variant="body">{card.body}</Text> : null}
        <Text variant="footnote" tone="muted">
          {card.basis}
        </Text>
      </View>
    </Card>
  );
}

export function HealthScreen() {
  const t = useTheme();
  const router = useRouter();
  const manages = useManages();
  const health = useHealth();
  const params = useLocalSearchParams<{ ring?: string }>();
  const initial = (RING_DOMAINS as readonly string[]).includes(params.ring ?? '') ? (params.ring as RingDomainWord) : null;
  if (!manages) return <Redirect href={'/report' as Href} />;
  if (health.isPending) return <PageSkeleton rows={4} />;
  if (!health.data) return <ErrorState onRetry={() => void health.refetch()} detail={health.error?.message} />;
  const h = health.data;
  return (
    <View>
      <PageHeader title={t.m.sponsor.report.pages.health} subtitle={t.m.sponsor.report.pageLines.health} />
      <View style={{ gap: space[5] }}>
        <RingsCard rings={h.rings} money={h.money} initial={initial} />
        <ForecastCard forecast={h.forecast} reader="manager" testID="health-forecast" onContract={() => router.push('/plan/schedule' as Href)} />
        {h.outside ? <OutsideCard outside={h.outside} /> : null}
        {h.sprints ? <HealthReleases /> : null}
        {h.budget ? (
          <BudgetCard budget={h.budget} reader="manager" testID="health-budget" onSpent={() => router.push('/plan/budget?view=costs' as Href)} />
        ) : (
          <Card>
            <Text variant="body">{t.m.reporting.budget.noLinesManagers}</Text>
          </Card>
        )}
      </View>
    </View>
  );
}
