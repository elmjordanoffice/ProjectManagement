/**
 * What a report says (docs/reports-and-sponsor.md section 12.11, step 5): its answer, what it counted, and its groups, each
 * with its figures and a bar as long as the first of them, once there are two to compare. A group opens the records behind its figures. A question about
 * what was sent lists the papers, reports first. A refusal says why in code's words.
 */
import { useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { REPORT_KINDS, type Measure, type ReportItem, type ReportQueryDraft } from '@almodeer/domain';
import { customReportWords, interpolate, refusalLines, type RefusalForWords } from '@almodeer/i18n';
import { Act, Demo, Lines, Panel, Row, Rows, Second, Target, Tile, TileActs, useLook, Words } from '../kit';
import { useTaskSheet } from '../plan/TaskSheet';
import { registerHref } from '../registers/registerHref';
import { answerSentence, cellText, describeQuery, documentGroups, measureName, rowLabel, type DocumentLine, type RunOutcome, type RunResult } from './words';

/** What finished after its date and what is expected to are counted together, and the report says so. */
const FINISHES_LATE: ReadonlySet<Measure> = new Set<Measure>(['tasks_late', 'working_days_late', 'milestones_missed']);

type Group = RunResult['result']['rows'][number] & { id: string };

/** "This report can't be made", with code's reasons, and the way to change what it counts. */
export function Refusal({ refusals, outdated, onChange }: { refusals: RefusalForWords[]; outdated: boolean; onChange?: () => void }) {
  const { locale, m } = useLook();
  const lines = outdated ? [m.customReports.result.cannotRun] : refusalLines(locale, refusals);
  return (
    <Tile size="full">
      <View testID="custom-refusal" style={{ gap: 6 }}>
        <Words as="name" heading={2}>
          {customReportWords(locale).cannotBeMade}
        </Words>
        {lines.map((line) => (
          <Words key={line}>{line}</Words>
        ))}
      </View>
      {onChange ? (
        <TileActs>
          <Second onPress={onChange}>{m.customReports.form.change}</Second>
        </TileActs>
      ) : null}
    </Tile>
  );
}

export function ResultView({ outcome, query, notes = [], demo = false, acts, onChange }: { outcome: RunOutcome; query: ReportQueryDraft; /** What is said of the way it was asked for. */ notes?: readonly (string | null)[]; /** Deputy's part of it was written by hand. */ demo?: boolean; acts?: ReactNode; onChange?: () => void }) {
  if (!outcome.ok) return <Refusal refusals={outcome.refusals as RefusalForWords[]} outdated={outcome.outdated} onChange={onChange} />;
  return <Shown run={outcome} query={query} notes={notes} demo={demo} acts={acts} />;
}

function Shown({ run, query, notes, demo, acts }: { run: RunResult; query: ReportQueryDraft; notes: readonly (string | null)[]; demo: boolean; acts: ReactNode }) {
  const { locale, m } = useLook();
  const r = m.customReports.result;
  const w = { m, locale };
  const [opened, setOpened] = useState<Group | null>(null);
  const title = answerSentence(w, run);
  const documents = documentGroups(w, run);
  const withheld = run.result.measures.filter((x) => x.withheld).map((x) => measureName(w, x.measure));
  const shown = run.result.measures.map((x, i) => ({ ...x, i })).filter((x) => !x.withheld);
  const nothing = run.result.empty || shown.length === 0;
  const groups: Group[] = run.result.rows.map((row) => ({ ...row, id: row.keys.join('|') || 'all' }));
  const grouped = run.result.dimensions.length > 0;
  const said = [
    !nothing && shown.some((x) => FINISHES_LATE.has(x.measure)) ? m.customReports.late.holds : null,
    run.partial ? r.partial : null,
    withheld.length ? interpolate(r.withheld, { measures: withheld.join(r.joiner) }) : null,
    ...notes,
  ].filter((line) => line !== null);
  return (
    <Tile size="full">
      <View testID="custom-answer">
        <Words as="title" heading={2}>
          {title}
        </Words>
      </View>
      <Words as="note" tone="mute" style={{ marginTop: 4 }}>
        {describeQuery(w, query, run.names, run.result.period)} {demo ? <Demo /> : null}
      </Words>
      {nothing ? null : (
        <>
          {grouped ? <Groups label={title} run={run} groups={groups} onOpen={setOpened} /> : documents ? null : <Totals run={run} onOpen={() => groups[0] && setOpened(groups[0])} />}
          {documents ? <Documents groups={documents} /> : null}
        </>
      )}
      {said.length ? (
        <View style={{ marginTop: 16, gap: 4 }}>
          {said.map((line) => (
            <Words key={line} as="note" tone="mute">
              {line}
            </Words>
          ))}
        </View>
      ) : null}
      {acts ? <TileActs>{acts}</TileActs> : null}
      {opened ? <Behind key={opened.id} run={run} group={opened} onClose={() => setOpened(null)} /> : null}
    </Tile>
  );
}

/** With no groups there is one figure, and the way to what stands behind it. */
function Totals({ run, onOpen }: { run: RunResult; onOpen: () => void }) {
  const { m } = useLook();
  return run.result.rows.some((row) => row.items.some((items) => items?.length)) ? (
    <View style={{ marginTop: 14, alignItems: 'flex-start' }}>
      <Act onPress={onOpen}>{m.customReports.result.behind}</Act>
    </View>
  ) : null;
}

const upper = (locale: string, text: string) => (locale === 'en' ? text.charAt(0).toUpperCase() + text.slice(1) : text);

/** A row a group: its name, its figures under their names, and a bar as long as the first. A figure's name puts the largest of it first, and draws it. The last row is all of them together. One group alone has neither a bar nor that row: there is nothing to compare it with. */
function Groups({ label, run, groups: served, onOpen }: { label: string; run: RunResult; groups: readonly Group[]; onOpen: (group: Group) => void }) {
  const { c, layout, locale, m, scale } = useLook();
  const w = { m, locale };
  const r = m.customReports.result;
  const shown = run.result.measures.map((x, i) => ({ ...x, i })).filter((x) => !x.withheld);
  const [by, setBy] = useState<number | null>(null);
  const first = shown.find((x) => x.i === by) ?? shown[0]!;
  const groups = by === null ? served : [...served].sort((a, b) => (b.values[by] ?? 0) - (a.values[by] ?? 0));
  const most = Math.max(1, ...groups.map((g) => g.values[first.i] ?? 0));
  const value = (values: readonly (number | null)[], x: (typeof shown)[number]) => cellText(w, x.measure, values[x.i] ?? 0, run);
  const heading = upper(locale, run.result.dimensions.map((d) => m.reporting.custom.dimensions[d]).join(r.joiner));
  const alone = served.length === 1;
  const bar = (group: Group) => alone ? null : (
    <View aria-hidden style={{ height: 10, borderRadius: 5, backgroundColor: c.fill, overflow: 'hidden' }}>
      <View style={{ height: 10, borderRadius: 5, backgroundColor: c.ink, width: `${Math.max(((group.values[first.i] ?? 0) / most) * 100, group.values[first.i] ? 2 : 0)}%` }} />
    </View>
  );
  if (layout === 'phone')
    return (
      <View style={{ marginTop: 16 }}>
        <Rows label={label}>
          {[...groups, ...(alone ? [] : [null])].map((group) => (
            <Row
              key={group?.id ?? 'all'}
              name={<>{group ? rowLabel(w, run, group.keys) : r.inAll}</>}
              note={
                <View style={{ alignSelf: 'stretch', width: '100%', gap: 8, paddingTop: 2 }}>
                  <Lines of={shown.map((x) => `${measureName(w, x.measure)}: ${value(group?.values ?? run.result.totals, x)}`)} />
                  {group ? bar(group) : null}
                </View>
              }
              {...(group ? { open: { onPress: () => onOpen(group) } } : null)}
            />
          ))}
        </Rows>
      </View>
    );
  const figure = { width: 128 * scale, alignItems: 'flex-end' as const };
  const line = { flexDirection: 'row' as const, alignItems: 'center' as const, columnGap: 24, minHeight: 52, paddingVertical: 8, borderTopWidth: 1, borderTopColor: c.hair };
  return (
    <View role="table" aria-label={label} style={{ marginTop: 16 }}>
      <View role="row" style={{ ...line, borderTopWidth: 0, minHeight: 0, alignItems: 'flex-end' }}>
        <View role="columnheader" style={{ flex: 1, minWidth: 0 }}>
          <Words as="small" tone="mute">
            {heading}
          </Words>
        </View>
        {shown.map((x) => (
          <View key={x.measure} role="columnheader" aria-sort={by === x.i ? 'descending' : undefined} style={figure}>
            {served.length > 1 ? (
              <Target to={{ onPress: () => setBy(by === x.i ? null : x.i) }} style={{ minHeight: 44, justifyContent: 'flex-end' }}>
                <Words as="small" weight={by === x.i ? '600' : '400'} tone={by === x.i ? 'ink' : 'mute'} align="end">
                  {measureName(w, x.measure)}
                </Words>
              </Target>
            ) : (
              <Words as="small" tone="mute" align="end">
                {measureName(w, x.measure)}
              </Words>
            )}
          </View>
        ))}
      </View>
      {groups.map((group) => (
        <View key={group.id} role="row" style={line}>
          <View role="cell" style={{ flex: 1, minWidth: 0 }}>
            <Target to={{ onPress: () => onOpen(group) }} style={{ minHeight: 44, justifyContent: 'center', gap: 8 }}>
              {({ hovered }) => (
                <>
                  <Words weight="600" record tight style={hovered ? { textDecorationLine: 'underline' } : undefined}>
                    {rowLabel(w, run, group.keys)}
                  </Words>
                  {bar(group)}
                </>
              )}
            </Target>
          </View>
          {shown.map((x) => (
            <View key={x.measure} role="cell" style={figure}>
              <Words figures weight={x === first ? '600' : '400'}>
                {value(group.values, x)}
              </Words>
            </View>
          ))}
        </View>
      ))}
      {alone ? null : (
        <View role="row" style={line} testID="custom-totals">
          <View role="cell" style={{ flex: 1 }}>
            <Words weight="600">{r.inAll}</Words>
          </View>
          {shown.map((x) => (
            <View key={x.measure} role="cell" style={figure}>
              <Words figures weight="600">
                {value(run.result.totals, x)}
              </Words>
            </View>
          ))}
        </View>
      )}
    </View>
  );
}

/** The papers that a question about the past lists: the reports, then the others. */
function Documents({ groups }: { groups: { reports: DocumentLine[]; other: DocumentLine[] } }) {
  const { m } = useLook();
  const d = m.customReports.documents;
  const list = (title: string, lines: readonly DocumentLine[]) =>
    lines.length ? (
      <View>
        <Words as="note" weight="600" heading={3}>
          {title}
        </Words>
        <Rows label={title}>
          {lines.map((l) => (
            <Row key={l.id} name={<>{l.title}</>} note={<Lines of={[l.line, l.to, l.by, l.byLink ? d.byLink : null].filter((line) => line !== null)} />} open={{ href: documentHref(l.id, l.report) }} caret />
          ))}
        </Rows>
      </View>
    ) : null;
  return (
    <View testID="custom-documents" style={{ marginTop: 16, gap: 24 }}>
      {list(d.reports, groups.reports)}
      {list(d.other, groups.other)}
    </View>
  );
}

const documentHref = (id: string, report: boolean) => (report ? `/report/reports/${id}` : `/plan/documents/outgoing/${id}`);

/** Where a record opens: its entry, its decision, its request, its paper. A task opens in the panel. */
function hrefOf(item: ReportItem, measure: Measure): string | null {
  switch (item.type) {
    case 'entry':
      return registerHref(measure === 'issues_open' ? 'issues' : 'risks', item.id) as string;
    case 'decision':
      return `/run/decisions/${item.id}`;
    case 'change_request':
      return `/plan/scope/changes/${item.id}`;
    case 'outgoing':
      return documentHref(item.id, !!item.document && (REPORT_KINDS as readonly string[]).includes(item.document.kind));
    case 'budget_line':
    case 'cost':
      return registerHref('budget') as string;
    default:
      return null;
  }
}

/** The records behind a group's figures, each opening where it lives. */
function Behind({ run, group, onClose }: { run: RunResult; group: Group; onClose: () => void }) {
  const { locale, m } = useLook();
  const r = m.customReports.result;
  const w = { m, locale };
  const tasks = useTaskSheet();
  const shown = run.result.measures.map((x, i) => ({ ...x, i })).filter((x) => !x.withheld);
  return (
    <Panel open onClose={onClose} title={r.behind} sub={<Words as="note" tone="mute">{group.keys.length ? rowLabel(w, run, group.keys) : r.inAll}</Words>}>
      <View style={{ gap: 28 }}>
        {shown.map((x) => {
          const items = group.items[x.i] ?? [];
          const name = upper(locale, measureName(w, x.measure));
          return (
            <View key={x.measure}>
              <Words as="note" weight="600" heading={3}>
                {name}
              </Words>
              {items.length ? (
                <Rows label={name}>
                  {items.map((item) => {
                    const href = hrefOf(item, x.measure);
                    const open = item.type === 'task' ? { onPress: () => (onClose(), tasks.open(item.id)) } : href ? { href } : undefined;
                    return <Row key={`${item.type}-${item.id}`} name={item.label || <>{name}</>} {...(open ? { open } : null)} />;
                  })}
                </Rows>
              ) : (
                <Words tone="mute" style={{ marginTop: 6 }}>
                  {r.noItems}
                </Words>
              )}
            </View>
          );
        })}
      </View>
    </Panel>
  );
}
