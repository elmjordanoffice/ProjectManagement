import { ScrollView, View } from 'react-native';
import { radius, space } from '@almodeer/tokens';
import { formatDate, planCellText, planMarkNote, pluralise, type Messages } from '@almodeer/i18n';
import {
  isIsoDate,
  RACI,
  sectionIsEmpty,
  type ColumnDef,
  type Level,
  type ListSection,
  type MatrixSection,
  type PlanGap,
  type PlanKind,
  type PlanMark,
  type RaciLetter,
  type SectionDef,
  type SectionValue,
  type TableSection,
  type TextSection,
} from '@almodeer/domain';
import { useTheme } from '../theme/ThemeProvider';
import { DeputyStone, IconButton, Status, Text } from '../ui';
import { PencilSimpleIcon } from '../ui/icons';
import { EntryMeta, EntryNotes, OriginKey, OriginMark, RefChips } from './Bits';
import { LEVEL_TONE } from '../ui/statusColours';
import { releaseCell } from './releaseCells';

export interface SectionWords {
  title: string;
  why: string;
  columns?: Record<string, string>;
}

/** The element id of an entry in the plan, so the second opinion can bring the entry it names into view (UX-58). */
export const entryId = (id: string) => `entry-${id}`;

/** A section's heading, the line that says why it matters, and its column names. */
export function sectionWords(m: Messages, kind: PlanKind, key: string): SectionWords {
  return (m.planSections[kind] as Record<string, SectionWords>)[key]!;
}


/**
 * A table cell as it reads: a level as a status, a date in the person's language, words as written; and on
 * a draft, both dates or rhythms when the contract gives two, and how late the date is.
 */
function Cell({ column, value, marks }: { column: ColumnDef; value: string; marks: readonly PlanMark[] }) {
  const t = useTheme();
  if (marks.length > 0) {
    return (
      <Text variant="body">
        {planCellText(t.locale, isIsoDate(value) ? formatDate(t.locale, value) : value, marks)}
      </Text>
    );
  }
  if (column.type === 'level') {
    return value ? <Status tone={LEVEL_TONE[value as Level]} label={t.m.plans.levels[value as Level]} /> : <Text variant="footnote" tone="muted">{t.m.plans.notSet}</Text>;
  }
  if (column.type === 'date') {
    return isIsoDate(value) ? (
      <Text variant="body" tabular>
        {formatDate(t.locale, value)}
      </Text>
    ) : (
      <Text variant="footnote" tone="muted">
        {t.m.plans.notSet}
      </Text>
    );
  }
  // A "when" is the contract's own words ("45 days after the start date") or an exact date, which reads in the person's language, as in the exports.
  if (column.type === 'when' && isIsoDate(value)) {
    return (
      <Text variant="body" tabular>
        {formatDate(t.locale, value)}
      </Text>
    );
  }
  return (
    <Text variant="body" autoDirection>
      {value}
    </Text>
  );
}

function TextBlock({ value }: { value: TextSection }) {
  return (
    <View style={{ gap: space[3] }}>
      <Text variant="body" autoDirection style={{ maxWidth: 720 }}>
        {value.text}
      </Text>
      <EntryMeta origin={value.origin} refs={value.refs} why={value.why} check={value.check} />
    </View>
  );
}

function ListBlock({ value }: { value: ListSection }) {
  const t = useTheme();
  return (
    <View role="list" style={{ gap: space[4] }}>
      {value.items.map((item) => (
        <View key={item.id} nativeID={entryId(item.id)} role="listitem" style={{ flexDirection: 'row', gap: space[3] }}>
          <View aria-hidden style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: t.c.inkMuted, marginTop: 9 }} />
          <View style={{ flex: 1, gap: space[2] }}>
            <Text variant="body" autoDirection style={{ maxWidth: 720 }}>
              {item.text}
            </Text>
            <EntryMeta origin={item.origin} refs={item.refs} why={item.why} check={item.check} />
          </View>
        </View>
      ))}
    </View>
  );
}

const flexOf = (c: ColumnDef) => (c.type === 'longText' ? 2 : c.type === 'level' ? 0.8 : 1);

/**
 * A table: on a desktop, columns side by side; on narrower screens, each row as a small card with
 * its column names, so nothing has to scroll sideways.
 */
function TableBlock({
  value,
  columns: all,
  words,
  composed = false,
  marks,
  read = (_column, text) => text,
}: {
  value: TableSection;
  /** On a draft, what the records say of its dates and rhythms; none on an approved version, whose rows stay as approved. */
  marks: readonly PlanMark[];
  columns: readonly ColumnDef[];
  words: SectionWords;
  composed?: boolean;
  /** A cell's words as the reader reads them: the plan set's releases say "Release 1" again in the reader's language. */
  read?: (column: string, text: string) => string;
}) {
  const t = useTheme();
  const name = (c: ColumnDef) => words.columns?.[c.key] ?? c.key;
  const marksAt = (row: string, column: string) => marks.filter((m) => m.entryId === row && m.column === column);
  // A copy composed from a register leaves some columns out on purpose (the stakeholder register's
  // assessments, docs/spaces-and-registers.md section 13): a column it holds empty in every row is not drawn.
  const columns = composed ? all.filter((c, i) => i === 0 || c.type === 'level' || value.rows.some((r) => (r.cells[c.key] ?? '') !== '')) : all;
  if (t.layout !== 'desktop') {
    return (
      <View role="list" style={{ gap: space[3] }}>
        {value.rows.map((row) => {
          const [first, ...rest] = columns;
          return (
            <View key={row.id} nativeID={entryId(row.id)} role="listitem" style={{ gap: space[3], padding: space[4], borderRadius: radius.m, backgroundColor: t.c.surface }}>
              {first ? (
                <Text variant="headline" autoDirection>
                  {read(first.key, row.cells[first.key] ?? '')}
                </Text>
              ) : null}
              {rest
                .filter((c) => (row.cells[c.key] ?? '') !== '' || c.type === 'level')
                .map((c) => (
                  <View key={c.key} style={{ gap: 2 }}>
                    <Text variant="footnote" tone="muted">
                      {name(c)}
                    </Text>
                    <Cell column={c} value={read(c.key, row.cells[c.key] ?? '')} marks={marksAt(row.id, c.key)} />
                  </View>
                ))}
              <EntryMeta origin={row.origin} refs={row.refs} why={row.why} check={row.check} />
            </View>
          );
        })}
      </View>
    );
  }
  return (
    <View role="table" aria-label={words.title} style={{ borderRadius: radius.m, borderWidth: 1, borderColor: t.c.cardEdge, overflow: 'hidden' }}>
      <View role="row" style={{ flexDirection: 'row', backgroundColor: t.c.surface, borderBottomWidth: 1, borderBottomColor: t.c.cardEdge }}>
        {columns.map((c) => (
          <View key={c.key} role="columnheader" style={{ flex: flexOf(c), paddingVertical: space[2], paddingHorizontal: space[3] }}>
            <Text variant="footnote" weight="600" tone="muted">
              {name(c)}
            </Text>
          </View>
        ))}
      </View>
      {value.rows.map((row, i) => (
        <View key={row.id} nativeID={entryId(row.id)} role="row" style={{ flexDirection: 'row', borderTopWidth: i === 0 ? 0 : 1, borderTopColor: t.c.cardEdge }}>
          {columns.map((c, j) => (
            <View key={c.key} role="cell" style={{ flex: flexOf(c), paddingVertical: space[3], paddingHorizontal: space[3], gap: space[2] }}>
              <Cell column={c} value={read(c.key, row.cells[c.key] ?? '')} marks={marksAt(row.id, c.key)} />
              {/* Where the entry came from sits with its first cell, so it is read with the entry. */}
              {j === 0 ? <EntryMeta origin={row.origin} refs={row.refs} why={row.why} check={row.check} /> : null}
            </View>
          ))}
        </View>
      ))}
    </View>
  );
}

/** A letter in the matrix: ink for accountable, a quieter fill for the rest. */
export function Letter({ letter }: { letter: RaciLetter }) {
  const t = useTheme();
  const strong = letter === 'A';
  return (
    <View
      aria-label={t.m.plans.raci[letter].name}
      style={{
        minWidth: 28,
        height: 28,
        paddingHorizontal: 6,
        borderRadius: 14,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: strong ? t.c.button : letter === 'R' ? t.c.fill : 'transparent',
        borderWidth: letter === 'C' || letter === 'I' ? 1 : 0,
        borderColor: t.c.controlLine,
      }}
    >
      <Text variant="footnote" weight="700" tone={strong ? 'onButton' : 'primary'}>
        {t.m.plans.raci[letter].short}
      </Text>
    </View>
  );
}

function Legend() {
  const t = useTheme();
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space[4] }}>
      {RACI.map((l) => (
        <View key={l} style={{ flexDirection: 'row', alignItems: 'center', gap: space[2] }}>
          <Letter letter={l} />
          <Text variant="footnote" tone="muted">
            {`${t.m.plans.raci[l].name}: ${t.m.plans.raci[l].hint}`}
          </Text>
        </View>
      ))}
    </View>
  );
}

const ACTIVITY_WIDTH = 200;
const PERSON_WIDTH = 72;

/** The responsibility matrix: activities down, people across; on phones, each activity lists its people. */
function MatrixBlock({ value, title }: { value: MatrixSection; title: string }) {
  const t = useTheme();
  if (t.layout === 'phone') {
    return (
      <View style={{ gap: space[4] }}>
        <View role="list" style={{ gap: space[3] }}>
          {value.rows.map((row) => (
            <View key={row.id} nativeID={entryId(row.id)} role="listitem" style={{ gap: space[3], padding: space[4], borderRadius: radius.m, backgroundColor: t.c.surface }}>
              <Text variant="headline" autoDirection>
                {row.activity}
              </Text>
              {value.columns
                .filter((c) => row.cells[c.id])
                .map((c) => (
                  <View key={c.id} style={{ flexDirection: 'row', alignItems: 'center', gap: space[3] }}>
                    <Letter letter={row.cells[c.id]!} />
                    <Text variant="body" autoDirection style={{ flex: 1 }}>
                      {c.name}
                    </Text>
                  </View>
                ))}
              <EntryMeta origin={row.origin} refs={row.refs} why={row.why} check={row.check} />
            </View>
          ))}
        </View>
        <Legend />
      </View>
    );
  }
  return (
    <View style={{ gap: space[4] }}>
      <OriginKey origins={value.rows.map((row) => row.origin)} />
      {/* Focusable, so the people further along can be reached with the keyboard as well. */}
      <ScrollView horizontal showsHorizontalScrollIndicator contentContainerStyle={{ flexGrow: 1 }} tabIndex={0}>
        <View role="table" aria-label={title} style={{ flexGrow: 1, minWidth: ACTIVITY_WIDTH + value.columns.length * PERSON_WIDTH }}>
          <View role="row" style={{ flexDirection: 'row', borderBottomWidth: 1, borderBottomColor: t.c.cardEdge }}>
            <View role="columnheader" style={{ width: ACTIVITY_WIDTH, flexGrow: 1, paddingVertical: space[2], paddingEnd: space[3] }}>
              <Text variant="footnote" weight="600" tone="muted">
                {t.m.plans.activity}
              </Text>
            </View>
            {value.columns.map((c) => (
              <View key={c.id} role="columnheader" style={{ width: PERSON_WIDTH, paddingVertical: space[2], paddingHorizontal: 4, alignItems: 'center' }}>
                <Text variant="caption" weight="600" tone="muted" align="center" autoDirection numberOfLines={2}>
                  {c.name}
                </Text>
              </View>
            ))}
          </View>
          {value.rows.map((row) => (
            <View key={row.id} nativeID={entryId(row.id)} role="row" style={{ flexDirection: 'row', alignItems: 'center', borderBottomWidth: 1, borderBottomColor: t.c.cardEdge, paddingVertical: space[2] }}>
              {/* The origin's mark (named once in the key above) in a column of its own, level with the
                  first line, so a long activity wraps beside it instead of pushing it onto a line alone. */}
              <View role="rowheader" style={{ width: ACTIVITY_WIDTH, flexGrow: 1, paddingEnd: space[3], gap: space[1] }}>
                <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: space[2] }}>
                  <View style={{ height: t.text('body', t.locale).lineHeight, justifyContent: 'center' }}>
                    <OriginMark origin={row.origin} />
                  </View>
                  <View style={{ flex: 1, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: space[2], rowGap: 4 }}>
                    <Text variant="body" weight="500" autoDirection style={{ flexShrink: 1 }}>
                      {row.activity}
                    </Text>
                    <RefChips refs={row.refs} />
                  </View>
                </View>
                <EntryNotes why={row.why} check={row.check} />
              </View>
              {value.columns.map((c) => {
                const letter = row.cells[c.id];
                return (
                  <View key={c.id} role="cell" aria-label={letter ? `${c.name}: ${t.m.plans.raci[letter].name}` : `${c.name}: ${t.m.plans.noLetter}`} style={{ width: PERSON_WIDTH, alignItems: 'center' }}>
                    {letter ? <Letter letter={letter} /> : null}
                  </View>
                );
              })}
            </View>
          ))}
        </View>
      </ScrollView>
      <Legend />
    </View>
  );
}

function Block({ def, value, words, composed, marks }: { def: SectionDef; value: SectionValue; words: SectionWords; composed: boolean; marks: readonly PlanMark[] }) {
  const t = useTheme();
  if (sectionIsEmpty(value)) {
    return (
      <Text variant="body" tone="muted">
        {t.m.plans.emptySection}
      </Text>
    );
  }
  switch (value.block) {
    case 'text':
      return <TextBlock value={value} />;
    case 'list':
      return <ListBlock value={value} />;
    case 'table':
      return (
        <TableBlock
          value={value}
          columns={def.block === 'table' ? def.columns : []}
          words={words}
          composed={composed}
          marks={marks}
          read={def.key === 'releases' ? (column, text) => releaseCell(t.locale, column, text) : undefined}
        />
      );
    case 'matrix':
      return <MatrixBlock value={value} title={words.title} />;
  }
}

/** One section of a plan: its heading, why it matters, what it holds, and the open points about it. */
export function SectionView({
  kind,
  def,
  value,
  openPoints,
  onEdit,
  composed = false,
  marks,
  gaps,
  draft,
}: {
  kind: PlanKind;
  def: SectionDef;
  value: SectionValue;
  openPoints: number;
  onEdit: (() => void) | null;
  /** Composed from a register: the columns the copy leaves empty are not drawn. */
  composed?: boolean;
  /** What the project's records say today of this section's dates and rhythms. */
  marks: readonly PlanMark[];
  /** What this section lacks, by the second opinion's own checks: said beside what the section asks for. */
  gaps: readonly PlanGap[];
  /** A draft says it in the row; an approved version keeps its rows, and it stands beside them. */
  draft: boolean;
}) {
  const t = useTheme();
  const words = sectionWords(t.m, kind, def.key);
  // On a phone the title and why it matters take the full width, with the open points and the
  // pencil on a line of their own below, so the title is not squeezed into a narrow column (UX-72).
  const phone = t.layout === 'phone';
  const points =
    openPoints > 0 ? (
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
        <DeputyStone size={10} />
        <Text variant="footnote" weight="600">
          {pluralise(t.locale, t.m.secondOpinion.open, openPoints)}
        </Text>
      </View>
    ) : null;
  const edit = onEdit ? <IconButton icon={PencilSimpleIcon} label={`${t.m.plans.edit}: ${words.title}`} onPress={onEdit} /> : null;
  return (
    <View nativeID={`section-${def.key}`} style={{ gap: space[3] }}>
      <View style={{ flexDirection: phone ? 'column' : 'row', alignItems: phone ? 'stretch' : 'center', gap: phone ? space[2] : space[3] }}>
        <View style={{ flex: phone ? undefined : 1, gap: 2 }}>
          <Text variant="title2" level={2}>
            {words.title}
          </Text>
          <Text variant="footnote" tone="muted" style={{ maxWidth: 640 }}>
            {words.why}
          </Text>
          {gaps.map((g) => (
            <Text key={g.code} variant="footnote" weight="600" testID={`section-gap-${def.key}`}>
              {pluralise(t.locale, t.m.secondOpinion.groups[g.code], g.count)}
            </Text>
          ))}
        </View>
        {phone ? (
          points || edit ? (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[3] }}>
              {points}
              <View style={{ flex: 1 }} />
              {edit}
            </View>
          ) : null
        ) : (
          <>
            {points}
            {edit}
          </>
        )}
      </View>
      <Block def={def} value={value} words={words} composed={composed} marks={draft ? marks : []} />
      {!draft && marks.length > 0 ? (
        <View testID={`plan-marks-${def.key}`} style={{ gap: space[1] }}>
          <Text variant="footnote" weight="600">
            {t.m.plans.marks.beside}
          </Text>
          {marks.map((m) => (
            <Text key={`${m.kind}:${m.entryId}`} variant="footnote" tone="muted">
              {planMarkNote(t.locale, m.name, m)}
            </Text>
          ))}
        </View>
      ) : null}
    </View>
  );
}
