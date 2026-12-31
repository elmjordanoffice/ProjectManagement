/** The tables of a plan: what each entry is, then the little that is said of it on a line, then its sentences. Dates against dates stand in columns. */
import { View } from 'react-native';
import { GAP_CELLS, isIsoDate, type ColumnDef, type Level, type PlanMark, type TableRow, type TableSection } from '@almodeer/domain';
import { contractSource, joinList, lateByText, planCellText, planPageWords, slipDay, slipDue, slipSoBy, type Locale } from '@almodeer/i18n';
import { Noted, useLook, Words, type Tone } from '../../kit';
import { useSheet } from '../../kit/Paper';
import { useMargin } from '../../kit/sheet';
import { twoDays } from '../marks';
import { releaseCell } from '../releaseCells';
import { CitesAfter, CitesBeside } from './Cites';
import { Unwritten } from './Lines';
import { useOnSheet, useSectionNotes } from './onSheet';

interface TableOf {
  section: string;
  value: TableSection;
  columns: readonly ColumnDef[];
  names: Record<string, string>;
}

const GAPS = new Set<string>([...Object.values(GAP_CELLS), 'contract']);

interface Said {
  words: string;
  tone: Tone;
  /** Where each of two dates stands, the working day before a day off, or how late one is. */
  under?: string;
}

const joined = (locale: Locale, parts: readonly (string | null)[]) => parts.filter(Boolean).join(locale === 'ar' ? '، ' : ', ');

/** A cell as its reader reads it: a day in words, a level by its name, and on a draft what the records say of a date. */
function useCell(section: string) {
  const { locale, m } = useLook();
  const { desk, asOf } = useOnSheet();
  const w = planPageWords(locale).sheet.missing as Record<string, string>;
  const marks = desk.version.status === 'draft' ? desk.page.marks.filter((x) => x.section === section) : [];
  return (row: TableRow, column: ColumnDef): Said => {
    const value = (row.cells[column.key] ?? '').trim();
    const said: readonly PlanMark[] = marks.filter((x) => x.entryId === row.id && x.column === column.key && x.kind !== 'two_dates');
    const two = twoDays(marks, section, row, column.key);
    const late = said.find((x) => x.kind === 'late');
    // As with two days: only while the line still holds the day it was said of.
    const closed = said.find((x) => x.kind === 'day_off' && (value === x.due || value === x.off.by)) as Extract<PlanMark, { kind: 'day_off' }> | undefined;
    const at = { locale, today: asOf };
    if (two) {
      const sources = [two.source, two.other.source].filter((s): s is string => !!s).map((s) => contractSource(locale, s));
      return { words: slipDue(at, { on: two.due, or: two.other.date }), tone: 'ink', ...(sources.length ? { under: joinList(locale, sources) } : {}) };
    }
    const by = closed ? slipSoBy(at, closed.off) : null;
    if (late) return { words: closed ? slipDay(at, closed.due) : isIsoDate(value) ? slipDay(at, value) : value, tone: 'lateInk', under: joined(locale, [by, lateByText(locale, late.days)]) };
    if (closed) return { words: slipDay(at, closed.due), tone: 'ink', under: by! };
    if (said.some((x) => x.kind === 'open_rhythm')) return { words: planCellText(locale, value, said), tone: 'ink' };
    if (!value) return { words: w[column.key] ?? w.other!, tone: 'mute' };
    if (column.type === 'level') return { words: m.plans.levels[value as Level], tone: 'ink' };
    if (isIsoDate(value)) return { words: slipDay(at, value), tone: 'ink' };
    return { words: section === 'releases' ? releaseCell(locale, column.key, value) : value, tone: 'ink' };
  };
}

export function EntriesPart({ section, value, columns: all, names }: TableOf) {
  const { c, letters, locale, scale } = useLook();
  const { desk, spot } = useOnSheet();
  const margin = useMargin();
  const cell = useCell(section);
  const { of, rest } = useSectionNotes([section], value.rows.map((r) => r.id));
  const line = letters('body').lineHeight;
  if (!value.rows.length) {
    return (
      <Noted notes={rest}>
        <Unwritten />
      </Noted>
    );
  }
  // A copy of a register leaves out what the register keeps to itself, so a column with nothing in any row isn't there.
  const filled = (key: string) => value.rows.some((r) => (r.cells[key] ?? '').trim() !== '');
  const shown = all.slice(1).filter((x) => x.type === 'level' || GAPS.has(x.key) || filled(x.key));
  const columns = desk.version.composed ? shown.filter((x) => x.type === 'level' || filled(x.key)) : shown;
  const short = columns.filter((x) => x.type !== 'longText');
  const long = columns.filter((x) => x.type === 'longText');
  const name = all[0]!;
  // What an entry doesn't say is said only where it should: a day it needn't have is left out.
  const has = (row: TableRow, x: ColumnDef) => x.type === 'level' || GAPS.has(x.key) || (row.cells[x.key] ?? '').trim() !== '';
  return (
    <Noted role="list" notes={rest}>
      {value.rows.map((row, i) => (
        <Noted key={row.id} ref={spot(`entry:${row.id}`)} role="listitem" notes={of(row.id).map((n) => ({ at: (i ? 14 : 0) + line / 2, ...n }))}>
          <View style={{ paddingTop: i ? 14 : 0, paddingBottom: 14, borderTopWidth: i ? 1 : 0, borderColor: c.hair, rowGap: 6 }}>
            <Words weight="600" balance={false}>
              {cell(row, name).words}
              {margin ? null : <CitesAfter refs={row.refs} />}
            </Words>
            {short.some((x) => has(row, x)) ? (
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 24, rowGap: 4 }}>
                {short
                  .filter((x) => has(row, x))
                  .map((x) => {
                    const { words, tone, under } = cell(row, x);
                    return (
                      <Words key={x.key} as="note" tone="mute">
                        {`${names[x.key] ?? x.key} `}
                        <Words tone={tone} weight={x.type === 'level' && tone === 'ink' ? '600' : '500'}>
                          {under && tone === 'lateInk' ? joined(locale, [words, under]) : words}
                        </Words>
                        {under && tone !== 'lateInk' ? ` (${under})` : ''}
                      </Words>
                    );
                  })}
              </View>
            ) : null}
            {long
              .filter((x) => has(row, x))
              .map((x) => {
                const { words, tone } = cell(row, x);
                return (
                  <View key={x.key} style={{ marginTop: 2 * scale }}>
                    <Words as="note" tone="mute">
                      {names[x.key] ?? x.key}
                    </Words>
                    <Words tone={tone}>{words}</Words>
                  </View>
                );
              })}
          </View>
          {margin ? (
            <View style={{ position: 'absolute', top: i ? 14 : 0, start: 0, end: 0 }}>
              <CitesBeside refs={row.refs} line={line} />
            </View>
          ) : null}
        </Noted>
      ))}
    </Noted>
  );
}

/** What a column of names or of words takes beside the others. A milestone's own takes most, and dates the least. */
const ROOM: Record<string, number> = { release: 3, milestone: 5, sprints: 4 };

/** Milestones, with the contract's date and the planned one side by side so they can be compared down the page; and releases, once their milestones stand over them. */
export function ColumnsPart({ section, value, columns, names }: TableOf) {
  const { c, letters, scale } = useLook();
  const { spot } = useOnSheet();
  const { words: room } = useSheet();
  const cell = useCell(section);
  const { of, rest } = useSectionNotes([section], value.rows.map((r) => r.id));
  const line = letters('body').lineHeight;
  if (room < 480 * scale) return <EntriesPart section={section} value={value} columns={columns} names={names} />;
  if (!value.rows.length) {
    return (
      <Noted notes={rest}>
        <Unwritten />
      </Noted>
    );
  }
  const size = (key: string) => ({ flexGrow: ROOM[key] ?? 3, flexShrink: 1, flexBasis: 0, minWidth: 0 });
  return (
    <Noted role="table" notes={rest}>
      <View role="row" style={{ flexDirection: 'row', columnGap: 20, paddingBottom: 6 }}>
        {columns.map((x) => (
          <View key={x.key} role="columnheader" style={size(x.key)}>
            <Words as="note" tone="mute">
              {names[x.key] ?? x.key}
            </Words>
          </View>
        ))}
      </View>
      {value.rows.map((row) => (
        <Noted key={row.id} ref={spot(`entry:${row.id}`)} role="row" notes={of(row.id).map((n) => ({ at: 9 + line / 2, ...n }))} style={{ flexDirection: 'row', columnGap: 20, paddingVertical: 9, borderTopWidth: 1, borderColor: c.hair }}>
          {columns.map((x, i) => {
            const { words, tone, under } = cell(row, x);
            const empty = !(row.cells[x.key] ?? '').trim() && tone === 'mute';
            return (
              <View key={x.key} role="cell" style={size(x.key)}>
                <Words weight={empty || x.type === 'text' ? '400' : '600'} tone={tone} figures={i > 0} balance={false}>
                  {empty && x.type === 'when' && x.key !== 'contract' ? '' : words}
                </Words>
                {under ? (
                  <Words as="note" tone={tone === 'lateInk' ? 'lateInk' : 'mute'}>
                    {under}
                  </Words>
                ) : null}
              </View>
            );
          })}
        </Noted>
      ))}
    </Noted>
  );
}
