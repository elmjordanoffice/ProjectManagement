/**
 * A benefit's page, /plan/scope/benefits/[id] (docs/closure-and-portfolio.md sections 3.2 and 5.6): it
 * answers "Is it landing?" first, in the benefit's sentence; then its values over time, what they show
 * where the sentence does not already say it, and for its owner and the managers "Record a value" while
 * a period that has ended holds none, or else when the next can be recorded, and "Correct a value"; how
 * it is measured, each field with who set it and when, said once for the fields set together; the
 * verdict and its reason; and the history of values, corrections, imports, withdrawals and verdicts,
 * newest first. A realised, not realised or stopped benefit asks for no value until it is measured again
 * (section 5.5). On an archived project values and verdicts are still recorded, and how it is measured
 * stays as it was. Read as the benefit is read: anyone else reads the refusal, with who reads a benefit.
 */
import { useState } from 'react';
import { View } from 'react-native';
import { useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { MEASURE_FIELDS, notRealisedFirst, type BenefitVerdictKey } from '@almodeer/domain';
import { benefitPeriod, detailLine, formatDate, interpolate, measureFromWords, pluralise } from '@almodeer/i18n';
import { space } from '@almodeer/tokens';
import { errorCode } from '../lib/trpc';
import { useTheme } from '../theme/ThemeProvider';
import { Button, Card, EmptyState, ErrorState, Group, GroupRow, PageBack, PageHeader, Skeleton, Tag, Text } from '../ui';
import { CaretDownIcon, CaretUpIcon, LockSimpleIcon } from '../ui/icons';
import { ShowAsList, useShowAsList } from '../ui/ShowAsList';
import { VisualCard } from '../overview/TodayVisuals';
import { useBenefit, type BenefitHistory, type BenefitPage } from './data';
import { MeasureSheet, RecordSheet, recordOffer, VerdictSheet } from './Sheets';
import { ValuesChart } from './ValuesChart';
import { periodOf, sentenceOf, stateLine, stateWord, valueOf, valueWithUnit } from './words';

/** The chart's skeleton, shaped like it, while the page loads. */
function Loading() {
  return (
    <View style={{ gap: space[4] }} testID="benefit-loading">
      <Skeleton width="40%" height={14} />
      <Skeleton width="80%" height={28} />
      <Skeleton height={160} />
      <Skeleton height={120} />
    </View>
  );
}

function MeasureCard({ page, onSet }: { page: BenefitPage; onSet: () => void }) {
  const t = useTheme();
  const w = { m: t.m, locale: t.locale };
  const m = t.m.benefits.measure;
  const b = page.benefit;
  const set = new Map(page.measureSet.map((s) => [s.field, s]));
  const shown = (f: (typeof MEASURE_FIELDS)[number]): string | null => {
    const v = b.measure[f];
    if (v === undefined) return null;
    switch (f) {
      case 'better':
        return m.better[v as 'up' | 'down'];
      case 'decimals':
        return m.decimals[String(v) as '0' | '1' | '2'];
      case 'targetValue':
        return valueWithUnit(w, b, v as number);
      case 'every':
        return m.every[v as 'month' | 'quarter' | 'recorded'];
      case 'measureFrom':
        return b.start ? measureFromWords(t.locale, b.start) : null;
      default:
        return String(v);
    }
  };
  const rows = MEASURE_FIELDS.flatMap((f) => {
    const value = shown(f);
    return value === null ? [] : [{ f, value, set: set.get(f) ?? null }];
  });
  // Who set the fields and when, said once for the fields set together: the day and person most of them share. A field set
  // on another day, or by someone else, reads its own under it.
  const by = (s: { on: string; by: string | null }) => `${s.on} ${s.by ?? ''}`;
  const together = new Map<string, number>();
  for (const r of rows) if (r.set) together.set(by(r.set), (together.get(by(r.set)) ?? 0) + 1);
  const most = [...together.entries()].sort((x, y) => y[1] - x[1])[0]?.[0] ?? null;
  const shared = rows.find((r) => r.set && by(r.set) === most)?.set ?? null;
  const own = (s: { on: string; by: string | null } | null) => (s && by(s) !== most ? interpolate(m.setOn, { date: formatDate(t.locale, s.on, 'long'), name: s.by ?? '' }) : null);
  const sharedLine = shared
    ? interpolate(rows.length === 1 ? m.setOn : rows.every((r) => r.set && by(r.set) === most) ? m.setOnEach : m.setOnRest, { date: formatDate(t.locale, shared.on, 'long'), name: shared.by ?? '' })
    : null;
  const archived = page.archivedOn !== null;
  return (
    <Card padding={space[5]}>
      <View style={{ gap: space[3] }} testID="benefit-measure">
        <Text variant="headline" level={2}>
          {m.title}
        </Text>
        {rows.length === 0 ? (
          <Text variant="body" tone="muted">
            {m.notSet}
          </Text>
        ) : (
          <Group label={m.title}>
            {rows.map((r) => (
              <GroupRow key={r.f} title={`${m.fields[r.f]}: ${r.value}`} subtitle={own(r.set)} subtitleLines={1} />
            ))}
          </Group>
        )}
        {sharedLine ? (
          <Text variant="footnote" tone="muted" testID="benefit-measure-set">
            {sharedLine}
          </Text>
        ) : null}
        {page.manages && !archived ? (
          <View style={{ alignItems: 'flex-start' }}>
            <Button label={rows.length === 0 ? m.set : m.change} variant="secondary" onPress={onSet} />
          </View>
        ) : null}
        {archived ? (
          <Text variant="footnote" tone="muted">
            {m.frozen}
          </Text>
        ) : null}
      </View>
    </Card>
  );
}

function VerdictCard({ page, onVerdict }: { page: BenefitPage; onVerdict: (v: BenefitVerdictKey) => void }) {
  const t = useTheme();
  const v = t.m.benefits.verdict;
  const b = page.benefit;
  const first = notRealisedFirst({ measure: b.measure, targetDate: b.targetDate, startedOn: b.startedOn, values: [], verdict: b.verdict }, page.today) && b.reading.key !== 'met';
  const offered = [...page.offered].sort((x, y) => (first ? (x === 'not_realised' ? -1 : y === 'not_realised' ? 1 : 0) : 0));
  return (
    <Card padding={space[5]}>
      <View style={{ gap: space[3] }} testID="benefit-verdict">
        <Text variant="headline" level={2}>
          {v.title}
        </Text>
        {b.verdict ? (
          <View style={{ gap: space[1] }}>
            <Text variant="body" weight="600">
              {interpolate(v.lines[b.verdict.verdict], { date: formatDate(t.locale, b.verdict.on, 'long'), name: page.verdictBy ?? '' })}
            </Text>
            {b.verdict.reason ? (
              <Text variant="body" tone="muted" autoDirection>
                {b.verdict.reason}
              </Text>
            ) : null}
          </View>
        ) : (
          <Text variant="body" tone="muted">
            {v.none}
          </Text>
        )}
        {offered.length > 0 ? (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space[2] }}>
            {offered.map((k) => (
              <Button key={k} label={v[k]} variant="secondary" size="small" onPress={() => onVerdict(k)} />
            ))}
          </View>
        ) : null}
      </View>
    </Card>
  );
}

function historyLine(t: ReturnType<typeof useTheme>, page: BenefitPage, h: BenefitHistory): { title: string; lines: string[]; struck: boolean } {
  const w = { m: t.m, locale: t.locale };
  const hs = t.m.benefits.history;
  const b = page.benefit;
  const day = (d: string) => formatDate(t.locale, d, 'long');
  if (h.type === 'verdict') {
    const facts = h.facts.value && h.facts.for ? interpolate(hs.value, { value: valueWithUnit(w, b, h.facts.value), period: periodOf(w, b, h.facts.for) }) : null;
    return { title: interpolate(t.m.benefits.verdict.lines[h.verdict], { date: day(h.on), name: h.by ?? '' }), lines: [h.reason, facts].filter((x): x is string => !!x), struck: false };
  }
  const title = interpolate(h.kind === 'starting' ? hs.starting : hs.value, { value: valueWithUnit(w, b, h.value), period: periodOf(w, b, h.for) });
  return {
    title,
    lines: [
      interpolate(h.source === 'import' ? hs.imported : hs.recorded, { date: day(h.on), name: h.by ?? '' }),
      h.replaces && h.reason ? interpolate(hs.corrects, { value: h.replaces.value ? valueOf(w, b, h.replaces.value) : '–', reason: h.reason }) : null,
      h.fromWords ? interpolate(hs.from, { from: h.fromWords }) : null,
      h.document ? interpolate(hs.from, { from: h.document }) : null,
      h.fileName ? interpolate(hs.file, { file: h.fileName }) : null,
      h.note,
      h.withdrawn ? interpolate(hs.withdrawn, { date: day(h.withdrawn.on), name: h.withdrawn.by ?? '' }) : null,
    ].filter((x): x is string => !!x),
    struck: h.replaced || h.withdrawn !== null,
  };
}

function HistoryCard({ page }: { page: BenefitPage }) {
  const t = useTheme();
  const hs = t.m.benefits.history;
  return (
    <Card padding={space[5]}>
      <View style={{ gap: space[3] }} testID="benefit-history">
        <Text variant="headline" level={2}>
          {hs.title}
        </Text>
        {page.history.length === 0 ? (
          <Text variant="body" tone="muted">
            {hs.empty}
          </Text>
        ) : (
          <View role="list" style={{ gap: space[3] }}>
            {page.history.map((h) => {
              const l = historyLine(t, page, h);
              return (
                <View key={h.id} role="listitem" style={{ gap: 2 }}>
                  <View style={{ flexDirection: 'row', gap: space[2], alignItems: 'center', flexWrap: 'wrap' }}>
                    <Text variant="body" weight="600" tabular style={l.struck ? { textDecorationLine: 'line-through' } : undefined}>
                      {l.title}
                    </Text>
                    {h.type === 'value' && h.withdrawn ? <Tag label={hs.withdrawnTag} outline /> : h.type === 'value' && h.replaced ? <Tag label={hs.corrected} outline /> : null}
                  </View>
                  {l.lines.map((line, i) => (
                    <Text key={i} variant="footnote" tone="muted" autoDirection>
                      {line}
                    </Text>
                  ))}
                </View>
              );
            })}
          </View>
        )}
      </View>
    </Card>
  );
}

export default function BenefitScreen() {
  const t = useTheme();
  const w = { m: t.m, locale: t.locale };
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const page = useBenefit(id ?? null);
  const list = useShowAsList();
  const [recording, setRecording] = useState<'record' | 'correct' | null>(null);
  const [measuring, setMeasuring] = useState(false);
  const [verdict, setVerdict] = useState<BenefitVerdictKey | null>(null);
  // The answer, the visual and at most three blocks; the measure's words as written and the history under "Show more".
  const [more, setMore] = useState(false);
  const bp = t.m.benefits.page;
  const c = t.m.benefits.chart;
  const back = <PageBack label={bp.back} onPress={() => router.push('/plan/scope?view=benefits' as Href)} style={{ marginBottom: space[3] }} />;
  if (page.isPending) {
    return (
      <View>
        {back}
        <Loading />
      </View>
    );
  }
  if (!page.data) {
    return (
      <View>
        {back}
        {errorCode(page.error) === 'notFound' || errorCode(page.error) === 'NOT_FOUND' ? (
          // The refusal is the page's title, with who reads a benefit under it.
          <View testID="benefit-refused">
            <EmptyState icon={LockSimpleIcon} title={bp.notFound} body={bp.refusedBody} />
          </View>
        ) : (
          <ErrorState message={bp.loadError} onRetry={() => void page.refetch()} detail={page.error?.message} />
        )}
      </View>
    );
  }
  const p = page.data;
  const b = p.benefit;
  const line = stateLine(w, b);
  const drawn = b.startedOn !== null && b.measureReady && (b.measured.length > 0 || b.baseline !== null);
  // Short of its target, what the values show is the sentence again ("Down from 4,200 to 2,350…"), so it is said once, above.
  const said = b.state === 'short';
  // A verdict that closes the benefit asks for no value until it is measured again (section 5.5).
  const closed = b.verdict !== null && b.verdict.verdict !== 'measuring';
  const offer = b.canRecord && b.measureReady && !closed ? recordOffer(b, p.today) : null;
  const summary = b.latest ? pluralise(t.locale, c.summary, b.measured.length, { latest: valueWithUnit(w, b, b.latest.value), period: periodOf(w, b, b.latest.for) }) : c.summaryNone;
  return (
    <View>
      {back}
      <PageHeader fact={detailLine(t.locale, [b.label, stateWord(w, b), b.owner ? interpolate(bp.owner, { name: b.owner.name }) : bp.noOwner])} title={b.title} />
      <View style={{ gap: space[5] }}>
        <VisualCard title={sentenceOf(w, b)} testID="benefit-answer">
          <View style={{ gap: space[3] }}>
            {b.measure.better ? (
              <Text variant="footnote" tone="muted">
                {b.measure.better === 'down' ? t.m.benefits.lowerBetter : t.m.benefits.higherBetter}
              </Text>
            ) : null}
            {drawn ? <ShowAsList list={list} toList={t.m.benefits.progress.showList} toVisual={t.m.benefits.progress.showVisual} /> : null}
            {drawn && !list ? <ValuesChart b={b} today={p.today} title={line} summary={summary} /> : null}
            {drawn && list ? (
              <Group label={c.title}>
                {[...b.measured].reverse().map((v) => (
                  <GroupRow key={v.id} title={interpolate(c.value, { value: valueWithUnit(w, b, v.value), period: periodOf(w, b, v.for) })} />
                ))}
                {b.baseline ? <GroupRow title={interpolate(c.before, { value: valueWithUnit(w, b, b.baseline.value) })} subtitle={periodOf(w, b, b.baseline.for)} /> : null}
              </Group>
            ) : null}
            {said ? null : (
              <Text variant="body" tone={b.state === 'missed' ? 'danger' : undefined} testID="benefit-state">
                {line}
              </Text>
            )}
            {/* Go-live done with no day recorded: no day is made up, and a manager sets one (review finding 4). */}
            {p.manages && p.archivedOn === null && b.startedOn === null && b.start && b.start.kind !== 'date' && b.start.undated ? (
              <View style={{ alignItems: 'flex-start' }}>
                <Button label={t.m.benefits.lines.startOnDate} variant="secondary" onPress={() => setMeasuring(true)} testID="benefit-start-on-date" />
              </View>
            ) : null}
            {/* A value is recorded once how often the benefit is measured is set, since the period it is for is read from it. */}
            {offer?.allHeld ? (
              <Text variant="body" tone="muted" testID="benefit-all-held">
                {interpolate(t.m.benefits.record.allHeld[offer.allHeld.every], { period: benefitPeriod(t.locale, offer.allHeld.every, offer.allHeld.period), date: formatDate(t.locale, offer.allHeld.from, 'long') })}
              </Text>
            ) : null}
            {offer && (offer.record || offer.correct) ? (
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space[2] }}>
                {offer.record ? <Button label={t.m.benefits.record.title} variant="primary" onPress={() => setRecording('record')} /> : null}
                {offer.correct ? <Button label={t.m.benefits.record.correctOne} variant="secondary" onPress={() => setRecording('correct')} /> : null}
              </View>
            ) : null}
          </View>
        </VisualCard>
        <VerdictCard page={p} onVerdict={setVerdict} />
        <MeasureCard page={p} onSet={() => setMeasuring(true)} />
        <View style={{ alignItems: 'flex-start' }}>
          <Button label={more ? t.m.todayScreen.showLess : t.m.todayScreen.showMore} variant="quiet" icon={more ? CaretUpIcon : CaretDownIcon} iconEnd aria-expanded={more} onPress={() => setMore(!more)} testID="benefit-show-more" />
        </View>
        {more && (b.words.measure || b.words.target || b.words.startingValue || b.targetDate) ? (
          <Card padding={space[5]}>
            <Group label={bp.asWritten} title={bp.asWritten}>
              {b.words.measure ? <GroupRow title={bp.measureWords} subtitle={b.words.measure} subtitleAuto /> : null}
              {b.words.startingValue ? <GroupRow title={bp.startingWords} subtitle={b.words.startingValue} subtitleAuto /> : null}
              {b.words.target ? <GroupRow title={bp.targetWords} subtitle={b.words.target} subtitleAuto /> : null}
              {b.targetDate ? <GroupRow title={bp.targetDate} subtitle={formatDate(t.locale, b.targetDate, 'long')} /> : null}
            </Group>
          </Card>
        ) : null}
        {more ? <HistoryCard page={p} /> : null}
      </View>
      {recording ? <RecordSheet benefitId={b.id} mode={recording} onClose={() => setRecording(null)} /> : null}
      {measuring ? <MeasureSheet page={p} onClose={() => setMeasuring(false)} /> : null}
      {verdict ? <VerdictSheet b={b} verdict={verdict} onClose={() => setVerdict(null)} /> : null}
    </View>
  );
}
