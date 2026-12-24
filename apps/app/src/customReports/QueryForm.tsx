/**
 * Choosing what a report counts, without Deputy (docs/reports-and-sponsor.md section 12.11, step 1): up to three things to
 * count, up to two ways to group them, the days it covers and what to keep to. Only what goes with everything chosen is
 * offered, so whatever is chosen can be made; the server checks it again before it runs.
 */
import { View } from 'react-native';
import { QUERY_LIMITS, type Dimension, type FilterName, type Measure, type Period, type ReportQueryDraft } from '@almodeer/domain';
import { Named, Ticks } from '../documents/FileFields';
import { Brought } from '../drafts/Brought';
import { useForm } from '../drafts/useDraft';
import { Acts, DayField, Go, Panel, PickField, useLook, Words } from '../kit';
import { enteredDay } from '../lib/dates';
import { dimensionName, dimensionsFor, filtersFor, measureAreas, measureName, namesOf, needsPeriod, periodText, valueLabel, type Catalogue } from './words';

const RELATIVE = ['this:week', 'this:month', 'this:quarter', 'this:year', 'last:week', 'last:month', 'last:quarter', 'last:year'] as const;
type PeriodChoice = (typeof RELATIVE)[number] | 'named' | 'range';
type Unit = 'week' | 'month' | 'quarter' | 'year';

interface Chosen {
  /** The report it was chosen over. */
  over: string;
  measures: Measure[];
  dimensions: Dimension[];
  filters: Partial<Record<FilterName, string[]>>;
  choice: PeriodChoice;
  from: string;
  to: string;
}

function choiceOf(period: Period | null): PeriodChoice {
  if (!period) return 'this:year';
  if (period.kind === 'relative') return `${period.which}:${period.unit}`;
  return period.kind === 'range' ? 'range' : 'named';
}

const flip = <T extends string>(list: readonly T[], value: T): T[] => (list.includes(value) ? list.filter((x) => x !== value) : [...list, value]);

export function QueryForm({ onClose, catalogue, initial, onRun }: { onClose: () => void; catalogue: Catalogue; /** What it starts from: Deputy's choice, or the report shown. */ initial: ReportQueryDraft | null; onRun: (draft: ReportQueryDraft) => void }) {
  const { locale, m } = useLook();
  const f = m.customReports.form;
  const w = { m, locale };
  const was = initial?.period ?? null;
  const range = was?.kind === 'range' ? was : null;
  const begun: Chosen = {
    over: JSON.stringify(initial),
    measures: (initial?.measures ?? []) as Measure[],
    dimensions: (initial?.dimensions ?? []) as Dimension[],
    filters: Object.fromEntries((initial?.filters ?? []).map((x) => [x.name, x.values])),
    choice: choiceOf(was),
    from: range?.from ?? '',
    to: range?.to ?? '',
  };
  // What was chosen over another report than the one it opens on now isn't put over this one.
  const form = useForm<Chosen>('reportQuery', null, begun, { brings: (chosen) => (chosen.over === begun.over ? chosen : begun) });
  const { measures, dimensions, filters, choice, from, to } = form.written;
  /** A month or a quarter that was asked for by name. */
  const named = was && was.kind !== 'relative' && was.kind !== 'range' ? was : null;

  const dated = needsPeriod(measures);
  const names = namesOf(catalogue);
  const first = enteredDay(from);
  const last = enteredDay(to);
  const inOrder = first.ok && last.ok && first.day <= last.day;
  const upper = (text: string) => (locale === 'en' ? text.charAt(0).toUpperCase() + text.slice(1) : text);

  const period = (): Period | null => {
    if (!dated) return null;
    if (choice === 'named') return named;
    if (choice === 'range') return first.ok && last.ok ? { kind: 'range', from: first.day, to: last.day } : null;
    const [which, unit] = choice.split(':') as ['this' | 'last', Unit];
    return { kind: 'relative', which, unit };
  };
  // What no longer goes with everything chosen is let go, so the form never holds what can't be made.
  const chooseMeasure = (id: Measure) => {
    const next = flip(measures, id);
    const groups = dimensionsFor(next);
    const kept = new Set(filtersFor(next, catalogue).map((x) => x.name));
    form.set({ measures: next, dimensions: dimensions.filter((x) => groups.includes(x)), filters: Object.fromEntries(Object.entries(filters).filter(([name]) => kept.has(name as FilterName))) });
  };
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
    form.letGo();
    onClose();
  };
  const full = measures.length >= QUERY_LIMITS.measures;
  const groups = dimensionsFor(measures);
  const keeps = filtersFor(measures, catalogue);

  return (
    <Panel
      open
      fills
      onClose={onClose}
      title={f.title}
      foot={
        <Acts>
          <Go notYet={!measures.length ? f.needsOne : dated && choice === 'range' && !inOrder ? f.needsDays : null} onPress={run}>
            {f.run}
          </Go>
        </Acts>
      }
    >
      <View style={{ gap: 32 }}>
        <Brought of={form} />
        {measureAreas(catalogue).map((area, i) => (
          <Named key={area.area} title={f.areas[area.area]} note={i ? undefined : f.measuresHint}>
            <Ticks label={f.areas[area.area]} of={area.measures.map((id) => ({ id, words: measureName(w, id), on: measures.includes(id), off: full && !measures.includes(id) }))} onFlip={(id) => chooseMeasure(id as Measure)} />
          </Named>
        ))}
        {groups.length ? (
          <Named title={f.groupBy} note={f.groupHint}>
            <Ticks
              label={f.groupBy}
              of={groups.map((id) => ({ id, words: upper(dimensionName(w, id)), on: dimensions.includes(id), off: dimensions.length >= QUERY_LIMITS.dimensions && !dimensions.includes(id) }))}
              onFlip={(id) => form.set({ dimensions: flip(dimensions, id as Dimension) })}
            />
          </Named>
        ) : null}
        {!measures.length ? null : dated ? (
          <View style={{ gap: 14 }}>
            <PickField
              label={f.period}
              groups={[
                RELATIVE.map((id) => {
                  const [which, unit] = id.split(':') as ['this' | 'last', Unit];
                  return { id: id as PeriodChoice, words: m.customReports.periods[which][unit] };
                }),
                [...(named ? [{ id: 'named' as const, words: periodText(w, named, null) }] : []), { id: 'range' as const, words: f.range }],
              ]}
              chosen={choice}
              onChoose={(next) => form.set({ choice: next })}
            />
            {choice === 'range' ? (
              <>
                <DayField label={f.from} value={from} onChange={(next) => form.set({ from: next })} />
                <DayField label={f.to} value={to} onChange={(next) => form.set({ to: next })} />
              </>
            ) : null}
          </View>
        ) : (
          <Words as="note" tone="mute">
            {f.undated}
          </Words>
        )}
        {keeps.map((x) => {
          const name = upper(dimensionName(w, x.name));
          const on = filters[x.name] ?? [];
          return (
            <Named key={x.name} title={`${f.keep}: ${dimensionName(w, x.name)}`}>
              <Ticks label={name} of={x.values.map((v) => ({ id: v, words: valueLabel(w, x.name, v, names), on: on.includes(v) }))} onFlip={(v) => form.set({ filters: { ...filters, [x.name]: flip(on, v) } })} />
            </Named>
          );
        })}
      </View>
    </Panel>
  );
}
