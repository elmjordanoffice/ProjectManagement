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
import { decisionSentence, formatDate } from '@almodeer/i18n';
import { decisionCounts, decisionMarks, inDecisionFilter, type DecisionFilter } from '@almodeer/domain';
import { pluralise } from '@almodeer/i18n';
import { space } from '@almodeer/tokens';
import { useTheme } from '../theme/ThemeProvider';
import { Button, Card, EmptyState, Group, GroupRow, Status, Table, Text, type TableColumn } from '../ui';
import { ScalesIcon } from '../ui/icons';
import { DateLine } from '../visuals';
import type { DecisionItem, DecisionLog } from './data';
import { decisionLine, markLabel, optionLabel, questionOf } from './decisionWords';

export type DecisionsSpace = 'plan' | 'run';

/** Where a decision opens: its page in the space it was opened from; a client request's decision on its request's page. */
export function decisionHref(space: DecisionsSpace, d: Pick<DecisionItem, 'id' | 'changeRequestId'>): Href {
  if (d.changeRequestId) return `/plan/scope/changes/${d.changeRequestId}` as Href;
  return `/${space}/decisions/${d.id}` as Href;
}

export function DecisionsList({ log, shown, space: where, emptyText }: { log: DecisionLog; shown: readonly DecisionItem[]; space: DecisionsSpace; emptyText: string }) {
  const t = useTheme();
  const router = useRouter();
  const w = t.m.money.decisions;
  const [table, setTable] = useState(false);
  const all = log.decisions;
  const sentence = decisionSentence(t.locale, decisionCounts(all, log.today), all.length);
  const marks = decisionMarks(shown, log.today);
  const byId = new Map(all.map((d) => [d.id, d]));
  const day = (iso: string | null) => (iso ? formatDate(t.locale, iso, 'medium') : '');
  const columns: TableColumn<DecisionItem>[] = [
    { key: 'question', label: w.columns.question, flex: 3, cell: (d) => <Text variant="footnote" weight="600" autoDirection>{questionOf(t.locale, d)}</Text> },
    { key: 'kind', label: w.columns.kind, width: 110, cell: (d) => <Text variant="footnote">{w.kinds[d.kind]}</Text> },
    { key: 'raised', label: w.columns.raisedOn, width: 110, compare: (a, b) => a.raisedOn.localeCompare(b.raisedOn), cell: (d) => <Text variant="footnote" tabular>{day(d.raisedOn)}</Text> },
    { key: 'decideBy', label: w.columns.decideBy, width: 110, compare: (a, b) => (a.decideBy ?? '').localeCompare(b.decideBy ?? ''), cell: (d) => <Text variant="footnote" tabular tone={d.late ? 'danger' : 'primary'}>{day(d.decideBy)}</Text> },
    { key: 'status', label: w.columns.status, width: 100, cell: (d) => <Text variant="footnote">{w.statuses[d.status]}</Text> },
    { key: 'chosen', label: w.columns.chosen, flex: 2, cell: (d) => <Text variant="footnote">{d.chosen ? optionLabel(t.locale, d.chosen) : ''}</Text> },
    { key: 'reason', label: w.columns.reason, flex: 2, cell: (d) => <Text variant="footnote" autoDirection>{d.reason ?? ''}</Text> },
    { key: 'decided', label: w.columns.decided, width: 150, cell: (d) => <Text variant="footnote">{d.decidedOn ? `${d.decidedBy ?? ''} · ${day(d.decidedOn)}` : ''}</Text> },
    { key: 'lookBack', label: w.columns.lookBack, width: 110, cell: (d) => <Text variant="footnote" tabular>{day(d.lookBackOn)}</Text> },
    { key: 'outcome', label: w.columns.outcome, flex: 2, cell: (d) => <Text variant="footnote">{d.outcome ? `${w.outcomes[d.outcome]}${d.outcomeNote ? ` · ${d.outcomeNote}` : ''}` : ''}</Text> },
  ];
  return (
    <View style={{ gap: space[6] }}>
      <Card padding={t.layout === 'phone' ? space[4] : space[6]}>
        <View style={{ gap: space[3] }}>
          <Text variant="title2" level={2} testID="decisions-sentence">
            {sentence}
          </Text>
          {all.length > 0 ? (
            <DateLine
              today={log.today}
              title={sentence}
              summary={pluralise(t.locale, w.lineSummary, marks.length)}
              marks={marks.map((m) => ({ id: m.id, on: m.on, filled: m.decided, late: m.late, label: markLabel(t.m, t.locale, byId.get(m.id)!) }))}
              onOpen={(id) => router.push(decisionHref(where, byId.get(id)!))}
            />
          ) : null}
        </View>
      </Card>
      {shown.length === 0 ? (
        <EmptyState icon={ScalesIcon} title={emptyText} body={w.deputyNever} />
      ) : (
        <View style={{ gap: space[3] }}>
          <View style={{ flexDirection: 'row', justifyContent: 'flex-end' }}>
            <Button label={table ? w.plainList : w.fullTable} variant="quiet" onPress={() => setTable((v) => !v)} />
          </View>
          {table ? (
            <Card padding={space[2]}>
              <Table label={w.logTitle} columns={columns} groups={[{ key: 'all', rows: [...shown] }]} rowKey={(d) => d.id} onOpen={(d) => router.push(decisionHref(where, d))} />
            </Card>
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
        </View>
      )}
    </View>
  );
}

/** The decisions a filter of the log keeps. */
export function filtered(log: DecisionLog, filter: DecisionFilter | 'all'): DecisionItem[] {
  return filter === 'all' ? log.decisions : log.decisions.filter((d) => inDecisionFilter(d, filter, log.today));
}
