import { memo, useImperativeHandle, useMemo, useRef, useState, type ComponentRef, type ReactNode, type Ref } from 'react';
import { Text, View, type ViewStyle } from 'react-native';
import Animated from 'react-native-reanimated';
import type { GanttReading } from '@almodeer/charts';
import { startedText, type Locale, type ScheduleWords } from '@almodeer/i18n';
import { Face, Stone } from '../drawings/marks';
import { useLook } from '../kit/look';
import { Target } from '../kit/Target';
import { useFootRoom } from '../kit/Workbench';
import { Heard, heardAs } from '../kit/Heard';
import { begins } from '../kit/side';
import { Words } from '../kit/Words';
import { dayNumber } from '../plan/scale';
import { washOf } from '../plan/todayState';
import { useWidthOnPaper } from '../theme/sheet';
import { Icon } from '../ui/Icon';
import { CaretDownIcon, CaretRightIcon } from '../ui/icons';
import { initialsOf } from '../ui';
import { domProps, isWeb, opensSelected, web } from '../ui/web';
import { CellInput } from './CellInput';
import { canChange, nextCell, textOf, widthsOf, type Cell } from './cells';
import { Surface, type Place, type Still, type SurfaceHandle } from './Surface';
import { mark, useFinger, useRowPresses } from './mark';
import { NEW_ROW } from './newRow';
import { indentOf, Names, Ring } from './TimelineRow';
import { Name, runs, useFaces, type Faces } from './type';
import { useWashes } from './wash';
import { daysOf, dueOf, endsLate, standingToday, type ScheduleRow } from './work';
import type { PlanSnapshot, PlanTask } from '../plan/data';

type ColumnId = 'n' | 'name' | 'state' | Exclude<Cell, 'name'> | 'due' | 'who' | 'room' | 'sprint';

interface Column {
  id: ColumnId;
  title: string;
  width: number;
  end?: boolean;
  grow?: boolean;
  /** Its figures read from the left in both languages. */
  ltr?: boolean;
}

export interface CellAt {
  id: string;
  cell: Cell;
}

export interface TableHandle {
  show: (id: string) => void;
}

export interface TableProps {
  rows: readonly ScheduleRow[];
  plan: Pick<PlanSnapshot, 'canEdit' | 'myPersonId' | 'keyDate' | 'agile'>;
  today: string;
  reading: GanttReading;
  chosen: ReadonlySet<string>;
  /** Rows that have just changed, here or elsewhere, and the one the page was opened at. */
  changed: ReadonlySet<string>;
  current: string | null;
  /** What a row says of its sprint, its kind and its size, on a project that runs sprints. */
  detailOf: ((row: ScheduleRow) => string | null) | null;
  w: ScheduleWords;
  /** The cell being changed. */
  editing: CellAt | null;
  onEdit: (at: CellAt | null) => void;
  onSave: (at: CellAt, text: string) => void;
  onOpen: (id: string) => void;
  onFold: (id: string) => void;
  onChoose: (id: string, how: 'toggle' | 'range') => void;
  onCurrent: (id: string) => void;
  /** Where the name of a new piece is written, in its own row. */
  naming: ReactNode;
  place: { current: Place | null };
  ref?: Ref<TableHandle>;
}

/** Between one column's words and the next's. */
const PAD = 24;
/** The last of the window before its edge, which holds only the rows' own lines. */
const EDGE = 28;
const PICK = 52;

const isEditable = (id: ColumnId): id is Cell => ['name', 'start', 'finish', 'done', 'length', 'after'].includes(id);

/**
 * Every task with all that the plan holds of it. A press on a name opens the task; two on a cell change it, or F2 on a
 * row, and then Tab goes on to the next cell. Its heading stays, and so does what a row is called.
 */
export function Table(p: TableProps) {
  const { c, rtl, layout, scale: k, locale } = useLook();
  const { rows, plan, today, reading, w, detailOf } = p;
  const faces = useFaces();
  const foot = useFootRoom();
  const [room, setRoom] = useState(0);
  const small = layout !== 'desktop';
  const touch = useFinger();
  const narrow = small || k >= 1.4;
  const surface = useRef<SurfaceHandle>(null);
  useImperativeHandle(p.ref, () => ({ show: (id) => surface.current?.show(id) }));

  const area = useRef<ComponentRef<typeof View>>(null);
  useWidthOnPaper(area, setRoom);
  useRowPresses(area, {
    choose: plan.canEdit ? p.onChoose : undefined,
    twice: (cell) => {
      const cut = cell.lastIndexOf(':');
      p.onEdit({ id: cell.slice(0, cut), cell: cell.slice(cut + 1) as Cell });
    },
  });

  const pieces = rows.some((row) => !row.phase);
  const columns = useMemo(() => {
    const t = w.columns;
    const all: Record<ColumnId, Column> = {
      n: { id: 'n', title: t.row, width: small ? 74 : 56, end: true },
      name: { id: 'name', title: t.name, width: narrow ? 206 : 268, grow: true },
      state: { id: 'state', title: t.state, width: narrow ? 236 : 288 },
      sprint: { id: 'sprint', title: t.sprint, width: 220 },
      start: { id: 'start', title: t.start, width: rtl ? 104 : 96, end: true },
      finish: { id: 'finish', title: t.finish, width: 130, end: true },
      due: { id: 'due', title: t.due, width: 118, end: true },
      who: { id: 'who', title: t.people, width: 196 },
      done: { id: 'done', title: t.done, width: 84, end: true },
      length: { id: 'length', title: t.length, width: 148, end: true },
      after: { id: 'after', title: t.after, width: 150, ltr: true },
      room: { id: 'room', title: t.room, width: 148, end: true },
    };
    const order: ColumnId[] = small ? ['name', 'state', 'finish', 'start', 'due', 'who', 'done', 'length', 'sprint', 'n', 'after', 'room'] : ['n', 'name', 'state', 'start', 'finish', 'due', 'who', 'sprint', 'done', 'length', 'after', 'room'];
    return order.filter((id) => id !== 'sprint' || detailOf).map((id) => all[id]);
  }, [w, small, narrow, rtl, detailOf]);

  const pick = plan.canEdit ? PICK * k + (touch ? 8 : 0) : 0;
  const pins = small ? 1 : 2;
  // The largest letters give a name more lines rather than most of the window, since it stays while the rest slides.
  const { widths, wide, fit } = useMemo(() => widthsOf(columns.map((x) => x.width * (x.grow ? Math.min(k, 1.5) : k)), columns.map((x) => !!x.grow), Math.max(0, room - pick), EDGE, pins), [columns, k, room, pick, pins]);
  const pane = pick + widths.slice(0, pins).reduce((sum, x) => sum + x, 0);
  const width = pick + widths.reduce((sum, x) => sum + x, 0);
  const head = Math.round((touch ? 44 : 40) * k);
  const cells = useMemo(
    () =>
      columns.map(
        (column, i): ViewStyle => ({
          width: widths[i]!,
          justifyContent: 'center',
          paddingEnd: PAD,
          paddingStart: wide && fit > 0 && i === fit ? EDGE : 0,
          alignItems: column.end ? 'flex-end' : 'stretch',
        }),
      ),
    [columns, widths, wide, fit],
  );
  const { editing } = p;
  const tasks = useMemo(() => rows.flatMap((row) => (row.task.id === NEW_ROW ? [] : row.task)), [rows]);
  const at = new Map(rows.map((row, i) => [row.task.id, i]));
  const currentAt = p.current !== null && at.has(p.current) ? p.current : (rows[0]?.task.id ?? null);

  const shared = { columns, cells, pick, pins, pane, w, faces, today, reading, touch, plan, height: Math.round((touch ? 52 : 44) * k), room, detailOf, locale };
  const line = (i: number, still?: Still) => {
    const row = rows[i]!;
    const id = row.task.id;
    return (
      <TableRow
        key={id}
        {...shared}
        row={row}
        index={i}
        chosen={p.chosen.has(id)}
        changed={p.changed.has(id)}
        current={currentAt === id}
        editing={editing?.id === id ? editing.cell : null}
        naming={id === NEW_ROW ? p.naming : null}
        still={still}
        onOpen={p.onOpen}
        onFold={p.onFold}
        onChoose={p.onChoose}
        onCurrent={p.onCurrent}
        onEdit={p.onEdit}
        onLeave={(cell, text, next) => {
          if (text !== null) p.onSave({ id, cell }, text);
          p.onEdit(next === 'on' || next === 'back' ? nextCell(tasks, { id, cell }, next === 'back', plan) : null);
          // The keyboard goes back to the row it was on; where a press elsewhere closed the cell, it stays with the press.
          if (isWeb && next === 'stay') requestAnimationFrame(() => (area.current as unknown as HTMLElement | null)?.querySelector<HTMLElement>(`[data-row="${CSS.escape(id)}"]`)?.focus({ preventScroll: true }));
        }}
      />
    );
  };

  const title = (column: Column, i: number) => (
    <View key={column.id} role="columnheader" style={[cells[i]!, { height: head }]}>
      <Words as="small" weight="500" tone="mute" piece>
        {column.title}
      </Words>
    </View>
  );
  return (
    <View ref={area} onLayout={(e) => setRoom(e.nativeEvent.layout.width)} style={{ flex: 1, minHeight: 0 }}>
      {room ? (
        <Surface
          ref={surface}
          role="table"
          label={w.tableName}
          width={width}
          pane={pane}
          head={{
            height: head,
            draw: (still) => (
              <View role="row" style={{ flexDirection: 'row', height: head, borderBottomWidth: 1, borderColor: c.planned }}>
                <Animated.View style={[{ flexDirection: 'row', width: pane, height: head - 1, backgroundColor: c.paper, zIndex: 2 }, web({ position: 'sticky', insetInlineStart: 0 }), still]}>
                  {pick ? (
                    <View role="columnheader" style={{ width: pick }}>
                      <Heard>{w.chooseSeveral}</Heard>
                    </View>
                  ) : null}
                  {columns.slice(0, pins).map(title)}
                </Animated.View>
                {columns.slice(pins).map((column, i) => title(column, i + pins))}
              </View>
            ),
          }}
          ids={rows.map((row) => row.task.id)}
          line={line}
          after={
            pieces ? (
              <View style={[{ width: Math.min(room, 760), paddingTop: 14, paddingBottom: foot ? 0 : 28, gap: 4 }, web({ position: 'sticky', insetInlineStart: 0 })]}>
                <Words as="small" tone="mute">
                  {w.tableNote}
                </Words>
                {plan.canEdit && !touch ? (
                  <Words as="small" tone="mute">
                    {w.editHow}
                  </Words>
                ) : null}
              </View>
            ) : null
          }
          opensAt={0}
          more={wide}
          placeKey="table"
          place={p.place}
          inSight={p.naming ? NEW_ROW : null}
        />
      ) : null}
    </View>
  );
}

interface TableRowProps {
  row: ScheduleRow;
  index: number;
  columns: readonly Column[];
  cells: readonly ViewStyle[];
  pick: number;
  pins: number;
  pane: number;
  room: number;
  w: ScheduleWords;
  faces: Faces;
  locale: Locale;
  today: string;
  reading: GanttReading;
  touch: boolean;
  plan: TableProps['plan'];
  height: number;
  chosen: boolean;
  changed: boolean;
  current: boolean;
  editing: Cell | null;
  detailOf: TableProps['detailOf'];
  /** It is the row a new piece is named in. */
  naming: ReactNode;
  still?: Still | undefined;
  onOpen: (id: string) => void;
  onFold: (id: string) => void;
  onChoose: (id: string, how: 'toggle' | 'range') => void;
  onCurrent: (id: string) => void;
  onEdit: (at: CellAt | null) => void;
  onLeave: (cell: Cell, text: string | null, next: Leaving) => void;
}

/** What can be heard and drawn of a row changes only with these; the ways out of it always do the same. */
const same = (a: TableRowProps, b: TableRowProps) =>
  a.columns === b.columns &&
  a.cells === b.cells &&
  a.pane === b.pane &&
  a.room === b.room &&
  a.w === b.w &&
  a.faces === b.faces &&
  a.today === b.today &&
  a.reading === b.reading &&
  a.height === b.height &&
  a.chosen === b.chosen &&
  a.changed === b.changed &&
  a.current === b.current &&
  a.editing === b.editing &&
  a.detailOf === b.detailOf &&
  !a.naming &&
  !b.naming &&
  a.plan.canEdit === b.plan.canEdit &&
  a.index === b.index &&
  a.row.folded === b.row.folded &&
  (a.row === b.row || (a.row.task === b.row.task && a.row.waits.join() === b.row.waits.join() && a.row.owners.join() === b.row.owners.join() && a.row.phase?.done === b.row.phase?.done));

const TableRow = memo(function TableRow(p: TableRowProps) {
  const { row, columns, cells, pick, pins, pane, w, faces, locale, height, chosen, plan, reading } = p;
  const { c, scale } = useLook();
  const { task, phase } = row;
  const { id } = task;
  const washes = useWashes();
  const wash = chosen ? null : washOf(task, p.today);
  const own = chosen ? c.fill : p.changed ? c.quiet : null;
  const ground = washes.on(own ?? c.paper, wash);
  // A picture over the ground lets what a pointer makes of the row lie under the wash.
  const under = isWeb ? { ...(own ? { backgroundColor: own } : null), ...(wash ? web({ backgroundImage: `linear-gradient(${washes.tint(wash)},${washes.tint(wash)})` }) : null) } : { backgroundColor: ground };
  const quiet = (words: string, tone: 'mute' | 'ink' | 'lateInk' = 'mute') => <Text style={{ ...faces.of('small', '400', locale), color: c[tone] }}>{runs(faces, words, 'small', '400')}</Text>;
  const said = (words: string, tone: 'mute' | 'ink' | 'lateInk' = 'ink', weight: '400' | '500' | '600' = '400') => <Text style={{ ...faces.of('note', weight, locale), color: c[tone] }}>{runs(faces, words, 'note', weight)}</Text>;
  const stop = { onFocus: () => p.onCurrent(id), tabIndex: p.current ? 0 : -1, ...mark({ row: id }) } as const;
  const shell: ViewStyle[] = [{ minHeight: height, flexDirection: 'row', borderBottomWidth: 1, borderColor: c.hair, ...under }, web({ contentVisibility: 'auto', containIntrinsicSize: `auto ${height}px`, containIntrinsicWidth: `${cells.reduce((sum, x) => sum + (x.width as number), pick)}px` }) as ViewStyle];

  const editor = (cell: Cell, end: boolean): ReactNode => (
    <Editor key={cell} began={task} cell={cell} label={w.fill(w.edit, { column: columns.find((x) => x.id === cell)!.title, name: task.name })} locale={locale} end={end} ltr={cell === 'after'} onLeave={(text, next) => p.onLeave(cell, text, next)} />
  );

  if (phase) {
    const [from, to] = [dayNumber(task.start), dayNumber(task.finish)];
    const days = reading === 'today' && row.work.now ? row.work.now : [row.work.began ?? from, row.work.ended ?? to];
    const iso = (n: number) => new Date(n * 86_400_000).toISOString().slice(0, 10);
    const opens = heardAs(w.named(w.openPhase, task.name));
    return (
      <View role="row" style={shell} {...mark({ line: id })} {...domProps({ 'aria-rowindex': p.index + 2 })}>
        <Names
          still={p.still}
          role="cell"
          style={[{ width: Math.min(p.room, pane + 400), minHeight: height + 4, flexDirection: 'row', alignItems: 'center', gap: 14, paddingStart: indentOf(row) }, web({ position: 'sticky', insetInlineStart: 0 })]}
          cell={plan.canEdit ? `${id}:name` : undefined}
        >
          {p.editing === 'name' ? (
            <View style={{ flex: 1, maxWidth: 420 }}>{editor('name', false)}</View>
          ) : (
            <>
              <Target
                to={{ onPress: () => (row.holds ? p.onFold(id) : p.onOpen(id)) }}
                ring="inside"
                aria-expanded={row.holds ? !row.folded : undefined}
                aria-label={`${task.name}. ${[w.between(iso(days[0]!), iso(days[1]!)), w.phase(phase.done, phase.all)].filter(Boolean).join(w.comma)}`}
                {...stop}
                style={{ minHeight: p.touch ? 44 : 32, flexDirection: 'row', alignItems: 'center', gap: 8, flexShrink: 1 }}
              >
                {({ hovered }) => (
                  <>
                    <View style={{ width: 12 }}>{row.holds ? <Icon icon={row.folded ? CaretRightIcon : CaretDownIcon} weight="bold" directional={row.folded} size={12} color={c.mute} /> : null}</View>
                    <Name faces={faces} name={task.name} weight="600" hovered={hovered} />
                  </>
                )}
              </Target>
              {/* Its name folds it, so its days are what opens it. */}
              <Target to={{ onPress: () => p.onOpen(id) }} ring="inside" tabIndex={-1} aria-label={opens.label} style={{ minHeight: p.touch ? 44 : 32, flexDirection: 'row', alignItems: 'center', gap: 14 }}>
                {opens.words}
                {said(w.between(iso(days[0]!), iso(days[1]!)), 'mute')}
                {phase.done ? said(w.phase(phase.done, phase.all), 'mute') : null}
              </Target>
            </>
          )}
        </Names>
      </View>
    );
  }

  const [start, finish] = daysOf(row, reading);
  const past = endsLate(row, reading, w);
  const done = task.status === 'done';
  const inside = (column: Column): ReactNode => {
    switch (column.id) {
      case 'n':
        return p.naming ? null : said(String(task.row), 'mute');
      case 'name':
        if (p.naming) return <View style={{ paddingStart: indentOf(row) }}>{p.naming}</View>;
        return (
          <Target
            to={{ onPress: () => p.onOpen(id) }}
            {...stop}
            style={{ minHeight: p.touch ? 44 : 32, justifyContent: 'center', paddingStart: indentOf(row) }}
          >
            {({ hovered }) => <Name faces={faces} name={task.name} weight="500" hovered={hovered} />}
          </Target>
        );
      case 'state': {
        const how = standingToday(row, p.today, w);
        return (
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <View style={{ width: 16, height: 20 * scale, alignItems: 'center', justifyContent: 'center' }}>
              <Stone state={how.stone} fixed />
            </View>
            <View style={{ flexShrink: 1 }}>
              {said(how.words, how.tone, how.tone === 'lateInk' ? '600' : '400')}
              {how.why ? quiet(how.why) : null}
              {how.also ? quiet(how.also) : null}
            </View>
          </View>
        );
      }
      case 'sprint':
        return said(p.detailOf?.(row) ?? '', 'mute');
      case 'start':
        return said(w.day(start));
      case 'finish':
        return (
          <View style={{ alignItems: 'flex-end' }}>
            {said(w.day(finish), 'ink', past ? '600' : '400')}
            {past ? quiet(past, 'lateInk') : done && finish !== task.finish ? quiet(w.fill(w.plannedOn, { date: w.day(task.finish) })) : null}
          </View>
        );
      case 'due': {
        // The day late counts from, as every list of tasks has it: in grey where it is the plan's own finish and no contract date.
        const due = done ? null : dueOf(task);
        if (due)
          return (
            <View style={{ alignItems: 'flex-end' }}>
              {said(w.dueDays(due))}
              {due.off ? quiet(w.workingBy(due.off)) : null}
            </View>
          );
        return !done && !task.summary && task.due ? said(w.day(task.due), 'mute') : null;
      }
      case 'who':
        return row.owners.length ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <View aria-hidden style={{ flexDirection: 'row' }}>
              {row.owners.slice(0, 2).map((name, i) => (
                <View key={name} style={{ marginStart: i ? -10 : 0, borderRadius: 16, boxShadow: `0 0 0 1.5px ${chosen ? c.paper : ground}` }}>
                  <Face initials={initialsOf(name)} side={row.sides[i]} size="small" />
                </View>
              ))}
            </View>
            <View style={{ flexShrink: 1 }}>{said(w.names(row.owners, row.owners.length > 1))}</View>
          </View>
        ) : (
          said(w.phone.nobody, 'mute')
        );
      case 'done':
        return !task.milestone && task.percentComplete ? said(startedText(locale, task.percentComplete) ?? w.percent(task.percentComplete)) : null;
      case 'length':
        return task.milestone ? said(w.milestone, 'mute') : said(w.count(w.days, task.duration));
      case 'after':
        return task.predecessors ? (
          <Text {...domProps({ dir: 'ltr' })} style={{ ...faces.of('note', '400', 'en'), color: c.ink, textAlign: begins(faces.dir === 'rtl'), fontVariant: ['tabular-nums'] }}>
            {task.predecessors}
          </Text>
        ) : null;
      case 'room':
        return done || task.delivered ? null : task.totalSlack > 0 ? said(w.count(w.days, task.totalSlack)) : said(w.noRoom, 'mute');
    }
  };
  const cell = (column: Column, i: number) => {
    const changes = !p.naming && isEditable(column.id) && canChange(task, column.id, plan);
    const open = changes && p.editing === column.id;
    return (
      <View key={column.id} role={column.id === 'name' ? 'rowheader' : 'cell'} style={[cells[i]!, { paddingVertical: p.touch ? 4 : 6 }, open ? { paddingStart: 0, paddingEnd: 8 } : null, changes && !open ? web({ cursor: column.id === 'name' ? undefined : 'cell' }) : null]} {...(changes ? mark({ cell: `${id}:${column.id}` }) : null)}>
        {open ? editor(column.id as Cell, !!column.end) : inside(column)}
      </View>
    );
  };
  return (
    <View role="row" aria-selected={plan.canEdit && !p.naming ? chosen : undefined} style={shell} {...mark({ line: id })} {...domProps({ 'aria-rowindex': p.index + 2 })}>
      <Names still={p.still} style={[{ flexDirection: 'row', width: pane, backgroundColor: ground, zIndex: 3 }, web({ position: 'sticky', insetInlineStart: 0 })]}>
        {pick ? (
          <View role="cell" style={{ width: pick, justifyContent: 'center' }}>
            {p.naming ? null : <Ring on={chosen} always={p.touch} label={w.named(w.choose, task.name)} onPress={() => p.onChoose(id, 'toggle')} />}
          </View>
        ) : null}
        {columns.slice(0, pins).map(cell)}
      </Names>
      {columns.slice(pins).map((column, i) => cell(column, i + pins))}
    </View>
  );
}, same);

/** Where a cell is left for: its own row, the next cell or the one before, or wherever was pressed. */
type Leaving = 'stay' | 'on' | 'back' | 'gone';

/** A cell while it is changed: Enter and leaving it save, Escape lets go, Tab goes on. */
function Editor({ began, cell, label, locale, end, ltr, onLeave }: { began: PlanTask; cell: Cell; label: string; locale: Locale; end: boolean; ltr: boolean; onLeave: (text: string | null, next: Leaving) => void }) {
  const [text, setText] = useState(() => textOf(began, cell, locale));
  const left = useRef(false);
  const leave = (save: boolean, next: Leaving) => {
    if (left.current) return;
    left.current = true;
    onLeave(save ? text : null, next);
  };
  return (
    <CellInput
      end={end}
      ltr={ltr}
      value={text}
      onChangeText={setText}
      {...opensSelected()}
      aria-label={label}
      onBlur={() => leave(true, 'gone')}
      onSubmitEditing={() => leave(true, 'stay')}
      onKeyPress={(e) => {
        const { key, shiftKey } = e.nativeEvent as typeof e.nativeEvent & { shiftKey?: boolean };
        if (key === 'Escape') leave(false, 'stay');
        if (key !== 'Tab') return;
        e.preventDefault();
        leave(true, shiftKey ? 'back' : 'on');
      }}
    />
  );
}
