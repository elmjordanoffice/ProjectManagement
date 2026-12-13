/**
 * Choosing what a custom report counts, without Deputy (docs/reports-and-sponsor.md section 12.11,
 * step 1): up to three measures, up to two groupings, the filters and the period, from the fixed
 * catalogue. Only what every chosen measure accepts is offered, so the form builds a report the
 * catalogue takes; the server validates it again before it runs.
 */
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { QUERY_LIMITS, isIsoDate, type Dimension, type FilterName, type Measure, type Period, type ReportQueryDraft } from '@almodeer/domain';
import { space } from '@almodeer/tokens';
import { parseDay } from '../lib/dates';
import { useTheme } from '../theme/ThemeProvider';
import { Button, DateField, Sheet, Text } from '../ui';
import { Chips } from './Chips';
import { dimensionName, dimensionsFor, filtersFor, measureAreas, measureName, needsPeriod, periodText, valueLabel, type Catalogue } from './words';

const upperFirst = (locale: string, text: string) => (locale === 'en' ? text.charAt(0).toUpperCase() + text.slice(1) : text);

const RELATIVE = ['this:week', 'this:month', 'this:quarter', 'this:year', 'last:week', 'last:month', 'last:quarter', 'last:year'] as const;
type PeriodChoice = (typeof RELATIVE)[number] | 'named' | 'range';

function choiceOf(period: Period | null): PeriodChoice {
  if (!period) return 'this:year';
  if (period.kind === 'relative') return `${period.which}:${period.unit}`;
  return period.kind === 'range' ? 'range' : 'named';
}

export function QueryForm({
  open,
  onClose,
  catalogue,
  initial,
  onRun,
}: {
  open: boolean;
  onClose: () => void;
  catalogue: Catalogue;
  /** The description to start from: Deputy's answer, or the one shown. */
  initial: ReportQueryDraft | null;
  onRun: (draft: ReportQueryDraft) => void;
}) {
  const t = useTheme();
  const f = t.m.customReports.form;
  const w = { m: t.m, locale: t.locale };
  const [measures, setMeasures] = useState<Measure[]>([]);
  const [dimensions, setDimensions] = useState<Dimension[]>([]);
  const [filters, setFilters] = useState<Partial<Record<FilterName, string[]>>>({});
  const [choice, setChoice] = useState<PeriodChoice>('this:year');
  const [named, setNamed] = useState<Period | null>(null);
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');

  // Each time it opens, it starts from the description shown.
  useEffect(() => {
    if (!open) return;
    setMeasures((initial?.measures ?? []) as Measure[]);
    setDimensions((initial?.dimensions ?? []) as Dimension[]);
    setFilters(Object.fromEntries((initial?.filters ?? []).map((x) => [x.name, x.values])));
    setChoice(choiceOf(initial?.period ?? null));
    setNamed(initial?.period && initial.period.kind !== 'relative' && initial.period.kind !== 'range' ? initial.period : null);
    setFrom(initial?.period?.kind === 'range' ? initial.period.from : '');
    setTo(initial?.period?.kind === 'range' ? initial.period.to : '');
  }, [open, initial]);

  const offeredDimensions = dimensionsFor(measures);
  const offeredFilters = filtersFor(measures, catalogue);
  const dated = needsPeriod(measures);
  const names = Object.fromEntries([...catalogue.parties, ...catalogue.phases, ...catalogue.budgetLines].map((x) => [x.id, x.name]));
  const fromDay = parseDay(from);
  const toDay = parseDay(to);
  const rangeOk = choice !== 'range' || (!!fromDay && !!toDay && isIsoDate(fromDay) && isIsoDate(toDay) && fromDay <= toDay);

  const period = (): Period | null => {
    if (!dated) return null;
    if (choice === 'named') return named;
    if (choice === 'range') return fromDay && toDay ? { kind: 'range', from: fromDay, to: toDay } : null;
    const [which, unit] = choice.split(':') as ['this' | 'last', 'week' | 'month' | 'quarter' | 'year'];
    return { kind: 'relative', which, unit };
  };

  const toggleMeasure = (m: Measure) => {
    const next = measures.includes(m) ? measures.filter((x) => x !== m) : [...measures, m];
    setMeasures(next);
    // What the new set no longer accepts goes, so the form never holds a pair the catalogue refuses.
    const still = dimensionsFor(next);
    setDimensions((d) => d.filter((x) => still.includes(x)));
    const kept = new Set(filtersFor(next, catalogue).map((x) => x.name));
    setFilters((was) => Object.fromEntries(Object.entries(was).filter(([name]) => kept.has(name as FilterName))));
  };
  const toggleIn = <T extends string>(list: readonly T[], value: T): T[] => (list.includes(value) ? list.filter((x) => x !== value) : [...list, value]);

  const run = () => {
    onRun({
      measures,
      dimensions,
      filters: Object.entries(filters)
        .filter(([, values]) => values && values.length > 0)
        .map(([name, values]) => ({ name, values: values! })),
      period: period(),
      sort: null,
    });
    onClose();
  };

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={f.title}
      detent="full"
      footer={<Button label={f.run} variant="primary" block={t.layout === 'phone'} disabled={measures.length === 0 || !rangeOk} onPress={run} />}
    >
      <View style={{ gap: space[5] }}>
        <View style={{ gap: space[4] }}>
          <Text variant="headline" level={3}>
            {f.measures}
          </Text>
          {measureAreas(catalogue).map((a) => (
            <Chips
              key={a.area}
              label={f.areas[a.area]}
              hint={a.area === 'schedule' ? f.measuresHint : undefined}
              chips={a.measures.map((m) => ({ value: m, label: measureName(w, m), disabled: measures.length >= QUERY_LIMITS.measures }))}
              chosen={measures}
              onToggle={toggleMeasure}
            />
          ))}
        </View>
        {offeredDimensions.length > 0 ? (
          <Chips
            label={f.groupBy}
            hint={f.groupHint}
            chips={offeredDimensions.map((d) => ({ value: d, label: upperFirst(t.locale, dimensionName(w, d)), disabled: dimensions.length >= QUERY_LIMITS.dimensions }))}
            chosen={dimensions}
            onToggle={(d) => setDimensions((was) => toggleIn(was, d))}
          />
        ) : null}
        {measures.length > 0 ? (
          dated ? (
            <View style={{ gap: space[3] }}>
              <Chips
                label={f.period}
                single
                chips={[
                  ...RELATIVE.map((r) => {
                    const [which, unit] = r.split(':') as ['this' | 'last', 'week' | 'month' | 'quarter' | 'year'];
                    return { value: r as PeriodChoice, label: t.m.customReports.periods[which][unit] };
                  }),
                  ...(named ? [{ value: 'named' as PeriodChoice, label: periodText(w, named, null) }] : []),
                  { value: 'range' as PeriodChoice, label: f.range },
                ]}
                chosen={[choice]}
                onToggle={setChoice}
              />
              {choice === 'range' ? (
                <View style={{ flexDirection: t.layout === 'phone' ? 'column' : 'row', gap: space[3] }}>
                  <View style={{ flex: 1 }}>
                    <DateField label={f.from} value={from} onChangeText={setFrom} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <DateField label={f.to} value={to} onChangeText={setTo} />
                  </View>
                </View>
              ) : null}
            </View>
          ) : (
            <Text variant="footnote" tone="muted">
              {f.undated}
            </Text>
          )
        ) : null}
        {offeredFilters.length > 0 ? (
          <View style={{ gap: space[4] }}>
            <Text variant="headline" level={3}>
              {f.keep}
            </Text>
            {offeredFilters.map((x) => (
              <Chips
                key={x.name}
                label={upperFirst(t.locale, dimensionName(w, x.name))}
                chips={x.values.map((v) => ({ value: v, label: valueLabel(w, x.name, v, names) }))}
                chosen={filters[x.name] ?? []}
                onToggle={(v) => setFilters((was) => ({ ...was, [x.name]: toggleIn(was[x.name] ?? [], v) }))}
              />
            ))}
          </View>
        ) : null}
      </View>
    </Sheet>
  );
}
