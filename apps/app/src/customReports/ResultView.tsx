/**
 * A custom report's result (docs/reports-and-sponsor.md section 12.11, step 5): its title states the
 * answer, its line says what it counts, then one visual from the shared set (sorted bars for one
 * grouping, bars in time order for a week, month or quarter) with each value labelled on its bar,
 * and the table beneath. Every figure opens the items behind it. A history question lists the
 * documents sent, reports first, each with who it went to. A refusal says why in code's words under
 * "This report cannot be made"; an empty result says "Nothing to show for this period."
 */
import { useState } from 'react';
import { View } from 'react-native';
import { useRouter, type Href } from 'expo-router';
import { REPORT_KINDS, type Measure, type ReportItem, type ReportQueryDraft } from '@almodeer/domain';
import { customReportWords, interpolate, refusalLines, type RefusalForWords } from '@almodeer/i18n';
import { space } from '@almodeer/tokens';
import { VisualCard } from '../overview/TodayVisuals';
import { useTaskSheet } from '../plan/TaskSheet';
import { registerHref } from '../registers/registerHref';
import { useTheme } from '../theme/ThemeProvider';
import { Button, Card, Group, GroupRow, Sheet, Table, Tag, Text, useTableRoom, type TableColumn } from '../ui';
import { PartsBars } from '../visuals';
import { answerSentence, barsOf, cellText, describeQuery, documentGroups, measureName, rowLabel, type DocumentLine, type RunOutcome, type RunResult } from './words';

type Row = RunResult['result']['rows'][number] & { id: string };

/** "This report cannot be made", with code's reasons, and a way to change what it counts. */
export function RefusalCard({ refusals, outdated, onChange }: { refusals: RefusalForWords[]; outdated: boolean; onChange?: () => void }) {
  const t = useTheme();
  const words = customReportWords(t.locale);
  const lines = outdated ? [t.m.customReports.result.cannotRun] : refusalLines(t.locale, refusals);
  return (
    <Card padding={t.layout === 'phone' ? space[5] : space[6]}>
      <View style={{ gap: space[3] }} testID="custom-refusal">
        <Text variant="headline" level={2}>
          {words.cannotBeMade}
        </Text>
        {lines.map((line) => (
          <Text key={line} variant="body">
            {line}
          </Text>
        ))}
        {onChange ? (
          <View style={{ alignItems: 'flex-start' }}>
            <Button label={t.m.customReports.form.change} size="small" onPress={onChange} />
          </View>
        ) : null}
      </View>
    </Card>
  );
}

export function ResultView({ outcome, query, onChange }: { outcome: RunOutcome; query: ReportQueryDraft; onChange?: () => void }) {
  if (!outcome.ok) return <RefusalCard refusals={outcome.refusals as RefusalForWords[]} outdated={outcome.outdated} onChange={onChange} />;
  return <Shown run={outcome} query={query} onChange={onChange} />;
}

function Shown({ run, query, onChange }: { run: RunResult; query: ReportQueryDraft; onChange?: () => void }) {
  const t = useTheme();
  const r = t.m.customReports.result;
  const w = { m: t.m, locale: t.locale };
  const room = useTableRoom(720);
  const [opened, setOpened] = useState<Row | null>(null);
  const title = answerSentence(w, run);
  const note = describeQuery(w, query, run.names, run.result.period);
  const bars = barsOf(w, run);
  const documents = documentGroups(w, run);
  const shown = run.result.measures.map((m, i) => ({ ...m, i })).filter((m) => !m.withheld);
  const withheld = run.result.measures.filter((m) => m.withheld).map((m) => measureName(w, m.measure));
  const rows: Row[] = run.result.rows.map((row) => ({ ...row, id: row.keys.join('|') || 'all' }));
  const grouped = run.result.dimensions.length > 0;
  const nothing = run.result.empty || shown.length === 0;

  const columns: TableColumn<Row>[] = [
    ...(grouped ? [{ key: 'group', label: run.result.dimensions.map((d) => upper(t.locale, t.m.reporting.custom.dimensions[d])).join(' · '), flex: 2, cell: (row: Row) => <Text variant="body" autoDirection>{rowLabel(w, run, row.keys)}</Text> }] : []),
    ...shown.map((m) => ({
      key: m.measure,
      label: measureName(w, m.measure),
      flex: 1,
      compare: (a: Row, b: Row) => (a.values[m.i] ?? 0) - (b.values[m.i] ?? 0),
      cell: (row: Row) => (
        <Text variant="body" tabular>
          {cellText(w, m.measure, row.values[m.i] ?? 0, run)}
        </Text>
      ),
    })),
  ];
  const totals = shown.map((m) => `${measureName(w, m.measure)}: ${cellText(w, m.measure, run.result.totals[m.i] ?? 0, run)}`).join(r.joiner);

  return (
    <View style={{ gap: space[4] }}>
      <VisualCard title={title} note={note} titleTestID="custom-answer">
        {nothing ? null : (
          <View style={{ gap: space[4] }}>
            {bars ? <PartsBars bars={bars} title={title} summary={r.bars} onPartPress={(key) => setOpened(rows.find((row) => row.keys[0] === key) ?? null)} /> : null}
            {grouped ? (
              room.wide ? (
                <View onLayout={room.onLayout}>
                  <Table label={title} columns={columns} groups={[{ key: 'rows', rows }]} rowKey={(row) => row.id} onOpen={setOpened} />
                </View>
              ) : (
                <View onLayout={room.onLayout}>
                  <Group label={title}>
                    {rows.map((row) => (
                      <GroupRow
                        key={row.id}
                        title={rowLabel(w, run, row.keys)}
                        subtitle={shown.map((m) => `${measureName(w, m.measure)}: ${cellText(w, m.measure, row.values[m.i] ?? 0, run)}`).join(r.joiner)}
                        onPress={() => setOpened(row)}
                      />
                    ))}
                  </Group>
                </View>
              )
            ) : null}
            {grouped ? (
              <Text variant="footnote" weight="600" testID="custom-totals">
                {`${r.inAll}: ${totals}`}
              </Text>
            ) : null}
            {documents ? <Documents groups={documents} /> : null}
          </View>
        )}
        {run.partial ? (
          <Text variant="footnote" tone="muted">
            {r.partial}
          </Text>
        ) : null}
        {withheld.length > 0 ? (
          <Text variant="footnote" tone="muted">
            {interpolate(r.withheld, { measures: withheld.join(r.joiner) })}
          </Text>
        ) : null}
        {onChange ? (
          <View style={{ alignItems: 'flex-start' }}>
            <Button label={t.m.customReports.form.change} size="small" onPress={onChange} />
          </View>
        ) : null}
      </VisualCard>
      <Behind run={run} row={opened} onClose={() => setOpened(null)} />
    </View>
  );
}

const upper = (locale: string, text: string) => (locale === 'en' ? text.charAt(0).toUpperCase() + text.slice(1) : text);

/** The documents a history question lists: the reports, then the other documents. */
function Documents({ groups }: { groups: { reports: DocumentLine[]; other: DocumentLine[] } }) {
  const t = useTheme();
  const d = t.m.customReports.documents;
  const router = useRouter();
  const list = (title: string, lines: DocumentLine[]) =>
    lines.length === 0 ? null : (
      <Group title={title}>
        {lines.map((l) => (
          <GroupRow
            key={l.id}
            title={l.title}
            subtitle={[l.line, l.to, l.by].filter(Boolean).join('\n')}
            subtitleLines={4}
            trailing={l.byLink ? <Tag label={d.byLink} /> : undefined}
            description={l.byLink ? d.byLink : undefined}
            onPress={() => router.push(documentHref(l.id, l.report))}
          />
        ))}
      </Group>
    );
  return (
    <View style={{ gap: space[4] }} testID="custom-documents">
      {list(d.reports, groups.reports)}
      {list(d.other, groups.other)}
    </View>
  );
}

/** A sent document's page: a report's in Report → Reports, any other document's in Plan → Documents. */
const documentHref = (id: string, report: boolean) => (report ? `/report/reports/${id}` : `/plan/documents/outgoing/${id}`) as Href;

/** Where an item opens: its task, its entry, its decision, its request or its document. */
function hrefOf(item: ReportItem, measure: Measure): Href | null {
  switch (item.type) {
    case 'entry':
      return registerHref(measure === 'issues_open' ? 'issues' : 'risks', item.id) as Href;
    case 'decision':
      return `/plan/decisions/${item.id}` as Href;
    case 'change_request':
      return `/plan/scope/changes/${item.id}` as Href;
    case 'outgoing':
      return documentHref(item.id, !!item.document && (REPORT_KINDS as readonly string[]).includes(item.document.kind));
    case 'budget_line':
    case 'cost':
      return registerHref('budget') as Href;
    default:
      return null;
  }
}

/** The items behind a row's figures, each opening where it lives. */
function Behind({ run, row, onClose }: { run: RunResult; row: Row | null; onClose: () => void }) {
  const t = useTheme();
  const r = t.m.customReports.result;
  const w = { m: t.m, locale: t.locale };
  const router = useRouter();
  const tasks = useTaskSheet();
  const group = row ? (row.keys.length > 0 ? rowLabel(w, run, row.keys) : r.inAll) : '';
  const shown = run.result.measures.map((m, i) => ({ ...m, i })).filter((m) => !m.withheld);
  return (
    <Sheet open={row !== null} onClose={onClose} title={r.behind} description={group}>
      <View style={{ gap: space[4] }}>
        {row
          ? shown.map((m) => {
              const items = row.items[m.i] ?? [];
              return (
                <Group key={m.measure} title={interpolate(r.behindTitle, { group, measure: measureName(w, m.measure) })}>
                  {items.length === 0 ? (
                    <GroupRow title={r.noItems} />
                  ) : (
                    items.map((item) => {
                      const href = hrefOf(item, m.measure);
                      const open =
                        item.type === 'task'
                          ? () => {
                              onClose();
                              tasks.open(item.id);
                            }
                          : href
                            ? () => {
                                onClose();
                                router.push(href);
                              }
                            : undefined;
                      return <GroupRow key={`${item.type}-${item.id}`} title={item.label || measureName(w, m.measure)} onPress={open} />;
                    })
                  )}
                </Group>
              );
            })
          : null}
      </View>
    </Sheet>
  );
}
