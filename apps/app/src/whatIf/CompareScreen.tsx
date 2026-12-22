/**
 * "Compare", /plan/what-if/compare?ids= (docs/foresight.md section 6.6): up to three scenarios with the
 * plan as it is, answered first in a sentence read if the rest goes to plan, then the key date of each
 * drawn against the contract date, then the same rows in the same order for each, grouped by the date
 * they are read at, with how far each scenario is from the plan as it is beside its figure. It never
 * ranks the options or picks one. On a desktop the options are columns of one table, so every row
 * lines up across them; on a tablet, two cards a row; on a phone, one card per option with the next
 * one peeking in, its place in dots and "Previous" and "Next" buttons beside the swipe. An applied
 * scenario reads as it was worked out when applied.
 */
import { useRef, useState, type ComponentRef } from 'react';
import { ScrollView, View, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native';
import { Redirect, useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { interpolate } from '@almodeer/i18n';
import { space } from '@almodeer/tokens';
import { useManagesProject } from '../money/data';
import { useTheme } from '../theme/ThemeProvider';
import { Card, Divider, ErrorState, IconButton, PageBack, PageHeader, Press, Text } from '../ui';
import { CaretLeftIcon, CaretRightIcon } from '../ui/icons';
import { KeyDates } from '../visuals/KeyDates';
import { appliedNote, compareGroups, type CompareCell, type CompareColumn, type CompareGroup } from './compare';
import { useCompare } from './data';
import { CompareSkeleton } from './Skeletons';
import { compareSentence } from './words';

/** A figure, red with its words when past the contract date, and how far it is from the plan as it is under it. */
function Cell({ cell, first }: { cell: CompareCell; first: boolean }) {
  return (
    <View style={{ gap: 2 }}>
      {cell.lines.map((line, i) => (
        <Text key={i} variant={first && i === 0 ? 'headline' : 'footnote'} weight={cell.late ? '600' : first ? '600' : undefined} tone={cell.late ? 'danger' : 'primary'} tabular autoDirection>
          {line}
        </Text>
      ))}
      {cell.lateWords ? (
        <Text variant="caption" tone="danger">
          {cell.lateWords}
        </Text>
      ) : null}
      {cell.diff ? (
        <Text variant="caption" tone="muted" tabular>
          {cell.diff}
        </Text>
      ) : null}
    </View>
  );
}

/** An option's name: a link to the scenario, or the plan as it is; with the line that says how it is read. */
function ColumnName({ col }: { col: CompareColumn }) {
  const t = useTheme();
  const router = useRouter();
  return (
    <View style={{ gap: 2 }}>
      {col.id ? (
        <Press role="link" aria-label={interpolate(t.m.whatIf.compare.open, { name: col.name })} onPress={() => router.push(`/plan/what-if/${col.id}` as Href)}>
          <Text variant="headline" level={2} tone="link" autoDirection>
            {col.name}
          </Text>
        </Press>
      ) : (
        <Text variant="headline" level={2}>
          {col.name}
        </Text>
      )}
      {col.note ? (
        <Text variant="caption" tone="muted">
          {col.note}
        </Text>
      ) : null}
    </View>
  );
}

/** One option's card: its name and every group's rows, in the same order as every other card. */
function OptionCard({ col, index, groups, width }: { col: CompareColumn; index: number; groups: CompareGroup[]; width?: number }) {
  return (
    <Card padding={space[4]} style={width ? { width } : { flex: 1 }}>
      <View style={{ gap: space[3] }} testID="compare-column">
        <ColumnName col={col} />
        {groups.map((g) => (
          <View key={g.key} style={{ gap: space[2] }}>
            <Text variant="footnote" weight="600" tone="muted">
              {g.title}
            </Text>
            {g.rows.map((row, i) => (
              <View key={row.key} style={{ gap: 2 }}>
                {i > 0 ? <Divider /> : null}
                <Text variant="caption" tone="muted" autoDirection>
                  {row.label}
                </Text>
                <Cell cell={row.cells[index]!} first={row.key === 'key'} />
              </View>
            ))}
          </View>
        ))}
      </View>
    </Card>
  );
}

/** On a desktop, one table: a row per figure, a column per option, so each row lines up across them. */
function Table({ columns, groups }: { columns: CompareColumn[]; groups: CompareGroup[] }) {
  const t = useTheme();
  const label = { width: 200, paddingEnd: space[3] };
  return (
    <Card padding={space[5]}>
      <View role="table" aria-label={t.m.whatIf.compare.title}>
        <View role="row" style={{ flexDirection: 'row', gap: space[4], paddingBottom: space[3] }}>
          <View role="cell" style={label} />
          {columns.map((col) => (
            <View key={col.id ?? 'plan'} role="columnheader" style={{ flex: 1 }} testID="compare-column">
              <ColumnName col={col} />
            </View>
          ))}
        </View>
        {groups.map((g) => (
          <View key={g.key} role="rowgroup">
            {/* The group's date basis, as a row of its own: a table's groups hold rows only. */}
            <View role="row" style={{ borderTopWidth: 1, borderTopColor: t.c.line, paddingTop: space[3], paddingBottom: space[1] }}>
              <View role="rowheader">
                <Text variant="footnote" weight="600" tone="muted">
                  {g.title}
                </Text>
              </View>
            </View>
            {g.rows.map((row) => (
              <View key={row.key} role="row" style={{ flexDirection: 'row', gap: space[4], paddingVertical: space[2], borderTopWidth: 0.5, borderTopColor: t.c.line }}>
                <View role="rowheader" style={label}>
                  <Text variant="footnote" tone="muted" autoDirection>
                    {row.label}
                  </Text>
                </View>
                {row.cells.map((c, i) => (
                  <View key={i} role="cell" style={{ flex: 1 }}>
                    <Cell cell={c} first={row.key === 'key'} />
                  </View>
                ))}
              </View>
            ))}
          </View>
        ))}
      </View>
    </Card>
  );
}

/** On a phone, one card per option, the next one peeking in, with dots and Previous and Next beside the swipe (WCAG 2.5.7). */
function Cards({ columns, groups }: { columns: CompareColumn[]; groups: CompareGroup[] }) {
  const t = useTheme();
  const c = t.m.whatIf.compare;
  const scroller = useRef<ComponentRef<typeof ScrollView>>(null);
  const [width, setWidth] = useState(0);
  const [at, setAt] = useState(0);
  const PEEK = 32;
  const card = Math.max(1, width - PEEK);
  const step = card + space[3];
  const go = (i: number) => {
    const next = Math.max(0, Math.min(columns.length - 1, i));
    setAt(next);
    // A row laid out right to left scrolls from its right-hand start, and the browser counts that offset below zero.
    scroller.current?.scrollTo({ x: (t.isRTL ? -1 : 1) * next * step, animated: !t.prefs.reduceMotion });
  };
  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const i = Math.round(Math.abs(e.nativeEvent.contentOffset.x) / Math.max(1, step));
    if (i !== at) setAt(Math.max(0, Math.min(columns.length - 1, i)));
  };
  return (
    <View style={{ gap: space[3] }} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[2] }}>
        <IconButton icon={CaretLeftIcon} directional label={c.previous} disabled={at === 0} onPress={() => go(at - 1)} />
        <View style={{ flex: 1, alignItems: 'center', gap: space[1] }}>
          <View style={{ flexDirection: 'row', gap: space[2] }} aria-hidden>
            {columns.map((col, i) => (
              <View key={col.id ?? 'plan'} style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: i === at ? t.c.ink : t.c.fill, borderWidth: i === at ? 0 : 1, borderColor: t.c.controlLine }} />
            ))}
          </View>
          <Text variant="caption" tone="muted" aria-live="polite" testID="compare-place">
            {interpolate(c.of, { n: at + 1, total: columns.length })}
          </Text>
        </View>
        <IconButton icon={CaretRightIcon} directional label={c.next} disabled={at === columns.length - 1} onPress={() => go(at + 1)} />
      </View>
      {width > 0 ? (
        <ScrollView
          ref={scroller}
          horizontal
          snapToInterval={step}
          decelerationRate="fast"
          showsHorizontalScrollIndicator={false}
          onScroll={onScroll}
          scrollEventThrottle={32}
          contentContainerStyle={{ gap: space[3] }}
        >
          {columns.map((col, i) => (
            <OptionCard key={col.id ?? 'plan'} col={col} index={i} groups={groups} width={card} />
          ))}
        </ScrollView>
      ) : null}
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
  if (compare.isPending) return <CompareSkeleton />;
  if (!compare.data) {
    return (
      <View testID="what-if-error">
        {back}
        <PageHeader title={m.compare.title} />
        <ErrorState message={m.errors.compare} notFound={t.m.whatIf.page.notFound} notAllowed={t.m.whatIf.errors.notAllowed} onRetry={() => void compare.refetch()} detail={compare.error?.message} />
      </View>
    );
  }
  const c = compare.data;
  const columns: CompareColumn[] = [
    { id: null, name: m.compare.planAsIs, note: m.compare.planAsIsNote, result: c.planAsIs },
    ...c.scenarios.map((s) => ({
      id: s.scenario.id,
      name: s.scenario.name,
      note: s.scenario.state === 'applied' && s.scenario.applied ? appliedNote(m, t.locale, s.scenario.applied.on) : null,
      result: s.result,
    })),
  ];
  const groups = compareGroups(m, t.locale, columns, { money: c.money });
  const key = c.planAsIs.key;
  const sentence = compareSentence(m, t.locale, key.name, c.scenarios.map((s) => ({ name: s.scenario.name, result: s.result })));
  const phone = t.layout === 'phone';
  const r = m.results;
  return (
    <View>
      {back}
      <PageHeader title={m.compare.title} fact={m.compare.question} />
      <View style={{ gap: space[5] }}>
        {sentence ? (
          <Text variant={phone ? 'headline' : 'title2'} level={2} testID="compare-sentence" autoDirection>
            {sentence}
          </Text>
        ) : null}
        <KeyDates
          rows={columns.map((col) => ({ id: col.id ?? 'plan', name: col.name, earliest: col.result.key.dates.earliest, likely: col.result.key.dates.likely }))}
          today={c.today}
          contract={key.contract ? { date: key.contract, source: key.source } : null}
          words={{ earliest: (date) => interpolate(r.earliest, { date }), likely: (date) => interpolate(r.likely, { date }), noLikely: r.noLikely, miss: m.visual.miss }}
          title={interpolate(m.compare.chart, { key: key.name ?? m.compare.rows.keyNoName })}
          summary={sentence ?? ''}
        />
        {t.layout === 'desktop' ? (
          <Table columns={columns} groups={groups} />
        ) : phone ? (
          <Cards columns={columns} groups={groups} />
        ) : (
          // A tablet: two cards a row, each with every row in the same order.
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space[4] }}>
            {columns.map((col, i) => (
              <View key={col.id ?? 'plan'} style={{ flexBasis: '45%', flexGrow: 1 }}>
                <OptionCard col={col} index={i} groups={groups} />
              </View>
            ))}
          </View>
        )}
      </View>
    </View>
  );
}
