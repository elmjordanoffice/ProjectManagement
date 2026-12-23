/**
 * The decision log (docs/spaces-and-registers.md sections 6.6 and 10): its sentence as the title of a
 * date line of "decide by" and look-back dates with today marked, then the plain list, each row
 * opening the decision's page, and the full table one tap away. Plan → Decisions and lessons shows
 * every decision the reader may read with its filters; Run → Decisions shows the open ones and those
 * to look back on as its two views. Only what the reader may read is drawn.
 */
import { useState } from 'react';
import { View } from 'react-native';
import { useRouter, type Href } from 'expo-router';
import { decisionSentence, formatDate, interpolate, pluralise } from '@almodeer/i18n';
import { decisionCounts, decisionMarks, inDecisionFilter, type DecisionFilter } from '@almodeer/domain';
import { space } from '@almodeer/tokens';
import { AnswerCard } from '../registers/Page';
import { FullTable, type FullColumn } from '../registers/FullTable';
import { useTheme } from '../theme/ThemeProvider';
import { EmptyState, Group, GroupRow, Status } from '../ui';
import { ScalesIcon } from '../ui/icons';
import { DateLine } from '../visuals';
import type { DecisionItem, DecisionLog } from './data';
import { decisionLine, markLabel, markShort, optionLabel, questionOf } from './decisionWords';

export type DecisionsSpace = 'plan' | 'run';

/** Where a decision opens: its page in the space it was opened from; a client request's decision on its request's page. */
export function decisionHref(space: DecisionsSpace, d: Pick<DecisionItem, 'id' | 'changeRequestId'>): Href {
  if (d.changeRequestId) return `/plan/scope/changes/${d.changeRequestId}` as Href;
  return `/${space}/decisions/${d.id}` as Href;
}

export function DecisionsList({ log, shown, space: where, emptyText, onExport }: { log: DecisionLog; shown: readonly DecisionItem[]; space: DecisionsSpace; emptyText: string; onExport: () => void }) {
  const t = useTheme();
  const router = useRouter();
  const w = t.m.money.decisions;
  const [table, setTable] = useState(false);
  const all = log.decisions;
  const counts = decisionCounts(all, log.today);
  const sentence = decisionSentence(t.locale, { open: counts.toMake, late: counts.late, lookBack: counts.toLookBack }, all.length);
  // The line draws every date the sentence counts, whichever view lists the decisions beneath it.
  const marks = decisionMarks(all, log.today);
  const byId = new Map(all.map((d) => [d.id, d]));
  const day = (iso: string | null) => (iso ? formatDate(t.locale, iso, 'medium') : '');
  const columns: FullColumn<DecisionItem>[] = [
    { key: 'question', label: w.columns.question, text: (d) => questionOf(t.locale, d) },
    { key: 'kind', label: w.columns.kind, text: (d) => w.kinds[d.kind], width: 110 },
    { key: 'raised', label: w.columns.raisedOn, text: (d) => day(d.raisedOn), compare: (a, b) => a.raisedOn.localeCompare(b.raisedOn), width: 110 },
    { key: 'decideBy', label: w.columns.decideBy, text: (d) => day(d.decideBy), compare: (a, b) => (a.decideBy ?? '').localeCompare(b.decideBy ?? ''), width: 110, late: (d) => d.late },
    { key: 'status', label: w.columns.status, text: (d) => w.statuses[d.status], width: 100 },
    { key: 'chosen', label: w.columns.chosen, text: (d) => (d.chosen ? optionLabel(t.locale, d.chosen) : '') },
    { key: 'reason', label: w.columns.reason, text: (d) => d.reason ?? '' },
    { key: 'decided', label: w.columns.decided, text: (d) => (d.decidedOn ? `${d.decidedBy ?? ''} · ${day(d.decidedOn)}` : ''), width: 150 },
    { key: 'lookBack', label: w.columns.lookBack, text: (d) => day(d.lookBackOn), width: 110 },
    { key: 'outcome', label: w.columns.outcome, text: (d) => (d.outcome ? `${w.outcomes[d.outcome]}${d.outcomeNote ? ` · ${d.outcomeNote}` : ''}` : '') },
  ];
  return (
    <View style={{ gap: space[4] }}>
      <AnswerCard sentence={sentence} sentenceTestID="decisions-sentence" onTable={shown.length > 0 ? () => setTable(true) : undefined} onExport={all.length > 0 ? onExport : undefined}>
        {all.length > 0 ? (
          <DateLine
            today={log.today}
            title={sentence}
            summary={pluralise(t.locale, w.lineSummary, marks.length)}
            marks={marks.map((m) => ({ id: m.id, on: m.on, filled: m.decided, late: m.late, label: markLabel(t.m, t.locale, byId.get(m.id)!), short: markShort(t.locale, byId.get(m.id)!) }))}
            onOpen={(id) => router.push(decisionHref(where, byId.get(id)!))}
          />
        ) : null}
      </AnswerCard>
      {shown.length === 0 ? (
        <EmptyState icon={ScalesIcon} title={emptyText} body={w.deputyNever} />
      ) : (
        <Group label={w.logTitle}>
          {shown.map((d) => (
            <GroupRow
              key={d.id}
              title={questionOf(t.locale, d)}
              subtitle={decisionLine(t.m, t.locale, d)}
              trailing={d.late ? <Status tone="red" label={w.late} /> : d.toLookBack ? <Status tone="ink" label={w.filters.lookback} /> : undefined}
              description={d.late ? w.late : d.toLookBack ? w.filters.lookback : undefined}
              href={decisionHref(where, d) as string}
            />
          ))}
        </Group>
      )}
      <FullTable
        open={table}
        onClose={() => setTable(false)}
        title={interpolate(t.m.registerPages.fullTableOf, { name: w.logTitle })}
        columns={columns}
        rows={[...shown]}
        rowKey={(d) => d.id}
        onRow={(d) => (setTable(false), router.push(decisionHref(where, d)))}
      />
    </View>
  );
}

/** The decisions a filter of the log keeps. */
export function filtered(log: DecisionLog, filter: DecisionFilter | 'all'): DecisionItem[] {
  return filter === 'all' ? log.decisions : log.decisions.filter((d) => inDecisionFilter(d, filter, log.today));
}
