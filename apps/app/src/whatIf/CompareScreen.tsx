/**
 * "Compare", /plan/what-if/compare?ids= (docs/foresight.md section 6.6): up to three scenarios with the
 * plan as it is, the same lines in the same order for each, so a figure is always in the same place:
 * the key date, milestones after their dates, commitments late, payments moved, extra costs and the
 * penalty read both ways. The sentence above names, in facts, which finishes first and which keeps
 * the most commitments on their dates; it never ranks the options or picks one. On a desktop and a
 * tablet the scenarios are columns with the plan as it is first; on a phone, one card per scenario,
 * swiped, each card's first line its key date.
 */
import { useState } from 'react';
import { ScrollView, View, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native';
import { Redirect, useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { interpolate, pluralise } from '@almodeer/i18n';
import type { WhatIfPlan, WhatIfResult } from '@almodeer/domain';
import { space } from '@almodeer/tokens';
import { useManagesProject } from '../money/data';
import { day } from '../plan/format';
import { useTheme } from '../theme/ThemeProvider';
import { Card, Divider, ErrorState, PageBack, PageHeader, PageSkeleton, Press, Text } from '../ui';
import { useCompare, whatIfErrorText } from './data';
import { amount, compareSentence } from './words';

type Column = { id: string | null; name: string; result: WhatIfResult };

function Lines({ column, plan }: { column: Column; plan: Pick<WhatIfPlan, 'money'> }) {
  const t = useTheme();
  const m = t.m.whatIf;
  const rows = m.compare.rows;
  const r = column.result;
  const d = (iso: string) => day(t.locale, iso, 'medium');
  const money = (minor: string) => amount(t.locale, plan, minor);
  const penalty = r.money.penalties.find((p) => p.anchor);
  const at = penalty ? (penalty.readings.likely ?? penalty.readings.earliest) : null;
  const late = r.milestones.filter((x) => (r.base === 'pace' ? (x.dates.likely ?? x.dates.earliest) : x.dates.earliest) > x.deadline).length;
  const lines: [string, string][] = [
    [rows.key, r.headline ? d(r.headline.date) : m.compare.none],
    [rows.milestonesLate, String(late)],
    [rows.commitmentsLate, pluralise(t.locale, m.phrases.commitments, r.commitments.late.length)],
    [rows.payments, r.money.payments.length === 0 ? m.compare.none : r.money.payments.map((p) => `${p.label}: ${d(p.on.earliest)}`).join(t.locale === 'ar' ? '؛ ' : '; ')],
    [rows.costs, r.money.costs.length === 0 ? m.compare.none : money(r.money.costs.reduce((n, c) => n + BigInt(c.amountMinor), 0n).toString())],
    [rows.penaltyFull, !penalty ? m.compare.penaltyNotAsked : at ? money(at.fullMinor) : m.compare.noPenalty],
    [rows.penaltyPart, !penalty ? m.compare.penaltyNotAsked : at ? money(at.partMinor) : m.compare.noPenalty],
  ];
  return (
    <View style={{ gap: space[2] }}>
      {lines.map(([label, value], i) => (
        <View key={label} style={{ gap: 2 }}>
          {i > 0 ? <Divider /> : null}
          <Text variant="caption" tone="muted">
            {label}
          </Text>
          <Text variant={i === 0 ? 'headline' : 'footnote'} weight={i === 0 ? '600' : undefined} tabular autoDirection>
            {value}
          </Text>
        </View>
      ))}
    </View>
  );
}

export default function CompareScreen() {
  const t = useTheme();
  const m = t.m.whatIf;
  const router = useRouter();
  const manages = useManagesProject();
  const { ids: raw } = useLocalSearchParams<{ ids?: string }>();
  const ids = (raw ?? '').split(',').filter(Boolean);
  const compare = useCompare(ids);
  const [at, setAt] = useState(0);
  const [width, setWidth] = useState(1);
  if (!manages) return <Redirect href={'/plan' as Href} />;
  const back = <PageBack label={m.back} onPress={() => router.push('/plan/what-if' as Href)} style={{ marginBottom: space[3] }} />;
  if (ids.length === 0) {
    return (
      <View>
        {back}
        <PageHeader title={m.compare.title} />
        <Text variant="body">{m.compare.tooFew}</Text>
      </View>
    );
  }
  if (compare.isPending) return <PageSkeleton rows={4} />;
  if (!compare.data) {
    return (
      <View>
        {back}
        <PageHeader title={m.compare.title} />
        <ErrorState message={whatIfErrorText(t, compare.error)} />
      </View>
    );
  }
  const c = compare.data;
  const columns: Column[] = [{ id: null, name: m.compare.planAsIs, result: c.planAsIs }, ...c.scenarios.map((s) => ({ id: s.scenario.id, name: s.scenario.name, result: s.result }))];
  const names = new Map(c.scenarios.map((s) => [s.scenario.id, s.scenario.name]));
  const sentence = compareSentence(m, t.locale, c.planAsIs.key.name, c.facts, names);
  const plan = { money: c.money };
  const phone = t.layout === 'phone';
  const card = (col: Column, w?: number) => (
    <Card key={col.id ?? 'plan'} padding={space[4]} style={w ? { width: w } : { flex: 1 }}>
      <View style={{ gap: space[3] }} testID="compare-column">
        {col.id ? (
          <Press role="link" aria-label={interpolate(m.compare.open, { name: col.name })} onPress={() => router.push(`/plan/what-if/${col.id}` as Href)}>
            <Text variant="headline" level={2} tone="link" autoDirection>
              {col.name}
            </Text>
          </Press>
        ) : (
          <Text variant="headline" level={2}>
            {col.name}
          </Text>
        )}
        <Lines column={col} plan={plan} />
      </View>
    </Card>
  );
  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => setAt(Math.round(Math.abs(e.nativeEvent.contentOffset.x) / Math.max(1, width)));
  return (
    <View>
      {back}
      <PageHeader title={m.compare.title} fact={m.compare.question} />
      {sentence ? (
        <Text variant={phone ? 'headline' : 'title2'} level={2} style={{ marginBottom: space[5] }} testID="compare-sentence" autoDirection>
          {sentence}
        </Text>
      ) : null}
      {phone ? (
        <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)} style={{ gap: space[2] }}>
          <Text variant="caption" tone="muted" aria-live="polite">
            {`${m.compare.swipe} · ${interpolate(m.compare.of, { n: at + 1, total: columns.length })}`}
          </Text>
          <ScrollView horizontal pagingEnabled showsHorizontalScrollIndicator={false} onScroll={onScroll} scrollEventThrottle={32}>
            {columns.map((col) => (
              <View key={col.id ?? 'plan'} style={{ width, paddingEnd: space[2] }}>
                {card(col, width - space[2])}
              </View>
            ))}
          </ScrollView>
        </View>
      ) : (
        <View style={{ flexDirection: 'row', gap: space[4], alignItems: 'stretch' }}>{columns.map((col) => card(col))}</View>
      )}
    </View>
  );
}
