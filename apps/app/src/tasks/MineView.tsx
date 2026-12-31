import { useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { calendarDaysBetween } from '@almodeer/domain';
import { clauseLabel, type SayPart } from '@almodeer/i18n';
import { DayRuler } from '../drawings/chain';
import { Stone } from '../drawings/marks';
import { Brought } from '../drafts/Brought';
import { useLook } from '../kit/look';
import { Act, Acts, Done, Go, Loading, NotLoaded, NotSaved, Unfolds } from '../kit/parts';
import { usePlace } from '../kit/parts/landing';
import { Target, type TargetNode } from '../kit/Target';
import { Words, type TextNode } from '../kit/Words';
import { dayNumber, isoOf } from '../plan/scale';
import { useFaces } from '../schedule/type';
import { deliveredOn, endedOn, lateParts } from '../schedule/work';
import { useHere } from '../shell/usePlaces';
import { OfferLine, useWhy, WhyField } from '../task/Offer';
import { Question } from '../task/Question';
import { Unsent } from '../task/Unsent';
import { useAnswer } from '../task/useAnswer';
import { TaskPageProvider, useTask, useTaskPage } from '../task/useTask';
import type { Owner } from '../task/view';
import type { Row } from './board';
import { chainOf, waitersOf, type Asks } from './mine';
import { PieceRow, Unfold } from './pieces';
import { dueOf, landsLate, lineOf } from './say';
import { LEAD, type TasksPage } from './useTasks';

/** How far ahead a day can be given. */
const YEAR = 366;
/** What is in hand reads as one column of this width; its ruler too. */
const WIDE = 480;
/** What waits for a piece, and what comes later, open with this many. */
const FEW = 3;
const LATER = 8;

/** One's own work: the one piece that needs a word now, what it waits for, and what comes later with where it lands. */
export function MineView({ page, after }: { page: TasksPage; after: ReactNode }) {
  const { w, mine, snapshot, asking, go } = page;
  const { layout } = useLook();
  const all = (
    <Acts>
      <Act onPress={() => go('list')} landing="mine-none">
        {w.mine.seeAll}
      </Act>
    </Acts>
  );
  const title = usePlace<TextNode>(LEAD);
  const empty = !snapshot.myPersonId ? [w.mine.noPerson, w.mine.noPersonNote] : !mine.lead && !mine.also.length && !mine.waiting.length && !mine.later.length && !mine.done.length ? [w.mine.free, w.mine.freeNote] : null;
  if (empty) {
    return (
      <View style={{ paddingTop: 20, gap: 6, maxWidth: 560 }}>
        <Words as="title" heading={2} landing ref={title}>
          {empty[0]}
        </Words>
        <Words tone="mute">{empty[1]}</Words>
        {all}
        {after}
      </View>
    );
  }
  const wide = layout === 'desktop';
  const side = { flex: wide ? 1 : undefined, minWidth: 0 } as const;
  return (
    <View style={{ paddingTop: wide ? 14 : 12, maxWidth: wide ? undefined : 560 }}>
      <View style={wide ? { flexDirection: 'row', alignItems: 'flex-start', gap: 64 } : { gap: 40 }}>
        <View style={side}>
          {mine.lead ? (
            <Lead key={mine.lead.id} page={page} id={mine.lead.id} asks={mine.lead.asks} />
          ) : asking.waits ? (
            <Loading blocks={[{ kind: 'button' }, { kind: 'drawing', height: 160 }, { kind: 'rows', count: 3 }]} />
          ) : asking.error ? (
            <NotLoaded error={asking.error} onRetry={asking.retry} />
          ) : (
            <Nothing page={page} />
          )}
        </View>
        <View style={[side, { gap: 40 }]}>
          <Rest page={page} />
        </View>
      </View>
      {after}
    </View>
  );
}

function Nothing({ page: { w, mine, go } }: { page: TasksPage }) {
  const title = usePlace<TextNode>(LEAD);
  const more = mine.later.length > 0;
  return (
    <View style={{ gap: 4 }}>
      <Words as="title" heading={2} landing ref={title}>
        {w.mine.nothing}
      </Words>
      <Words tone="mute">{more ? w.mine.nothingNote : mine.waiting.length ? '' : w.mine.nothingLeft}</Words>
      {more || mine.waiting.length ? null : (
        <Acts>
          <Act onPress={() => go('list')} landing="mine-none">
            {w.mine.seeAll}
          </Act>
        </Acts>
      )}
    </View>
  );
}

/* ---------------------------------------------------------------- the one in hand */

function Lead({ page, id, asks }: { page: TasksPage; id: string; asks: Asks }) {
  const own = useTask(id, { see: page.openTask, close: () => undefined, hears: false });
  if (!own.page?.mine) return <Loading blocks={[{ kind: 'button' }, { kind: 'drawing', height: 160 }]} />;
  return (
    <TaskPageProvider value={own.page}>
      <InHand page={page} asks={asks} mine={own.page.mine} />
    </TaskPageProvider>
  );
}

function InHand({ page, asks, mine }: { page: TasksPage; asks: Asks; mine: Owner }) {
  const { w, every, snapshot, may, move, openTask } = page;
  const own = useTaskPage();
  const { locale } = useLook();
  const { task, c, today, step } = own;
  const title = usePlace<TargetNode>(LEAD);
  const row = every.get(task.id)!;
  const late = task.late ? lateParts({ task, waits: [] }, today, w.schedule)[0]!.words : null;
  const due = dueOf(row, w, true);
  const source = task.deadlines[0]?.source;
  const facts = [due ? w.fill(late ? w.list.due : w.list.dueStart, { date: due }) : '', source ? clauseLabel(locale, source) : ''].filter(Boolean).join(w.comma);
  const [open, setOpen] = useState(false);
  const before = chainOf(task, c?.heldUpBy ?? [], own.byId);
  const behind = before.length ? [] : waitersOf(task.id, snapshot.tasks);
  const chain = (before.length ? before : behind).map((x) => every.get(x.id)!);
  const day = asks === 'day' || step.at === 'give';
  const done =
    may(task) && !task.milestone && !before.length ? (
      <Act small onPress={() => move(task, 'done')} landing={LEAD} leaves>
        {w.mine.mark}
      </Act>
    ) : null;
  return (
    <View>
      <Target ref={title} to={{ onPress: () => openTask(task.id) }} style={{ alignSelf: 'flex-start' }}>
        {({ hovered }) => (
          <Words as="title" heading={2} record="whole" style={hovered ? { textDecorationLine: 'underline' } : undefined}>
            {task.name}
          </Words>
        )}
      </Target>
      <Words style={{ marginTop: 4 }}>
        {late ? (
          <Words weight="600" tone="lateInk">
            {late}
          </Words>
        ) : null}
        <Words tone="mute">{`${late && facts ? ' · ' : ''}${facts}`}</Words>
      </Words>
      <View style={{ marginTop: 26, maxWidth: WIDE }}>
        {day && asks !== 'told' ? (
          <Day page={page} mine={mine} earliest={task.expected} waits={before.filter((x) => task.waitingOn.includes(x.id)).map((x) => x.name)} beside={done} />
        ) : (
          <>
            {asks === 'told' ? <Day page={page} mine={mine} told earliest={task.expected} waits={[]} /> : <Question owner={mine} />}
            {done ? <Acts>{done}</Acts> : null}
          </>
        )}
      </View>
      {chain.length ? (
        <View id="mine-behind" style={{ marginTop: 26 }}>
          <Words as="note" tone="mute" heading={3} balance={false}>
            {before.length ? w.mine.waits : w.mine.waiters}
          </Words>
          <Chain page={page} rows={chain} first={before.length ? chain.length : FEW} open={open} />
          {behind.length > FEW ? (
            <Unfold id="mine-behind" open={open} onPress={() => setOpen(!open)}>
              {open ? w.board.fewer : w.count(w.board.more, behind.length - FEW)}
            </Unfold>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

/** The day it lands, on the ruler: it opens on the earliest the plan can hold, and what it says stays with what each day means. */
function Day({ page, mine, told = false, earliest, waits, beside }: { page: TasksPage; mine: Owner; told?: boolean; earliest: string | null; waits: readonly string[]; /** What else can be said of it. */ beside?: ReactNode }) {
  const { w } = page;
  const { today, calendar, go } = useTaskPage();
  const answer = useAnswer(mine);
  const why = useWhy(mine);
  const on = why.on && why.on >= today ? why.on : null;
  const [again, setAgain] = useState(false);
  const [says, setSays] = useState(!!why.words);
  const l = w.mine;
  if (told && !again && !answer.pending && mine.expectedOn) {
    return (
      <View>
        <Done words={w.fill(l.told, { date: w.long(mine.expectedOn) })} undo={answer.given?.expectedOn ? answer.undo : () => setAgain(true)} landing="mine-day" />
        {answer.error ? <NotSaved error={answer.error} /> : null}
      </View>
    );
  }
  const first = earliest && earliest > today ? earliest : null;
  const value = on ?? mine.expectedOn ?? first;
  const means = (day: string) => {
    const off = calendarDaysBetween(first!, day);
    return off === 0 ? l.earliest : off > 0 ? w.count(l.after, off) : waits.length === 1 ? w.named(l.beforeOne, waits[0]!) : waits.length ? l.before : l.beforeOwn;
  };
  const save = () => {
    if (!value) return;
    answer.land(value, why.given, () => {
      why.clear();
      setAgain(false);
      go({ at: 'task' });
    });
  };
  return (
    <View>
      <Unsent answer={answer} />
      <Words weight="600" heading={3}>
        {l.land}
      </Words>
      <Brought of={why.form} sends />
      <View style={{ marginTop: 22 }}>
        <DayRuler centred today={today} value={value} onChange={(day) => why.form.set({ on: day })} label={l.day} last={isoOf(dayNumber(today) + YEAR)} says={first ? means : undefined} calendar={calendar} notes={first ? [{ on: first, words: l.note }] : []} />
      </View>
      {says ? (
        <View style={{ marginTop: 18 }}>
          <WhyField why={why} label={l.why} />
        </View>
      ) : (
        <OfferLine why={why} />
      )}
      {answer.error ? (
        <View style={{ marginTop: 14 }}>
          <NotSaved error={answer.error} />
        </View>
      ) : null}
      <View style={{ marginTop: 16 }}>
        <Acts centred>
          <Go onPress={save} waiting={answer.pending} notYet={value ? null : l.day} landing="mine-day">
            {value ? w.fill(l.say, { date: w.long(value) }) : l.land}
          </Go>
        </Acts>
        {says && !beside ? null : (
          <Acts centred>
            {says ? null : (
              <Act small onPress={() => setSays(true)}>
                {l.why}
              </Act>
            )}
            {beside}
          </Acts>
        )}
      </View>
    </View>
  );
}

/** Pieces before or behind one, between two hairlines: whose each is, and the day it lands. */
function Chain({ page, rows, based = false, first = rows.length, open = false }: { page: TasksPage; rows: readonly Row[]; /** What the days rest on is said right over them, with the day of the piece they stand under. */ based?: boolean; /** How many of them are always there. */ first?: number; open?: boolean }) {
  const { w, today, openTask } = page;
  const { c } = useLook();
  const faces = useFaces();
  const drawn = (row: Row, i: number) => {
    const { expected, finish } = row.task;
    const past = landsLate(row, w);
    // The day it lands, wherever that isn't the plan's own.
    const lands: SayPart[] | null =
      expected && expected !== finish
        ? [
            { words: w.fill(w.mine.landsStart, { date: w.day(expected) }), tone: 'ink' },
            ...(past ? [{ words: w.comma, tone: 'mute' } as const, { words: past, tone: 'lateInk', weight: '600' } as const] : []),
            ...(based ? [] : [{ words: ` ${w.mine.basis}`, tone: 'mute' } as const]),
          ]
        : null;
    const says = row.task.late || row.task.delivered ? lineOf(row, today, w) : lands;
    return (
      <PieceRow
        key={row.task.id}
        row={row}
        faces={faces}
        first={i === 0}
        plain
        line={says ?? undefined}
        end={
          says ? null : (
            <Words as="note" tone="mute" piece>
              {row.task.status === 'done' ? w.schedule.statuses.done : w.fill(w.mine.upTo, { date: w.day(finish) })}
            </Words>
          )
        }
        onOpen={openTask}
      />
    );
  };
  return (
    <View role="list" style={{ marginTop: 8, borderTopWidth: 1, borderBottomWidth: 1, borderColor: c.hair }}>
      {rows.slice(0, first).map(drawn)}
      <Unfolds open={open}>{rows.slice(first).map((row, i) => drawn(row, first + i))}</Unfolds>
    </View>
  );
}

/* ---------------------------------------------------------------- the rest */

function Rest({ page }: { page: TasksPage }) {
  const { w, mine, every, takeUp, land, today, openTask } = page;
  const faces = useFaces();
  const { c } = useLook();
  const [all, setAll] = useHere('later', false);
  const [done, setDone] = useHere('done', false);
  const rowsOf = (ids: readonly string[]) => ids.map((id) => every.get(id)!);
  return (
    <>
      {mine.also.length ? (
        <View>
          <Title>{w.mine.also}</Title>
          <View role="list" style={{ marginTop: 8, borderTopWidth: 1, borderBottomWidth: 1, borderColor: c.hair }}>
            {rowsOf(mine.also).map((row, i) => (
              <PieceRow
                key={row.task.id}
                row={row}
                faces={faces}
                first={i === 0}
                plain
                line={lineOf(row, today, w)}
                onOpen={(id) => {
                  takeUp(id);
                  land(LEAD);
                }}
              />
            ))}
          </View>
        </View>
      ) : null}
      {mine.waiting.length ? (
        <View>
          <Title>{w.mine.waiting}</Title>
          {rowsOf(mine.waiting).map((row, i) => (
            <Piece key={row.task.id} page={page} row={row} first={i === 0} />
          ))}
        </View>
      ) : null}
      {mine.later.length ? (
        <View id="mine-later">
          <Title>{w.mine.later}</Title>
          {rowsOf(mine.later.slice(0, LATER)).map((row, i) => (
            <Piece key={row.task.id} page={page} row={row} first={i === 0} />
          ))}
          <Unfolds open={all}>
            {rowsOf(mine.later.slice(LATER)).map((row) => (
              <Piece key={row.task.id} page={page} row={row} first={false} />
            ))}
          </Unfolds>
          {mine.later.length > LATER ? (
            <Unfold id="mine-later" open={all} onPress={() => setAll(!all)}>
              {all ? w.board.fewer : w.count(w.board.more, mine.later.length - LATER)}
            </Unfold>
          ) : null}
        </View>
      ) : null}
      {mine.done.length ? (
        <View style={{ marginTop: mine.also.length || mine.waiting.length || mine.later.length ? -20 : 0 }}>
          <Unfold large id="mine-done" open={done} onPress={() => setDone(!done)}>
            {w.count(w.mine.done, mine.done.length)}
          </Unfold>
          <Unfolds open={done} id="mine-done" role="list">
            {rowsOf(mine.done).map((row, i) => (
              <PieceRow
                key={row.task.id}
                row={row}
                faces={faces}
                first={i === 0}
                lead={<Stone state="done" />}
                end={
                  <Words as="note" tone="mute" piece>
                    {w.day(endedOn(row.task) ?? row.task.finish)}
                  </Words>
                }
                onOpen={openTask}
              />
            ))}
          </Unfolds>
        </View>
      ) : null}
    </>
  );
}

function Title({ children }: { children: string }) {
  return (
    <Words as="name" heading={2}>
      {children}
    </Words>
  );
}

/** One's own piece with where it lands, and what it comes after. */
function Piece({ page, row, first }: { page: TasksPage; row: Row; first: boolean }) {
  const { w, every, today, openTask } = page;
  const { touch } = useLook();
  const { task } = row;
  const place = usePlace<TargetNode>(`task:${task.id}`);
  // One that has started no longer waits, and one that was delivered waits for its party alone.
  const before = !task.waiting ? [] : task.waitingOn.flatMap((id) => every.get(id) ?? []).filter((x) => x.task.status !== 'done');
  return (
    <View style={{ marginTop: first ? 18 : 30 }}>
      <Target ref={place} to={{ onPress: () => openTask(task.id) }} style={{ alignSelf: 'flex-start', minHeight: touch ? 44 : 24, justifyContent: 'center' }}>
        {({ hovered }) => (
          <Words weight="600" heading={3} record="whole" balance={false} style={hovered ? { textDecorationLine: 'underline' } : undefined}>
            {task.name}
          </Words>
        )}
      </Target>
      <Words as="note">
        {saysOf(row, today, w).map((part, i) => (
          <Words key={i} tone={part.tone} weight={part.weight}>
            {part.words}
          </Words>
        ))}
      </Words>
      {before.length ? <Chain page={page} rows={before} based={!!landsLate(row, w)} /> : null}
    </View>
  );
}

/** Where one's own piece stands. What only waits for others is told as waiting, never as late; a day after its own is said with how many days after, and what that rests on. */
function saysOf(row: Row, today: string, w: TasksPage['w']): SayPart[] {
  const { task } = row;
  const due = dueOf(row, w, true);
  const quiet = (words: string): SayPart => ({ words, tone: 'mute' });
  if (deliveredOn(task)) return lineOf(row, today, w);
  const past = landsLate(row, w);
  if (past) return [quiet(`${w.fill(w.list.dueStart, { date: due! })}${w.comma}`), { words: w.fill(w.mine.lands, { date: w.day(task.expected!) }), tone: 'ink' }, quiet(w.comma), { words: past, tone: 'lateInk', weight: '600' }, quiet(` ${w.mine.basis}`)];
  if (task.late) return due ? [quiet(w.fill(w.list.dueStart, { date: due }))] : [];
  return lineOf(row, today, w);
}
