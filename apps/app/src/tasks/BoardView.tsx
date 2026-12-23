import { useMemo, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { ScrollView, View } from 'react-native';
import { taskPanelWords, type SayPart, type TaskPanelWords } from '@almodeer/i18n';
import { corners } from '@almodeer/tokens';
import { Face, Stone } from '../drawings/marks';
import { edge } from '../kit/edge';
import { Ground } from '../kit/Ground';
import { useLook } from '../kit/look';
import { Act, Acts, Menu } from '../kit/parts';
import { useLanding, usePlace } from '../kit/parts/landing';
import { Target, type TargetNode } from '../kit/Target';
import { Words } from '../kit/Words';
import { useFootRoom } from '../kit/Workbench';
import { mark } from '../schedule/mark';
import { useFaces, type Faces } from '../schedule/type';
import { endedOn } from '../schedule/work';
import { ownersOf, sayingOf } from '../task/view';
import { initialsOf } from '../ui';
import { Icon } from '../ui/Icon';
import { DotsThreeIcon } from '../ui/icons';
import { domProps, web } from '../ui/web';
import { boardOf, COLUMNS, inColumn, lanesOf, type Board, type Column, type Row, type Stack } from './board';
import { CardStyle } from './CardStyle';
import { sideOf } from './FilterTools';
import { FacesOf, LEVEL, MilestoneOf, PieceRow, Unfold } from './pieces';
import { dueOf, lineOf } from './say';
import { useCardDrag } from './useCardDrag';
import type { TasksPage } from './useTasks';

/** A column shows this many of a kind before it asks. */
const LONG = 20;
/** Of a stack: what is late, up to this many, or its first few. */
const LATE = 5;
const FEW = 3;
/** Room round the board, so that no card's shadow is cut at its edge. */
const AIR = 16;
const GAP = 28;

interface Part {
  page: TasksPage;
  faces: Faces;
  panel: TaskPanelWords;
}

/** What waits, what can start, what is under way and what is done. A card is moved by its menu or pulled to a column. */
export function BoardView({ page, after }: { page: TasksPage; after: ReactNode }) {
  const { w, phone, board, column, filters, snapshot, move, showDone, doneShown, rows } = page;
  const { touch, float, c, locale } = useLook();
  const faces = useFaces();
  const foot = useFootRoom();
  const area = useRef<ComponentRef<typeof View>>(null);
  const panel = useMemo(() => taskPanelWords(locale, snapshot.today), [locale, snapshot.today]);
  useCardDrag(area, (id, to) => {
    const row = page.every.get(id);
    if (row && page.may(row.task)) void move(row.task, to);
  });
  const part: Part = { page, faces, panel };
  const lanes = useMemo(
    () =>
      filters.group
        ? lanesOf(
            rows,
            filters.group,
            snapshot.people,
            snapshot.tasks.filter((task) => task.summary && task.parentId === null),
            page.phaseOf,
          ).map((lane) => ({ ...lane, board: boardOf(lane.rows, page.every, page.held, snapshot.today) }))
        : null,
    [filters.group, rows, snapshot, page.phaseOf, page.every, page.held],
  );
  const laneName = (name: string | null) => name ?? (filters.group === 'person' ? w.narrow.nobody : w.list.outside);

  const style = <CardStyle lifted={float} over={c.ink} quiet={!touch} />;

  if (phone) {
    const held = lanes ? lanes.filter((lane) => inColumn(lane.board, column)) : null;
    return (
      <View ref={area} style={{ paddingTop: 10 }}>
        {style}
        {!inColumn(board, column) ? (
          <Words tone="mute" style={{ paddingVertical: 16 }}>
            {w.noneHere}
          </Words>
        ) : held ? (
          held.map((lane, i) => (
            <View key={lane.id} style={{ marginTop: i ? 28 : 6, gap: 8 }}>
              <LaneName page={page} id={lane.id} name={laneName(lane.name)} />
              <InColumn {...part} board={lane.board} column={column} />
            </View>
          ))
        ) : (
          <InColumn {...part} board={board} column={column} />
        )}
        {after}
      </View>
    );
  }

  const empty = COLUMNS.filter((id) => !inColumn(board, id));
  // What ended lately stands in the column. The rest is behind its count until it is asked for, or is all there is.
  const open = doneShown || empty.length === 2;
  const thin = (id: Column) => empty.includes(id) || (id === 'done' && !open && !board.recent.length);
  const columns = (of: Board, lane?: string) => <Columns {...part} board={of} lane={lane} thin={thin} open={open} onDone={() => showDone(!doneShown)} />;
  return (
    <ScrollView style={{ flex: 1, marginHorizontal: -AIR }} contentContainerStyle={{ paddingHorizontal: AIR, paddingTop: 4, paddingBottom: 40 + foot }}>
      {style}
      <View ref={area} aria-label={w.board.label} role="group">
        {lanes
          ? lanes.map((lane, i) => (
              <View key={lane.id} style={{ marginTop: i ? 34 : 10 }}>
                <LaneName page={page} id={lane.id} name={laneName(lane.name)} />
                {columns(lane.board, laneName(lane.name))}
              </View>
            ))
          : columns(board)}
      </View>
      {after}
    </ScrollView>
  );
}

function LaneName({ page, id, name }: { page: TasksPage; id: string; name: string }) {
  const person = page.filters.group === 'person' ? page.snapshot.people.find((p) => p.id === id) : undefined;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
      {page.filters.group === 'person' ? <Face {...(person ? { initials: initialsOf(person.name), side: sideOf(person, page.snapshot.myPersonId) } : {})} size="small" /> : null}
      <Words as="name" heading={2} record={person || page.filters.group === 'phase' ? true : undefined}>
        {name}
      </Words>
    </View>
  );
}

function Columns({ board, lane, thin, open, onDone, ...part }: Part & { board: Board; /** The row of the board they stand in, where it has rows. */ lane: string | undefined; thin: (id: Column) => boolean; open: boolean; onDone: () => void }) {
  const { layout, scale } = useLook();
  const { w } = part.page;
  const narrow = 96 * Math.min(scale, 1.6);
  const older = board.done.length - board.recent.length;
  const told = part.page.filters.group !== 'person';
  const drawn = (id: Column, style?: object) => (
    <Column
      key={id}
      id={id}
      count={told ? inColumn(board, id) : null}
      name={w.schedule.statuses[id]}
      thin={thin(id)}
      lane={lane}
      style={[thin(id) && (layout === 'desktop' || id === 'not_started') ? { width: narrow } : layout === 'desktop' || id === 'not_started' ? { flex: 1, minWidth: 0 } : null, style ?? null]}
    >
      {id === 'done' && !open ? <DoneRows rows={board.recent} page={part.page} faces={part.faces} /> : <InColumn {...part} board={board} column={id} />}
      {id === 'done' && older && (!open || part.page.doneShown) ? (
        <Unfold id="board-done" open={open} caret={open || board.recent.length > 0} onPress={onDone} landing="board-done">
          {open ? w.board.hide : told ? w.count(board.recent.length ? w.board.more : w.board.show, older) : w.board.showDone}
        </Unfold>
      ) : null}
    </Column>
  );
  if (layout === 'desktop') return <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: GAP }}>{COLUMNS.map((id) => drawn(id))}</View>;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: GAP }}>
      {drawn('not_started')}
      <View style={{ flex: 1, minWidth: 0 }}>
        {drawn('in_progress')}
        {drawn('done', { paddingTop: 20 })}
      </View>
    </View>
  );
}

function Column({ id, name, count, thin, lane, style, children }: { id: Column; name: string; /** Nothing where the work is one person's: nobody's is counted. */ count: number | null; thin: boolean; lane: string | undefined; style: object; children: ReactNode }) {
  const { c } = useLook();
  return (
    <View role="region" aria-label={lane === undefined ? name : `${lane}: ${name}`} {...mark({ column: id })} style={style}>
      <View style={[{ flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 48, backgroundColor: c.paper }, web({ position: 'sticky', top: -4, zIndex: 3 })]}>
        <Words weight={thin ? '500' : '600'} tone={thin ? 'mute' : 'ink'} heading={lane === undefined ? 2 : 3} balance={false}>
          {name}
        </Words>
        {count === null ? null : (
          <Words as="note" tone="mute" figures>
            {String(count)}
          </Words>
        )}
      </View>
      {children}
    </View>
  );
}

/** A quiet heading inside a column, with how many stand under it. */
function Under({ words, count, first }: { words: string; count: number | null; first: boolean }) {
  return (
    <View style={{ paddingTop: first ? 4 : 18, paddingBottom: 10 }}>
      <Words as="note" weight="400" tone="mute" heading={3} balance={false}>
        {count === null ? words : `${words} ${count}`}
      </Words>
    </View>
  );
}

function InColumn({ board, column, ...part }: Part & { board: Board; column: Column }) {
  const { page, faces } = part;
  const { w, today } = page;
  const quiet = (words: string) => (
    <Words as="note" tone="mute" piece>
      {words}
    </Words>
  );
  if (column === 'done') return <DoneRows rows={board.done} page={page} faces={faces} />;
  if (column === 'in_progress') return <Cards rows={board.doing} page={page} card={(row) => <Going key={row.task.id} row={row} {...part} />} />;
  const { waiting, toStart, can } = board;
  const told = (count: number) => (page.filters.group === 'person' ? null : count);
  const due = (row: Row) => {
    const on = dueOf(row, w);
    return quiet(on ? w.fill(w.list.dueStart, { date: on }) : w.fill(w.list.plannedStart, { date: w.day(row.task.finish) }));
  };
  return (
    <>
      {toStart.length ? (
        <>
          <Under words={w.filters.toStart} count={told(toStart.length)} first />
          <Cards rows={toStart} page={page} card={(row) => <Card key={row.task.id} row={row} page={page} end={due(row)} body={<Line parts={lineOf(row, today, w).slice(0, 1)} />} />} />
        </>
      ) : null}
      {waiting.count ? (
        <>
          <Under words={w.board.waiting} count={told(waiting.count)} first={!toStart.length} />
          <View style={{ gap: 14 }}>
            {waiting.given.map((row) => (
              <Card key={row.task.id} row={row} page={page} body={<Line parts={lineOf(row, today, w)} />} />
            ))}
            {waiting.stacks.map((stack) => (
              <Behind key={stack.root.task.id} stack={stack} page={page} faces={faces} />
            ))}
          </View>
        </>
      ) : null}
      {can.length ? (
        <>
          <Under words={w.board.can} count={told(can.length)} first={!toStart.length && !waiting.count} />
          <Cards rows={can} page={page} card={(row) => <Card key={row.task.id} row={row} page={page} end={due(row)} />} />
        </>
      ) : null}
    </>
  );
}

/** Cards under each other, the first of them until all are asked for. */
function Cards({ rows, page: { w }, card }: { rows: readonly Row[]; page: TasksPage; card: (row: Row) => ReactNode }) {
  const [all, setAll] = useState(false);
  const shown = all ? rows : rows.slice(0, LONG);
  return (
    <View style={{ gap: 12 }}>
      {shown.map(card)}
      {rows.length > LONG ? (
        <Acts>
          <Act small onPress={() => setAll(!all)}>
            {all ? w.board.fewer : w.count(w.board.more, rows.length - LONG)}
          </Act>
        </Acts>
      ) : null}
    </View>
  );
}

function Line({ parts }: { parts: readonly SayPart[] }) {
  return (
    <Words as="note" style={{ marginTop: 6 }}>
      {parts.map((part, i) => (
        <Words key={i} tone={part.tone} weight={part.weight}>
          {part.words}
        </Words>
      ))}
    </Words>
  );
}

/** A piece of work that somebody can move: the whole card opens it, and its corner moves it. */
function Card({ row, page, body, end }: { row: Row; page: TasksPage; body?: ReactNode; end?: ReactNode }) {
  const { lift } = useLook();
  const { w, may, openTask } = page;
  const { task } = row;
  const place = usePlace<TargetNode>(`task:${task.id}`);
  const moves = may(task);
  return (
    <Ground of="raised" {...mark(moves ? { card: task.id } : { card: '' })} style={{ borderRadius: corners.card, boxShadow: lift, paddingTop: 14, paddingHorizontal: 16, paddingBottom: 12 }}>
      <View style={[LEVEL, { flexDirection: 'row', gap: 8, minHeight: 24, paddingEnd: moves ? 28 : 0 }]}>
        <MilestoneOf row={row} />
        <Target ref={place} to={{ onPress: () => openTask(task.id) }} style={[LEVEL, { flex: 1, minWidth: 0 }]}>
          <Words record="whole" weight="500" tight>
            {task.name}
          </Words>
          <View style={{ position: 'absolute', top: 0, bottom: 0, start: 0, end: 0, zIndex: 1 }} />
        </Target>
      </View>
      {body}
      <View style={[LEVEL, { marginTop: 12, minHeight: 32, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 10 }]}>
        <View style={[LEVEL, { flexDirection: 'row', alignItems: 'center', gap: 10, flexShrink: 1 }]}>
          <FacesOf row={row} beside />
          <Words as="note" tone={row.owners.length ? 'ink' : 'mute'} style={{ flexShrink: 1 }}>
            {row.owners.length ? w.names(row.owners, row.owners.length > 1) : w.narrow.nobody}
          </Words>
        </View>
        {end ? <View style={{ zIndex: 2 }}>{end}</View> : null}
      </View>
      {moves ? (
        <View style={{ position: 'absolute', top: 4, end: 4, zIndex: 2 }}>
          <MoveMenu row={row} page={page} />
        </View>
      ) : null}
    </Ground>
  );
}

function MoveMenu({ row: { task }, page }: { row: Row; page: TasksPage }) {
  const { w, move, doneShown, phone } = page;
  const { touch } = useLook();
  const land = useLanding();
  const label = w.named(w.move, task.name);
  const to = async (status: Column) => {
    if (status === task.status || !(await move(task, status))) return;
    // Where the card isn't shown, the keyboard goes to what shows it.
    if (status === 'done' && !doneShown && !phone) land('board-done');
  };
  return (
    <Menu
      label={label}
      button={({ opens, onPress }) => <MoveButton id={task.id} label={label} open={opens.open} size={touch ? 44 : 40} onPress={onPress} />}
      groups={[COLUMNS.map((status) => ({ words: w.schedule.statuses[status], on: status === task.status, onPress: () => void to(status) }))]}
    />
  );
}

function MoveButton({ id, label, open, size, onPress }: { id: string; label: string; open: boolean; size: number; onPress: () => void }) {
  const { c, touch } = useLook();
  const place = usePlace<TargetNode>(`move:${id}`);
  return (
    <Target
      ref={place}
      to={{ onPress }}
      aria-label={label}
      aria-expanded={open}
      {...domProps({ 'aria-haspopup': 'menu' })}
      {...mark({ more: '' })}
      style={({ hovered }) => ({ width: size, height: size, alignItems: 'center', justifyContent: 'center', borderRadius: corners.field, backgroundColor: hovered || open ? c.hover : undefined })}
    >
      <Icon icon={DotsThreeIcon} weight="bold" size={18} color={touch ? c.mute : c.ink} />
    </Target>
  );
}

/** Work under way: how much of it is done, how late it is, what its owner last said, and what waits behind it. */
function Going({ row, page, panel }: Part & { row: Row }) {
  const { c } = useLook();
  const { w, today, behind, snapshot, commitments } = page;
  const { task } = row;
  const share = task.percentComplete;
  const line = lineOf(row, today, w);
  const [stands, ...rest] = line;
  const waiters = behind.get(task.id) ?? 0;
  const owners = ownersOf(task, snapshot, commitments?.commitments.find((x) => x.taskId === task.id) ?? null);
  const said = owners.map((o) => ({ o, words: sayingOf(o, today, panel) })).filter((x) => x.words !== null);
  return (
    <Card
      row={row}
      page={page}
      body={
        <View style={{ marginTop: 14, gap: 8 }}>
          <View aria-hidden style={[{ height: 10, borderRadius: 5 }, edge(c.control)]}>
            {share > 0 ? <View style={{ height: 10, minWidth: 10, width: `${share}%`, borderRadius: 5, backgroundColor: c.ink }} /> : null}
          </View>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', columnGap: 12 }}>
            <Words as="note" piece>
              {w.schedule.share(share)}
            </Words>
            <Words as="note" tone={stands!.tone} weight={stands!.weight} piece>
              {stands!.words}
            </Words>
          </View>
          {task.late || !rest.length ? null : <Line parts={rest.map((x, i) => (i ? x : { ...x, words: x.words.replace(w.comma, '') }))} />}
          {said.map(({ o, words }) => (
            <Words key={o.id} as="small" tone="mute">
              {owners.length > 1 ? `${o.name}: ${words}` : words}
            </Words>
          ))}
        </View>
      }
      end={
        waiters && page.commitments ? (
          <Act small href={task.assignees[0] ? `/run/commitments?who=${task.assignees[0].personId}` : '/run/commitments'}>
            {w.count(w.board.wait, waiters)}
          </Act>
        ) : null
      }
    />
  );
}

/** All that waits behind one piece: one stack, with what is late on top of it. */
function Behind({ stack: { root, rows, late }, page, faces }: { stack: Stack; page: TasksPage; faces: Faces }) {
  const { lift } = useLook();
  const { w, today, may, openTask } = page;
  const [open, setOpen] = useState(false);
  const few = late ? Math.min(late, LATE) : FEW;
  const shown = open ? rows : rows.slice(0, few);
  const left = rows.length - few;
  const deep = rows.length > shown.length;
  const [before, after] = w.board.behind.split('{name}');
  const under = (inset: number, bottom: number) => (
    <View aria-hidden style={{ position: 'absolute', start: inset, end: inset, bottom, height: 20 }}>
      <Ground of="raised" style={{ flex: 1, borderBottomStartRadius: corners.card, borderBottomEndRadius: corners.card, boxShadow: lift }} />
    </View>
  );
  return (
    <View style={deep ? { marginBottom: 14 } : null}>
      {deep ? under(20, -12) : null}
      {deep ? under(10, -6) : null}
      <Ground of="raised" style={{ borderRadius: corners.card, boxShadow: lift, paddingTop: 14, paddingHorizontal: 16, paddingBottom: 10 }}>
        <Words as="note" tone="mute">
          {before}
          <Words weight="600" tone="ink" record="whole">
            {root.task.name}
          </Words>
          {after}
        </Words>
        <View role="list" aria-label={w.named(w.board.behind, root.task.name)} id={`stack-${root.task.id}`}>
          {shown.map((row, i) => (
            <PieceRow
              key={row.task.id}
              row={row}
              faces={faces}
              first={i === 0}
              pulls={may(row.task)}
              line={row.task.late ? lineOf(row, today, w, { behind: root.task.name }) : undefined}
              end={row.task.late ? null : <DueEnd row={row} page={page} />}
              onOpen={openTask}
            />
          ))}
        </View>
        {left > 0 ? (
          <Unfold id={`stack-${root.task.id}`} open={open} onPress={() => setOpen(!open)}>
            {open ? w.board.fewer : w.count(w.board.more, left)}
          </Unfold>
        ) : null}
      </Ground>
    </View>
  );
}

function DueEnd({ row, page: { w } }: { row: Row; page: TasksPage }) {
  const due = dueOf(row, w);
  return (
    <Words as="note" tone="mute" piece>
      {due ? w.fill(w.list.due, { date: due }) : w.fill(w.list.planned, { date: w.day(row.task.finish) })}
    </Words>
  );
}

function DoneRows({ rows, page: { w, openTask, may }, faces }: { rows: readonly Row[]; page: TasksPage; faces: Faces }) {
  const [all, setAll] = useState(false);
  if (!rows.length) return null;
  const shown = all ? rows : rows.slice(0, LONG);
  return (
    <View id="board-done">
      <View role="list" aria-label={w.schedule.statuses.done}>
        {shown.map((row, i) => {
          const on = endedOn(row.task);
          return (
            <PieceRow
              key={row.task.id}
              row={row}
              faces={faces}
              first={i === 0}
              pulls={may(row.task)}
              lead={<Stone state="done" />}
              end={
                on ? (
                  <Words as="note" tone="mute" piece>
                    {w.day(on)}
                  </Words>
                ) : null
              }
              onOpen={openTask}
            />
          );
        })}
      </View>
      {rows.length > LONG ? (
        <Acts>
          <Act small onPress={() => setAll(!all)}>
            {all ? w.board.fewer : w.count(w.board.more, rows.length - LONG)}
          </Act>
        </Acts>
      ) : null}
    </View>
  );
}
