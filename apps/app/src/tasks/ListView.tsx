import { memo, useMemo, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { ScrollView, View } from 'react-native';
import { Brought } from '../drafts/Brought';
import { Stone, Stones } from '../drawings/marks';
import { Heard } from '../kit/Heard';
import { useLook } from '../kit/look';
import { Act, Acts, Field, Tool, Unfolds } from '../kit/parts';
import { usePlace } from '../kit/parts/landing';
import { Target, type TargetNode } from '../kit/Target';
import { Words } from '../kit/Words';
import { useFootRoom } from '../kit/Workbench';
import { faultOf, saveErrorText } from '../lib/readErrorText';
import { useNextName } from '../plan/useNextName';
import { mark, useRowPresses } from '../schedule/mark';
import { RowStyle } from '../schedule/RowStyle';
import { Ring } from '../schedule/TimelineRow';
import { Name, Parts, useFaces, type Faces } from '../schedule/type';
import { endedOn, ownDue, standingOf } from '../schedule/work';
import { RefusedLines } from '../sprints/RefusedLines';
import { useTypedLines } from '../sprints/useTypedLines';
import { useWidthOnPaper } from '../theme/sheet';
import { Icon } from '../ui/Icon';
import { ArrowDownIcon, ArrowUpIcon, CaretDownIcon, CaretRightIcon, PlusIcon } from '../ui/icons';
import { domProps, web } from '../ui/web';
import type { Row } from './board';
import type { ListColumn, PhaseGroup } from './list';
import { FacesOf, LEVEL, MilestoneOf, Tick } from './pieces';
import { dueOf, lineOf, plannedLate } from './say';
import { useListKeys } from './useListKeys';
import type { TasksPage } from './useTasks';

/** A drawing of a phase's pieces holds about this many; a longer one is said in words. */
const STONES = 24;
/** Before a milestone's name stands its stone. */
const STONE = 20;

interface Shape {
  columns: { id: ListColumn; words: string; width: number; end?: boolean }[];
  tick: number;
  /** The room of a tablet: faces without names, and no column for what a piece waits for. */
  mid: boolean;
}

/**
 * Which columns there is room for, with the reader's own letters; null where rows read better under each other, as on a phone.
 * `longest`: how wide the names would stand on one line. The state gives them what it can spare, and has what they leave.
 */
function shapeOf(room: number, scale: number, longest: number, w: TasksPage['w']): Shape | null {
  const k = Math.min(scale, 1.7);
  const of = (mid: boolean, wide: { state: number; due: number; person: number; waits: number; name: number }, least: number, most: number): Shape | null => {
    const tick = 52;
    const left = room - tick - (wide.due + wide.person + wide.waits) * k;
    if (left - wide.state * k < wide.name * k) return null;
    const state = Math.min(most * k, Math.max(least * k, left - longest));
    const c = w.schedule.columns;
    return {
      tick,
      mid,
      columns: [
        { id: 'name', words: c.name, width: left - state },
        { id: 'state', words: c.state, width: state },
        { id: 'due', words: c.due, width: wide.due * k, end: true },
        { id: 'person', words: w.list.person, width: wide.person * k },
        ...(wide.waits ? [{ id: 'waits' as const, words: w.list.waitsFor, width: wide.waits * k }] : []),
      ],
    };
  };
  return of(false, { state: 252, due: 130, person: 188, waits: 218, name: 220 }, 180, 252) ?? of(true, { state: 232, due: 100, person: 96, waits: 0, name: 180 }, 232, 340);
}

/** Every piece by its phase. Each phase says how it stands; those that are over, or still ahead, are folded. A phone's list and a wide one are two, each with its own keys and presses, so that both still work after a tablet is turned. */
export function ListView(props: ListProps) {
  return <List key={props.page.phone ? 'phone' : 'wide'} {...props} />;
}

interface ListProps {
  page: TasksPage;
  after: ReactNode;
}

function List({ page, after }: ListProps) {
  const { phone, groups, choose, canEdit } = page;
  const { c, scale } = useLook();
  const [room, setRoom] = useState(0);
  const area = useRef<ComponentRef<typeof View>>(null);
  useWidthOnPaper(area, setRoom);
  const faces = useFaces();
  const foot = useFootRoom();
  // Every name there is, so that the columns stay where they are while a filter is on.
  const longest = useMemo(() => Math.ceil(Math.max(0, ...groups.flatMap(({ all }) => all.map(({ task }) => faces.wide(task.name, 'note', '500') + (task.milestone ? STONE * scale : 0)))) + 14), [groups, faces, scale]);
  const shape = useMemo(() => (phone || !room ? null : shapeOf(room, scale, longest, page.w)), [phone, room, scale, longest, page.w]);
  useRowPresses(area, { choose: canEdit ? choose : undefined });
  useListKeys(page, area);

  const drawn = (
    <>
      <RowStyle hover={c.hover} />
      {shape ? <Heads page={page} shape={shape} /> : null}
      {groups.map((group, i) => (
        <Phase key={group.id} group={group} page={page} shape={shape} faces={faces} first={i === 0} />
      ))}
    </>
  );
  const table = { ...(shape ? { role: 'table' as const } : { role: 'group' as const }), 'aria-label': page.w.list.label };
  if (phone)
    return (
      <>
        <View ref={area} {...table}>
          {drawn}
        </View>
        {after}
      </>
    );
  return (
    <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingBottom: 28 + foot }}>
      <View ref={area} {...table} onLayout={(e) => setRoom(e.nativeEvent.layout.width)}>
        {room ? drawn : null}
      </View>
      {after}
    </ScrollView>
  );
}

function Heads({ page: { w, sort, sortBy, several }, shape }: { page: TasksPage; shape: Shape }) {
  const { c, touch } = useLook();
  const tall = touch ? 44 : 40;
  return (
    <View role="row" style={[{ flexDirection: 'row', minHeight: tall, backgroundColor: c.paper, borderBottomWidth: 1, borderColor: c.planned }, web({ position: 'sticky', top: 0, zIndex: 3 })]}>
      <View role="columnheader" style={{ width: shape.tick }}>
        <Heard>{several ? w.schedule.chooseSeveral : w.schedule.statuses.done}</Heard>
      </View>
      {shape.columns.map(({ id, words, width, end }) => {
        const on = sort?.id === id;
        return (
          <View key={id} role="columnheader" {...domProps({ 'aria-sort': on ? (sort!.down ? 'descending' : 'ascending') : 'none' })} style={{ width, paddingEnd: end ? 24 : 12 }}>
            <Target to={{ onPress: () => sortBy(id) }} ring="inside" {...domProps({ title: w.fill(w.list.sort, { column: words }) })} style={{ flex: 1, minHeight: tall, flexDirection: end ? 'row-reverse' : 'row', alignItems: 'center', gap: 5 }}>
              {({ hovered }) => (
                <>
                  <Words as="small" weight={on ? '600' : '500'} tone={on || hovered ? 'ink' : 'mute'} piece>
                    {words}
                  </Words>
                  {on ? <Icon icon={sort!.down ? ArrowDownIcon : ArrowUpIcon} size={14} color={c.ink} /> : null}
                </>
              )}
            </Target>
          </View>
        );
      })}
    </View>
  );
}

type Group = PhaseGroup & { folded: boolean };

function Phase({ group, page, shape, faces, first }: { group: Group; page: TasksPage; shape: Shape | null; faces: Faces; first: boolean }) {
  const { w, canEdit, adding, setAdding, fold, chosen, several, openTask, stand, choose, tick, may, every, today } = page;
  const { c, scale } = useLook();
  const { phase, rows, folded, id } = group;
  const place = usePlace<TargetNode>(`phase:${id}`);
  const name = phase?.name ?? w.list.outside;
  const [from, to] = group.days;
  const counted = [w.fill(w.list.phaseSaid, { done: group.done, all: group.all.length }), group.late ? w.count(w.list.phaseLate, group.late) : '', group.risk ? w.count(w.list.phaseRisk, group.risk) : ''].filter(Boolean).join(w.comma);
  const stones =
    group.stones.length <= STONES ? (
      <Stones of={group.stones} size={0.72} said={counted} />
    ) : (
      <Words as="note" tone="mute">
        {counted}
      </Words>
    );
  const closes = folded && group.closes && !shape?.mid ? group.closes : null;
  const add = () => {
    if (folded) fold(id);
    setAdding(id);
  };
  const caret = <Icon icon={folded ? CaretRightIcon : CaretDownIcon} weight="bold" directional={folded} size={12} color={c.mute} />;
  const title = (hovered: boolean) => (
    <Words weight="600" record tight style={[{ flexShrink: 1 }, hovered ? { textDecorationLine: 'underline' } : null]}>
      {name}
    </Words>
  );
  const plus = canEdit && phase ? <Tool icon={PlusIcon} label={w.named(w.list.addTo, name)} onPress={add} /> : null;
  const press = { to: { onPress: () => fold(id) }, ring: 'inside' as const, 'aria-expanded': !folded, ref: place };

  const head = shape ? (
    <View role="row">
      <View role="cell" style={{ minHeight: 48, flexDirection: 'row', flexWrap: scale >= 1.6 ? 'wrap' : 'nowrap', alignItems: 'center', alignContent: 'center', gap: 14 }}>
        <Target {...press} style={{ minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 10, flexShrink: 1 }}>
          {({ hovered }) => (
            <>
              {caret}
              {title(hovered)}
            </>
          )}
        </Target>
        {stones}
        {group.done && group.stones.length <= STONES ? (
          <View aria-hidden>
            <Words as="note" tone="mute" piece>
              {w.schedule.phase(group.done, group.all.length)}
            </Words>
          </View>
        ) : null}
        <Words as="note" tone="mute" piece>
          {w.schedule.between(from, to)}
        </Words>
        <View style={{ marginStart: 'auto', flexDirection: 'row', alignItems: 'center', gap: 8, flexShrink: 1 }}>
          {closes ? <Closing row={closes} page={page} /> : null}
          {plus}
        </View>
      </View>
    </View>
  ) : (
    <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 4 }}>
      <Target {...press} style={{ flex: 1, minWidth: 0, minHeight: 44, paddingVertical: 6 }}>
        {({ hovered }) => (
          <>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              {caret}
              <View style={{ flex: 1, minWidth: 0 }}>{title(hovered)}</View>
              <Words as="note" tone="mute" piece>
                {w.schedule.phase(group.done, group.all.length)}
              </Words>
            </View>
            <View style={{ paddingStart: 20, paddingTop: 4, paddingBottom: 5 }}>{stones}</View>
          </>
        )}
      </Target>
      {/* A phone's own button asks for the phase. A wide window whose text is large draws this list too, and keeps what its table offers. */}
      {page.phone ? null : plus}
    </View>
  );
  return (
    <View role={shape ? 'rowgroup' : 'group'} aria-label={name} style={shape ? { borderTopWidth: first ? 0 : 1, borderColor: c.hair } : { marginTop: 10, borderBottomWidth: folded ? 1 : 0, borderColor: c.hair }}>
      {head}
      <Unfolds open={!folded} role={shape ? undefined : 'list'} style={shape || !rows.length ? null : { borderTopWidth: 1, borderColor: c.hair }}>
        {rows.map((row, i) => (
          <ListRow
            key={row.task.id}
            row={row}
            waits={row.task.waiting ? row.task.waitingOn.flatMap((x) => every.get(x) ?? []) : []}
            first={i === 0}
            shape={shape}
            w={w}
            today={today}
            faces={faces}
            chosen={chosen.has(row.task.id)}
            several={several}
            may={may(row.task)}
            onOpen={openTask}
            onStand={stand}
            onChoose={choose}
            onTick={tick}
          />
        ))}
      </Unfolds>
      {canEdit && !folded ? <Adding page={page} id={id} name={name} from={shape?.tick ?? 0} open={adding === id} /> : null}
    </View>
  );
}

/** The milestone a folded phase ends with: met or still promised, never late here, because the rows say that. */
function Closing({ row, page: { w } }: { row: Row; page: TasksPage }) {
  const due = dueOf(row, w, true);
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexShrink: 1 }}>
      <MilestoneOf row={row} />
      <Words as="note" tone="mute" style={{ flexShrink: 1 }}>
        {row.task.name}
        {row.task.status === 'done' || !due ? '' : `${w.comma}${w.fill(w.list.due, { date: due })}`}
      </Words>
    </View>
  );
}

interface ListRowProps {
  row: Row;
  waits: readonly Row[];
  first: boolean;
  shape: Shape | null;
  w: TasksPage['w'];
  today: string;
  faces: Faces;
  chosen: boolean;
  several: boolean;
  may: boolean;
  onOpen: (id: string) => void;
  onStand: (id: string) => void;
  onChoose: (id: string, how: 'toggle' | 'range') => void;
  onTick: TasksPage['tick'];
}

const same = (a: ListRowProps, b: ListRowProps) => (Object.keys(a) as (keyof ListRowProps)[]).every((key) => (key === 'waits' ? a.waits.length === b.waits.length && a.waits.every((row, i) => row === b.waits[i]) : a[key] === b[key]));

const ListRow = memo(function ListRow({ row, waits, first, shape, w, today, faces, chosen, several, may, onOpen, onStand, onChoose, onTick }: ListRowProps) {
  const { c, scale, touch } = useLook();
  const { task } = row;
  const { id } = task;
  const place = usePlace<TargetNode>(`task:${id}`);
  const again = usePlace<TargetNode>(`row:${id}`);
  const size = shape && !touch ? 32 : 44;
  const tick = several ? <Ring on={chosen} always label={w.named(w.schedule.choose, task.name)} onPress={() => onChoose(id, 'toggle')} /> : <Tick row={row} may={may} w={w} tick={onTick} size={size} />;
  const name = (style?: object) => (
    <View style={{ flexDirection: 'row', gap: 8 }}>
      {shape ? <MilestoneOf row={row} /> : null}
      <Target
        ref={(node) => {
          place.current = node;
          again.current = node;
        }}
        to={{ onPress: () => (several ? onChoose(id, 'toggle') : onOpen(id)) }}
        onFocus={() => onStand(id)}
        {...mark({ row: id })}
        style={[LEVEL, { flex: 1, minWidth: 0 }, style]}
      >
        {({ hovered }) => (
          <>
            {shape ? (
              <Name faces={faces} name={task.name} weight="500" hovered={hovered} />
            ) : (
              <>
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  <MilestoneOf row={row} />
                  <Name faces={faces} name={task.name} weight="500" hovered={hovered} />
                </View>
                <Parts of={lineOf(row, today, w, { share: true })} faces={faces} />
              </>
            )}
            <View style={{ position: 'absolute', top: 0, bottom: 0, start: 0, end: 0, zIndex: 1 }} />
          </>
        )}
      </Target>
    </View>
  );
  const quiet = (words: string) => <Parts of={[{ words, tone: 'mute' }]} faces={faces} as="small" />;
  const shell = [
    { flexDirection: 'row' as const, alignItems: 'center' as const, borderTopWidth: shape || !first ? 1 : 0, borderColor: c.hair, backgroundColor: chosen ? c.fill : undefined },
    web({ contentVisibility: 'auto', containIntrinsicSize: `auto ${Math.round((shape ? 44 : 60) * scale) + 1}px` }),
  ];
  if (!shape) {
    return (
      <View role="listitem" {...mark({ line: id })} style={[shell, { minHeight: 60, gap: 4 }]}>
        <View style={{ marginStart: -12, width: 44, alignItems: 'center', zIndex: 2 }}>{tick}</View>
        <View style={[LEVEL, { flex: 1, minWidth: 0, paddingVertical: 10 }]}>{name()}</View>
        <FacesOf row={row} most={1} apart={chosen} />
      </View>
    );
  }
  const stands = standingOf(row, today, w.schedule);
  const due = dueOf(row, w);
  const own = ownDue(task);
  const planned = plannedLate(row, w);
  const share = task.status === 'in_progress' && task.percentComplete > 0 ? w.schedule.share(task.percentComplete) : '';
  // What it waits for has a column of its own where there is room for one.
  const apart = !shape.mid && row.waits.length > 0 && task.status === 'not_started' && !task.delivered;
  const why = apart ? (task.late || task.start > today ? '' : w.fill(w.list.starts, { date: w.day(task.start) })) : stands.why;
  const under = [share, why].filter(Boolean).join(w.comma);
  // Its day in the next column is the one it was due, so the day it was done is said here.
  const ended = endedOn(task);
  const says = apart && !task.late ? { words: w.schedule.state.waiting, tone: 'mute' as const } : ended ? { words: w.fill(w.schedule.state.doneOn, { date: w.day(ended) }), tone: 'mute' as const } : stands;
  const cells: Record<ListColumn, ReactNode> = {
    name: name(),
    state: (
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <View style={{ width: 16 * scale, height: 20 * scale, alignItems: 'center', justifyContent: 'center' }}>
          {/* One that lies stands on the ground of its box, so it is raised to the middle of its words. */}
          <View style={stands.stone === 'late' || stands.stone === 'risk' ? null : { transform: [{ translateY: -3 }] }}>
            <Stone state={stands.stone} />
          </View>
        </View>
        <View style={{ flex: 1 }}>
          <Parts of={[{ words: says.words, tone: says.tone, ...(says.tone === 'lateInk' ? { weight: '600' as const } : {}) }]} faces={faces} />
          {under ? quiet(under) : null}
        </View>
      </View>
    ),
    due: (
      <View style={{ alignItems: 'flex-end' }}>
        {due ? <Parts of={[{ words: due, tone: 'ink' }]} faces={faces} /> : null}
        {task.off ? quiet(w.schedule.workingBy(task.off)) : null}
        {planned ? <Parts of={planned} faces={faces} as="small" end /> : task.status !== 'done' && !task.delivered && (own || !due) ? quiet(w.fill(w.list.planned, { date: w.day(task.finish) })) : null}
      </View>
    ),
    person: (
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <FacesOf row={row} apart={chosen} beside={!shape.mid} />
        {shape.mid ? null : (
          <View style={{ flex: 1 }}>
            <Parts of={[{ words: row.owners.length ? w.briefly(row.owners) : w.narrow.nobody, tone: row.owners.length ? 'ink' : 'mute' }]} faces={faces} />
          </View>
        )}
      </View>
    ),
    waits:
      task.status !== 'done' && !task.delivered && waits.length ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <FacesOf row={waits[0]!} most={1} apart={chosen} />
          <View style={{ flex: 1 }}>{quiet(`${waits[0]!.task.name}${waits.length > 1 ? ` ${w.count(w.list.andMore, waits.length - 1)}` : ''}`)}</View>
        </View>
      ) : null,
  };
  return (
    <View role="row" {...mark({ line: id })} {...domProps({ 'aria-selected': chosen || undefined })} style={[shell, { minHeight: touch ? 56 : 44 }]}>
      <View role="cell" style={{ width: shape.tick, zIndex: 2, alignItems: 'flex-start' }}>
        <View style={several ? { width: 32, height: 44, justifyContent: 'center' } : { marginStart: size === 32 ? -6 : -12 }}>{tick}</View>
      </View>
      {shape.columns.map(({ id: column, width, end }) => (
        <View key={column} role="cell" style={[LEVEL, { width, paddingVertical: 6, paddingEnd: end ? 24 : 12 }]}>
          {cells[column]}
        </View>
      ))}
    </View>
  );
}, same);

/** Names that weren't added to a phase, each with the ways on, and under them the field for the next while it is open. */
function Adding({ page, id, name, from, open }: { page: TasksPage; id: string; name: string; from: number; open: boolean }) {
  const { w, add } = page;
  const { m } = useLook();
  const lines = useTypedLines(
    `tasks ${id}`,
    (each) => add(id, each),
    // With no answer, whether it was added isn't known. Any other reason is said as with every change of the plan.
    (error) => (faultOf(error) === 'unreachable' ? saveErrorText({ m }, error) : w.list.notAdded),
  );
  if (!open && !lines.refused.length) return null;
  return (
    <View style={{ paddingStart: from, paddingVertical: 10, maxWidth: 560, gap: 14 }}>
      <RefusedLines lines={lines} />
      {open ? <NextName page={page} id={id} name={name} phone={from === 0} onPut={lines.put} /> : null}
    </View>
  );
}

/** One name after another: Enter adds a piece and leaves the field open for the next. */
function NextName({ page: { w, setAdding, land }, id, name, phone, onPut }: { page: TasksPage; id: string; name: string; phone: boolean; onPut: (name: string) => void }) {
  const { m } = useLook();
  const close = () => {
    setAdding(null);
    land(`phase:${id}`);
  };
  const { next, put, keys } = useNextName(`tasks ${id}`, onPut, close);
  return (
    <View style={{ gap: 4 }} {...keys}>
      <Brought of={next} />
      <Field label={w.named(w.list.adding, name)} value={next.written} onChange={next.write} onSubmit={put} help={w.list.next} focused />
      <Acts>
        <Act small={!phone} onPress={put}>
          {w.schedule.add}
        </Act>
        <Act small={!phone} onPress={close}>
          {m.common.done}
        </Act>
      </Acts>
    </View>
  );
}
