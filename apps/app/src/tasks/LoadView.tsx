import { useMemo, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { ScrollView, View } from 'react-native';
import { layLoad, overRuns, PAST_ROW, saidInFull, runWordsAt, type LoadRun } from '@almodeer/charts';
import { corners } from '@almodeer/tokens';
import { Drawing } from '../drawings/Drawing';
import { Face } from '../drawings/marks';
import { Shapes } from '../drawings/Shapes';
import { useLook } from '../kit/look';
import { Act, Acts, Loading, NotLoaded, Tool, Unfolds } from '../kit/parts';
import { usePlace } from '../kit/parts/landing';
import { Target, type TargetNode } from '../kit/Target';
import { Words } from '../kit/Words';
import { useFootRoom } from '../kit/Workbench';
import { calendarOf } from '../plan/data';
import { dayNumber, isoOf } from '../plan/scale';
import { useFaces } from '../schedule/type';
import { initialsOf } from '../ui';
import { Icon } from '../ui/Icon';
import { Measured } from '../ui/Measured';
import { CaretDownIcon, CaretLeftIcon, CaretRightIcon, CaretUpIcon } from '../ui/icons';
import { isWeb, web } from '../ui/web';
import { sideOf } from './FilterTools';
import { PieceRow } from './pieces';
import { dueOf } from './say';
import type { LoadPage } from './useLoad';
import type { TasksPage } from './useTasks';
import { clearNames, namedWeeks, uncounted, weeksIn, whatGives, type Load, type LoadPerson } from './weeks';

/** The column of names beside the weeks on a desktop; on less they stand over them. */
const NAMES = 312;
/** A day's height in a block, and the room over the blocks for what is said of a run. */
const UNIT = { wide: 7, phone: 6 } as const;
/** From this size of text the names stand over the weeks, and what is over the line beside the name, as on a phone. */
const BIG = 1.4;
function useSet(phone: boolean): { side: boolean; told: boolean } {
  const { layout, scale } = useLook();
  const big = scale >= BIG;
  return { side: layout === 'desktop' && !big, told: phone || big };
}
const LIFT = { en: 21, ar: 24 } as const;
/** A week's name needs this much beside the next one's. */
const NAMED = 58;

/** The weeks on show, with the way to those before and after. */
export function WeeksRow({ page: { w }, load }: { page: TasksPage; load: LoadPage }) {
  const weeks = load.data?.weeks;
  return (
    <View role="group" aria-label={w.load.label} style={{ flexDirection: 'row', alignItems: 'center', gap: 4, marginStart: -12 }}>
      <Tool icon={CaretLeftIcon} directional label={w.load.earlier} onPress={() => load.by(-1)} />
      {weeks?.length ? (
        <Words as="note" weight="500" piece>
          {w.fill(w.load.span, { from: w.day(weeks[0]!.start), to: w.day(weeks.at(-1)!.end) })}
        </Words>
      ) : null}
      <Tool icon={CaretRightIcon} directional label={w.load.later} onPress={() => load.by(1)} />
    </View>
  );
}

/** Each person's planned days in each week, under a line at the days they can work. What is over it stands on it, in words: never in a colour beside a face. */
export function LoadView({ page, load }: { page: TasksPage; load: LoadPage }) {
  const { phone } = page;
  const { scale } = useLook();
  const { side } = useSet(phone);
  const foot = useFootRoom();
  const [room, setRoom] = useState(0);
  const strip = side ? room - NAMES : room;
  const measure = (width: number) => {
    setRoom(width);
    if (width) load.setWeeks(phone ? 8 : weeksIn(side ? width - NAMES : width, scale));
  };
  const body = (
    <Measured onSize={(size) => measure(Math.floor(size.width))} style={{ minHeight: 1 }}>
      {!room || load.waits ? (
        load.error ? (
          <NotLoaded error={load.error} onRetry={load.retry} />
        ) : (
          <Loading blocks={[{ kind: 'rows', count: phone ? 5 : 6 }]} />
        )
      ) : load.error && !load.data ? (
        <NotLoaded error={load.error} onRetry={load.retry} />
      ) : (
        <Weeks page={page} load={load} room={room} strip={strip} />
      )}
    </Measured>
  );
  if (phone) return body;
  return (
    <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingBottom: 24 + foot }}>
      {body}
    </ScrollView>
  );
}

interface Weekly {
  page: TasksPage;
  data: NonNullable<LoadPage['data']>;
  strip: number;
  /** The week that is open, by its first day, and whose. A narrower window shows fewer weeks, and what isn't shown isn't open. */
  open: { personId: string; week: string } | null;
  onWeek: (personId: string, week: string | null) => void;
}

function Weeks({ page, load, room, strip }: { page: TasksPage; load: LoadPage; room: number; strip: number }) {
  const { w, phone, today } = page;
  const { c, scale } = useLook();
  const { side: desktop } = useSet(phone);
  const [open, setOpen] = useState<Weekly['open']>(null);
  const [calm, setCalm] = useState(false);
  const data = load.data!;
  const { busy, idle } = load.loads!;
  const { weeks, scope } = data;
  const pitch = strip / Math.max(1, weeks.length);
  // Where a week is narrower than its name only some are named, and the first and the last keep within the row.
  const sparse = pitch < NAMED * scale;
  const faces = useFaces();
  const nameOf = ({ start, end }: (typeof weeks)[number]) => (start <= today && today <= end ? w.load.thisWeek : w.day(start));
  const chosen = namedWeeks(weeks, !sparse);
  const named = sparse ? clearNames(chosen, pitch, weeks.map((week) => faces.wide(nameOf(week), 'small', '600'))) : chosen;
  // A phone tells first who has more work than days, and keeps the others behind their count.
  const within = phone && busy.length > 1 ? busy.filter((x) => !x.worst) : [];
  const shown = busy.filter((x) => !within.includes(x));
  const weekly: Weekly = { page, data, strip, open, onWeek: (personId, week) => setOpen(week === null ? null : { personId, week }) };
  const line = (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, width: desktop ? NAMES : undefined, paddingEnd: 12 }}>
      <View aria-hidden style={{ width: 22, height: 1, backgroundColor: c.planned }} />
      <Words as="small" tone="mute" style={{ flexShrink: 1 }}>
        {w.lineOf(weeks.map((x) => x.workdays))}
      </Words>
    </View>
  );
  const names = (
    <View aria-hidden style={{ flexDirection: 'row', width: strip }}>
      {weeks.map((week, i) => {
        const now = week.start <= today && today <= week.end;
        const side = sparse && i === 0 ? 'flex-start' : sparse && i === weeks.length - 1 ? 'flex-end' : 'center';
        return (
          <View key={week.start} style={{ width: pitch, alignItems: side }}>
            {named[i] ? (
              // Its words may be wider than its week where the weeks beside it have no name.
              <View style={{ width: sparse ? 120 : undefined, alignItems: side, marginHorizontal: sparse && side === 'center' ? -40 : 0 }}>
                <Words as="small" tone={now ? 'today' : 'mute'} weight={now ? '600' : '400'} piece>
                  {nameOf(week)}
                </Words>
              </View>
            ) : null}
          </View>
        );
      })}
    </View>
  );
  if (!busy.length && !idle.length) {
    return (
      <Words tone="mute" style={{ paddingVertical: 24 }}>
        {w.load.none}
      </Words>
    );
  }
  return (
    <View role="group" aria-label={w.load.label}>
      {scope === 'mine' ? (
        <Words as="note" tone="mute" style={{ paddingTop: 6, paddingBottom: 4 }}>
          {w.load.yours}
        </Words>
      ) : null}
      <View
        style={[
          { backgroundColor: c.paper, borderBottomWidth: 1, borderColor: c.hair, paddingTop: phone ? 4 : 10, paddingBottom: 8 },
          desktop ? { flexDirection: 'row', alignItems: 'flex-end' } : { gap: 6 },
          web({ position: 'sticky', top: phone ? 56 : 0, zIndex: 3 }),
        ]}
      >
        {line}
        {names}
      </View>
      {shown.map((x, i) => (
        <PersonWeeks key={x.person.personId} load={x} {...weekly} first={i === 0} />
      ))}
      {within.length ? (
        <View style={{ marginTop: 28, borderTopWidth: 1, borderBottomWidth: 1, borderColor: c.hair }}>
          <Target to={{ onPress: () => setCalm(!calm) }} aria-expanded={calm} style={{ minHeight: 60, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <View aria-hidden style={{ flexDirection: 'row', gap: 4 }}>
              {within.slice(0, 4).map(({ person }) => (
                <PersonFace key={person.personId} page={page} person={person} />
              ))}
            </View>
            <Words as="note" style={{ flex: 1 }}>
              {w.count(w.load.within, within.length)}
            </Words>
            <Icon icon={calm ? CaretUpIcon : CaretDownIcon} weight="bold" size={12} color={c.mute} />
          </Target>
          <Unfolds open={calm} style={{ paddingBottom: 18 }}>
            {within.map((x, i) => (
              <PersonWeeks key={x.person.personId} load={x} {...weekly} first={i === 0} />
            ))}
          </Unfolds>
        </View>
      ) : null}
      {idle.length ? (
        <View style={{ paddingTop: 36 }}>
          <Words as="note" tone="mute" heading={2} balance={false}>
            {w.load.idle}
          </Words>
          <View role="list" style={{ marginTop: 12, flexDirection: phone ? 'column' : 'row', flexWrap: 'wrap', columnGap: 24, rowGap: 14 }}>
            {idle.map((person) => (
              <View key={person.personId} role="listitem" style={{ width: phone || scale >= BIG ? '100%' : Math.floor((room - 48) / 3) }}>
                <PersonName page={page} person={person}>
                  <Notes page={page} person={person} />
                </PersonName>
              </View>
            ))}
          </View>
        </View>
      ) : null}
      {data.people.some((person) => uncounted(page.snapshot.tasks, person.personId, today).length) ? (
        <Words as="small" tone="mute" style={{ marginTop: 22 }}>
          {w.load.foot}
        </Words>
      ) : null}
    </View>
  );
}

function PersonFace({ page: { snapshot }, person }: { page: TasksPage; person: LoadPerson }) {
  return (
    <Face
      initials={initialsOf(person.name)}
      side={sideOf(
        snapshot.people.find((p) => p.id === person.personId),
        snapshot.myPersonId,
      )}
      size="small"
    />
  );
}

/** Whose weeks these are. A press lists their tasks. */
function PersonName({ page: { w, go }, page, person, children }: { page: TasksPage; person: LoadPerson; children?: ReactNode }) {
  const { layout, touch } = useLook();
  const place = usePlace<TargetNode>(`load:${person.personId}`);
  return (
    <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 12 }}>
      <PersonFace page={page} person={person} />
      <View style={{ flex: 1, minWidth: 0 }}>
        <Target ref={place} to={{ onPress: () => go('list', { people: person.personId }) }} aria-label={w.person(w.load.theirs, person.name)} style={{ alignSelf: 'flex-start', minHeight: layout === 'phone' ? 24 : 32, justifyContent: 'center' }}>
          {({ hovered }) => (
            <>
              <Words as="note" weight="600" style={hovered ? { textDecorationLine: 'underline' } : undefined}>
                {person.name}
              </Words>
              {/* A finger finds the face as well as the name. */}
              {touch ? <View style={{ position: 'absolute', top: -10, bottom: -10, start: -46, end: 0 }} /> : null}
            </>
          )}
        </Target>
        {children}
      </View>
    </View>
  );
}

/** What could give where there is more than days for, and the work that no week counts. */
function Notes({ page: { w, snapshot, every, today }, person, load }: { page: TasksPage; person: LoadPerson; load?: Load }) {
  const gives = useMemo(() => {
    const what = load ? whatGives(load, new Map([...every].map(([id, row]) => [id, row.task])), today, snapshot.keyDate?.unlinked === undefined) : null;
    return what && w.gives(what);
  }, [load, every, today, w, snapshot.keyDate]);
  const out = uncounted(snapshot.tasks, person.personId, today).map((task) => task.name);
  const line = (name: string) => (
    <Words key={name} as="small" record="whole" balance={false}>
      {name}
    </Words>
  );
  return (
    <>
      {gives ? (
        <View>
          {gives.names.map(line)}
          <Words as="small" tone="mute">
            {gives.words}
          </Words>
        </View>
      ) : null}
      {out.length ? (
        <View style={{ marginTop: 4 }}>
          <Words as="small" tone="mute">
            {w.load.notCounted}
          </Words>
          {out.map(line)}
        </View>
      ) : null}
    </>
  );
}

function PersonWeeks({ load, first, ...weekly }: Weekly & { load: Load; first: boolean }) {
  const { page, data, strip, open } = weekly;
  const { w, phone, snapshot } = page;
  const { side, told } = useSet(phone);
  const { person, worst } = load;
  const at = open?.personId === person.personId ? data.weeks.findIndex(({ start }) => start === open.week) : -1;
  const week = at < 0 ? null : at;
  const calendar = useMemo(() => calendarOf(snapshot), [snapshot]);
  const said = (run: LoadRun) => {
    let to = dayNumber(data.weeks[run.to]!.end);
    while (to > dayNumber(data.weeks[run.to]!.start) && !calendar.isWorkday(isoOf(to))) to -= 1;
    const from = w.day(data.weeks[run.from]!.start);
    return run.from === run.to ? w.fill(w.load.once, { from }) : w.fill(w.load.each, { from, to: w.day(isoOf(to)) });
  };
  return (
    <View style={{ paddingTop: 20, marginTop: first ? 0 : side ? 8 : 14 }}>
      <View style={side ? { flexDirection: 'row', alignItems: 'flex-end' } : { gap: 12 }}>
        <View style={side ? { width: NAMES, paddingEnd: 24, alignSelf: 'flex-start' } : null}>
          <PersonName page={page} person={person}>
            {!told ? (
              <Notes page={page} person={person} load={load} />
            ) : worst ? (
              <Words as="small">
                <Words weight="600">{w.count(w.load.over, worst.over)}</Words>
                {said(worst)}
              </Words>
            ) : null}
          </PersonName>
        </View>
        <View style={{ width: strip }}>
          <Strip load={load} {...weekly} week={week} />
        </View>
        {told ? (
          <View>
            <Notes page={page} person={person} load={load} />
          </View>
        ) : null}
      </View>
      {week === null ? null : (
        <View style={{ marginStart: side ? NAMES : 0, marginTop: 12 }}>
          <OneWeek load={load} {...weekly} week={week} />
        </View>
      )}
    </View>
  );
}

/** The blocks, and a place to press over each week: one stop for the keyboard, and the arrows go from week to week. */
function Strip({ load, page, data, week, onWeek }: Weekly & { load: Load; week: number | null }) {
  const { w, phone } = page;
  const { locale, rtl, scale } = useLook();
  const faces = useFaces();
  const { person, weeks } = load;
  const [last, setStop] = useState(0);
  const stop = Math.min(last, weeks.length - 1);
  const row = useRef<ComponentRef<typeof View>>(null);
  const keys = (e: KeyboardEvent) => {
    const by = { ArrowLeft: rtl ? 1 : -1, ArrowRight: rtl ? -1 : 1 }[e.key];
    const to = e.key === 'Home' ? 0 : e.key === 'End' ? weeks.length - 1 : by === undefined ? null : Math.min(weeks.length - 1, Math.max(0, stop + by));
    if (to === null) return;
    e.preventDefault();
    setStop(to);
    (row.current as unknown as HTMLElement).querySelectorAll<HTMLElement>('[role="button"], button')[to]?.focus();
  };
  const unit = phone ? UNIT.phone : UNIT.wide;
  const { told, side } = useSet(phone);
  const lift = told ? 0 : LIFT[locale] * scale;
  // A tablet's row that has its name over it begins and ends at the edge that the tool is cut at.
  const past = side || phone ? PAST_ROW : 0;
  return (
    <Drawing
      said={w.person(w.load.weeksOf, person.name)}
      draw={({ width }) => {
        const laid = layLoad(weeks, { width, unit, lift });
        const tall = Math.max(44, laid.height);
        const long = (words: string) => Math.ceil(faces.wide(words, 'small', '600')) + 6;
        const over = laid.runs.map(({ run }) => w.count(w.load.over, run.over));
        const full = saidInFull(laid.runs, over.map(long), width, past);
        return {
          height: laid.height,
          over: <Shapes of={laid.shapes} />,
          labels: laid.runs.map(({ run, x, y }, i) => {
            const words = full[i] ? over[i]! : w.count(w.load.overBrief, run.over);
            const wide = long(words);
            return {
              key: `run:${run.from}`,
              s: runWordsAt(x, wide, width, past).from,
              y,
              w: wide,
              silent: true,
              bare: true,
              words: (
                <Words as="small" weight="600" align="center" piece>
                  {words}
                </Words>
              ),
            };
          }),
          press: (
            <View ref={row} role="group" aria-label={w.person(w.load.weeksOf, person.name)} {...(isWeb ? ({ onKeyDown: keys } as object) : null)} style={{ flexDirection: 'row', height: tall, marginTop: laid.height - tall }}>
              {weeks.map((x, i) => {
                const over = overRuns([x])[0]?.over;
                const words = w.fill(w.load.week, { date: w.long(data.weeks[i]!.start), days: w.count(w.load.days, x.days) });
                return (
                  <Week
                    key={data.weeks[i]!.start}
                    at={`week:${person.personId}:${data.weeks[i]!.start}`}
                    words={over ? `${words}${w.fill(w.load.weekOver, { over: w.count(w.load.over, over) })}` : words}
                    on={week === i}
                    stop={i === stop}
                    size={{ width: laid.pitch, height: tall }}
                    onStop={() => setStop(i)}
                    onPress={() => onWeek(person.personId, week === i ? null : data.weeks[i]!.start)}
                  />
                );
              })}
            </View>
          ),
        };
      }}
    />
  );
}

/** The place to press over one week. A line under it says that it is open: the blocks would cover a ground. */
function Week({ at, words, on, stop, size, onStop, onPress }: { at: string; words: string; on: boolean; stop: boolean; size: { width: number; height: number }; onStop: () => void; onPress: () => void }) {
  const { c } = useLook();
  const place = usePlace<TargetNode>(at);
  return (
    <Target ref={place} to={{ onPress }} onFocus={onStop} tabIndex={stop ? 0 : -1} ring="inside" aria-expanded={on} aria-label={words} style={{ ...size, borderRadius: corners.field - 4 }}>
      {({ hovered }) => (on || hovered ? <View style={{ position: 'absolute', bottom: -4, start: 6, end: 6, height: 2, borderRadius: 1, backgroundColor: on ? c.ink : c.control }} /> : null)}
    </Target>
  );
}

/** One week of one person, opened under their weeks: the work in it, and how full it is. */
function OneWeek({ load, page, data, week, onWeek }: Weekly & { load: Load; week: number }) {
  const { w, every, openTask, land } = page;
  const { c } = useLook();
  const faces = useFaces();
  const { person } = load;
  const cell = person.cells[week]!;
  const { start } = data.weeks[week]!;
  const shut = () => {
    onWeek(person.personId, null);
    land(`week:${person.personId}:${start}`);
  };
  const rows = cell.taskIds.flatMap((id) => every.get(id) ?? []);
  return (
    <View
      role="region"
      aria-label={w.fill(w.load.week, { date: w.long(start), days: w.count(w.load.days, cell.assignedDays) })}
      style={{ borderRadius: corners.card, backgroundColor: c.quiet, paddingHorizontal: 18, paddingTop: 12, paddingBottom: 8, maxWidth: 640 }}
    >
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', alignContent: 'center', columnGap: 12, minHeight: 32 }}>
        <Words weight="600" heading={3} balance={false} style={{ flexGrow: 1, flexShrink: 1 }}>
          {w.fill(w.load.week, { date: w.day(start), days: w.count(w.load.days, cell.assignedDays) })}
        </Words>
        <Acts>
          <Act small onPress={shut} said={w.load.close}>
            {w.load.shut}
          </Act>
        </Acts>
      </View>
      {rows.length ? (
        <>
          <Words as="note" tone="mute">
            {[cell.peakPercent > 100 ? w.fill(w.load.fullest, { percent: w.percent(cell.peakPercent) }) : '', cell.waitingDays ? w.count(w.load.weekWaits, cell.waitingDays) : ''].filter(Boolean).join('. ')}
          </Words>
          <View role="list" style={{ marginTop: 6 }}>
            {rows.map((row, i) => (
              <PieceRow
                key={row.task.id}
                row={row}
                faces={faces}
                first={i === 0}
                end={
                  <Words as="note" tone="mute" piece>
                    {dueOf(row, w) ? w.fill(w.list.due, { date: dueOf(row, w)! }) : w.fill(w.mine.upTo, { date: w.day(row.task.finish) })}
                  </Words>
                }
                onOpen={openTask}
              />
            ))}
          </View>
        </>
      ) : (
        <Words as="note" tone="mute" style={{ paddingBottom: 8 }}>
          {w.load.nothing}
        </Words>
      )}
    </View>
  );
}
