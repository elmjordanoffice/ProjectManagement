import { useId, useState, type ReactNode } from 'react';
import { View } from 'react-native';
import type { TileSize } from '@almodeer/tokens';
import { calendarDaysBetween, type Confidence } from '@almodeer/domain';
import { isolateName, mineDayWords, type MineDayWords } from '@almodeer/i18n';
import { Given } from '../../drawings';
import { Brought } from '../../drafts/Brought';
import { useForm } from '../../drafts/useDraft';
import { Act, Acts, Answers, DayChoice, Done, Field, Go, Heading, NotSaved, Panel, Row, Rows, Third, Tile, Unfolds, useBringUp, useLook, useTell, Words } from '../../kit';
import { weeksTo } from '../../kit/parts/days';
import { useDayPage } from '../day';
import { dueDay } from '../due';
import { leaving } from '../leave';
import { begunStill, inFirstRow, isBegun, lastWord, LEVELS, NOT_BEGUN, ownMatter, sharesFrom, startsAfter, type OwnPiece, type Work } from './mine';

const DONE = 'done';
/** The first weeks a day is chosen from, and as many again for a later one. */
const WEEKS = 3;

/** The reader's own project manager by name, or null where nobody is, or the reader is. */
export const managerOf = (work: Work & { managerPersonId: string | null }): string | null =>
  work.managerPersonId === null || work.managerPersonId === work.myPersonId ? null : (work.people.find((p) => p.id === work.managerPersonId)?.name ?? null);

export const useMineWords = (): MineDayWords => {
  const { locale } = useLook();
  const { today } = useDayPage();
  return mineDayWords(locale, today);
};

/** Whoever is asked, and what the page around the question knows. */
export interface Asker {
  myPersonId: string | null;
  /** Who reads the answer, by name; null where nobody manages it, or the reader does. */
  manager: string | null;
  /** What can start once a piece is done, and what else that waits for. */
  after: (c: OwnPiece) => { name: string; others: string[] } | null;
  /** Who else reads the answer, where it isn't the team. */
  sees?: string;
  /** Whether a day is asked for, where how sure they are would say nothing. Late work is always asked for one. */
  dated?: (c: OwnPiece) => boolean;
}

/** Somebody on the team, as the plan has them. */
export const askerOf = (work: Work & { managerPersonId: string | null }): Asker => ({ myPersonId: work.myPersonId, manager: managerOf(work), after: (c) => startsAfter(work, c.taskId) });

/**
 * Which pieces still wait for an answer, which one is asked about now, and which were answered on this visit or today. The
 * list may be read again in another order at any moment, so whoever touches the question picks its piece, and keeps it.
 */
function useAsked(of: readonly OwnPiece[], by: Asker) {
  const { today, visit } = useDayPage();
  const [picked, pick] = useState<string | null>(null);
  const [again, setAgain] = useState<string | null>(null);
  const answered = (c: OwnPiece) => again !== c.taskId && (visit.of(`own:${c.taskId}`).did !== null || c.kept || lastWord(by, c)?.checkedOn === today);
  const open = of.filter((c) => !answered(c));
  const current = open.find((c) => c.taskId === picked) ?? open[0] ?? null;
  return {
    current,
    others: open.filter((c) => c !== current),
    told: of.filter(answered),
    pick,
    /** What was answered is asked again, and asked now. */
    again: (taskId: string) => {
      setAgain(taskId);
      pick(taskId);
    },
    sent: () => setAgain((was) => (was === current?.taskId ? null : was)),
  };
}

/** Whether a day is asked for, or how sure they are of the one it has. */
const asksDay = (c: OwnPiece, by: Asker): boolean => c.overdue || !!by.dated?.(c);

/** The question about the reader's work, one piece at a time: what was answered takes its place, and the others wait under it. */
export function AskTile({ of, by, size, named = false }: { of: readonly OwnPiece[]; by: Asker; size?: TileSize; /** Nothing else on the page has named the piece yet. */ named?: boolean }) {
  const { locale } = useLook();
  const { openTask, say: words, today } = useDayPage();
  const say = useMineWords();
  const { current, others, told, pick, again, sent } = useAsked(of, by);
  const one = current ?? told.at(-1);
  if (!one) return null;
  const several = of.length > 1;
  return (
    <Tile
      size={size}
      name={!current ? isolateName(locale, one.name) : asksDay(one, by) ? say.ask.when : say.holds(one.due, one.otherDue)}
      under={current && (named || several) ? isolateName(locale, one.name) : undefined}
      open={!current || named || several ? { words: words.matter.openTask, ...openTask(one.taskId) } : undefined}
    >
      {current ? (
        <View style={{ marginTop: 6 }} onFocus={() => pick(current.taskId)} onTouchStart={() => pick(current.taskId)}>
          <Question key={current.taskId} c={current} by={by} headed={false} onSent={sent} />
        </View>
      ) : null}
      {told.map((c) => (
        <View key={c.taskId} style={{ marginTop: current ? 18 : 10 }}>
          <Told c={c} by={by} named={current !== null || told.length > 1} onAgain={() => again(c.taskId)} />
        </View>
      ))}
      {others.length ? (
        <View style={{ marginTop: 12 }}>
          <Rows>
            {others.map((c) => (
              <Row
                key={c.taskId}
                name={c.name}
                note={
                  c.overdue ? (
                    <Words as="note" weight="600" tone="lateInk">
                      {say.late(calendarDaysBetween(c.due, today), c.milestone)}
                    </Words>
                  ) : (
                    say.dueOn(dueDay(c))
                  )
                }
                open={{ onPress: () => pick(c.taskId) }}
                caret
              />
            ))}
          </Rows>
        </View>
      ) : null}
    </Tile>
  );
}

/** The same on a phone's dark tile: one press opens the question over the page, and what was answered takes the button's place. */
export function AskAct({ of, by, children, more }: { of: readonly OwnPiece[]; by: Asker; /** The tile's second action. */ children?: ReactNode; /** Beside the way to put the question off. */ more?: ReactNode }) {
  const { layout } = useLook();
  const { say: words, visit } = useDayPage();
  const say = useMineWords();
  const { current, told, pick, again, sent } = useAsked(of, by);
  const [open, setOpen] = useState(false);
  const leave = useLeave(current);
  const one = current ?? told.at(-1);
  if (!one)
    return (
      <>
        {children}
        {more}
      </>
    );
  const key = `own:${one.taskId}`;
  const { did, busy, error } = visit.of(key);
  const asks = asksDay(one, by) ? say.row.sayWhen : say.row.asIs;
  return (
    <>
      {current ? (
        <Go
          arrow
          wide={layout === 'phone'}
          onPress={() => {
            pick(current.taskId);
            setOpen(true);
          }}
          said={of.length > 1 ? say.about(asks, one.name) : undefined}
          landing={key}
        >
          {asks}
        </Go>
      ) : (
        <Acts>
          <Done {...(did ?? { words: say.has(by.manager, one.kept) })} landing={key} />
          {did?.undo || one.kept ? null : (
            <Act
              small
              onPress={() => {
                again(one.taskId);
                setOpen(true);
              }}
            >
              {say.told.again}
            </Act>
          )}
        </Acts>
      )}
      {error && !open ? <NotSaved error={error} /> : null}
      {children}
      {leave || more ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 24 }}>
          {leave ? <Third onPress={() => (busy ? undefined : leave())}>{words.notNow.act}</Third> : null}
          {more}
        </View>
      ) : null}
      <AskPanel
        c={open ? current : null}
        by={by}
        onClose={() => {
          setOpen(false);
          // An answer that was opened again stands, whether it was changed or left as it was.
          if (!leave) sent();
        }}
      />
    </>
  );
}

/** What was sent, in the place of the question, with the day drawn from today and the way to change it. */
function Told({ c, by, named, onAgain }: { c: OwnPiece; by: Asker; named: boolean; onAgain: () => void }) {
  const { day, today, visit } = useDayPage();
  const say = useMineWords();
  const { did, chosen } = visit.of(`own:${c.taskId}`);
  const word = lastWord(by, c);
  const left = chosen === LEFT && did !== null;
  const after = by.after(c);
  return (
    <View style={{ gap: 12 }}>
      {named ? (
        <Words as="name" record heading={2}>
          {c.name}
        </Words>
      ) : null}
      <Acts>
        <Done {...(did ?? { words: say.has(by.manager, c.kept) })} landing={`own:${c.taskId}`} />
        {left || c.kept ? null : (
          <Act small onPress={onAgain}>
            {say.told.again}
          </Act>
        )}
      </Acts>
      {!left && !c.kept && word?.expectedOn && word.expectedOn >= today && day.calendar ? (
        <View style={{ marginTop: 8 }}>
          <Given today={today} on={word.expectedOn} words={say.told.yourDay} then={after && { name: after.name, words: say.then(after.others) }} calendar={day.calendar} />
        </View>
      ) : null}
    </View>
  );
}

/** What "Not this week" is kept as among the answers. */
const LEFT = 'left';

/** Leaving a matter of theirs for this week, while it is one. */
function useLeave(c: OwnPiece | null): (() => void) | null {
  const { acts, say, visit } = useDayPage();
  const matter = c && ownMatter(visit.shown, c.taskId);
  const leave = matter && visit.isOpen(matter.key) ? leaving(matter, { acts, say }) : null;
  return c && leave && (() => void visit.act(`own:${c.taskId}`, leave.does, LEFT));
}

/**
 * When it will be done, or whether its day holds; how far it is; and what would help. One button sends it, once there is
 * something to send. Over the page it is only answered: leaving it for this week stands beside the way in, where the page has that.
 */
export function Question({ c, by, headed = true, leaves = !headed, onSent }: { c: OwnPiece; by: Asker; /** The tile it stands in asks it in its own name. */ headed?: boolean; /** It can be left for this week here. */ leaves?: boolean; onSent: () => void }) {
  const { acts, day, say: words, today, visit } = useDayPage();
  const { layout, letters } = useLook();
  const say = useMineWords();
  // In a tile of a wide page its button is as long as its words.
  const wide = headed || layout === 'phone';
  const { manager } = by;
  const key = `own:${c.taskId}`;
  const { busy, error, chosen } = visit.of(key);
  const word = lastWord(by, c);
  const matter = ownMatter(visit.shown, c.taskId);
  const left = useLeave(c);
  const leave = leaves ? left : null;
  const why = useId();

  const form = useForm('ownAnswer', c.taskId, NOT_BEGUN, { holds: isBegun, brings: (was) => begunStill(was, today) });
  // A press that is kept by itself is nothing begun.
  const [pressed, setPressed] = useState<Confidence | null>(null);
  const { help } = form.written;
  const level = pressed ?? form.written.level;
  const on = form.written.on ?? (word?.expectedOn && word.expectedOn >= today ? word.expectedOn : null);
  const share = form.written.share ?? String(c.percentComplete);
  const [asks, setAsks] = useState(false);
  const [later, setLater] = useState(false);
  const [farther, setFarther] = useState(form.written.share !== null);
  const tell = useTell();
  const done = share === DONE;
  const late = c.overdue || !!by.dated?.(c);
  const ready = done || (late ? on !== null : level !== null);

  const lacks = late ? say.ask.needDay : say.ask.needLevel;
  // How sure somebody is moves nobody else's work, so its press keeps it. A day does, and so does whatever else was said with it: those are sent.
  const plain = !late && !done && help === null && Number(share) === c.percentComplete;
  const keep = (sure: Confidence | null) =>
    void visit.act(key, async () => {
      const percent = !done && Number(share) !== c.percentComplete ? Number(share) : null;
      const said = { taskId: c.taskId, personId: by.myPersonId!, percent, note: help?.trim() || null };
      let undo: () => Promise<unknown>;
      try {
        undo = await acts.word(done ? { ...said, done: true } : late ? { ...said, on: on! } : { ...said, level: sure! });
      } catch (refused) {
        setPressed(null);
        throw refused;
      }
      form.letGo();
      onSent();
      return { words: say.has(manager, done), ...(plain ? { undo } : {}) };
    });
  const send = () => keep(level);
  const answer = (sure: Confidence) => {
    if (plain && busy) return;
    setPressed(plain ? sure : null);
    if (plain) keep(sure);
    else form.set({ level: sure });
  };

  const after = by.after(c);
  const opened = useBringUp(later ? 'later' : null);
  const row = !later && inFirstRow(today, on);
  const another =
    row || !later ? (
      <Acts>
        <Act small onPress={() => setLater(true)}>
          {row ? say.ask.another : say.ask.later}
        </Act>
      </Acts>
    ) : null;
  const days = day.calendar ? (
    <>
      <DayChoice label={say.ask.dayOf} today={today} chosen={on} onChoose={(day) => form.set({ on: day })} weeks={weeksTo(today, on, later ? WEEKS * 3 : WEEKS)} row={row} calendar={day.calendar} />
      {another}
      {/* The lines the day will say are kept free from the start, so that choosing one never moves what sends it. */}
      <View style={{ marginTop: 8, minHeight: letters('note').lineHeight * (after ? 2 : 1) }}>
        <Words as="note" tone="mute">
          {on === null ? (
            after && say.waitsForIt(after.name)
          ) : (
            <>
              <Words weight="600" tone="ink">
                {words.day(on)}
              </Words>
              {after ? `. ${say.nextStartsShort(after.name, after.others.length)}` : null}
            </>
          )}
        </Words>
      </View>
    </>
  ) : null;
  const when = (
    <View>
      {headed ? <Heading>{late ? say.ask.when : say.holds(c.due, c.otherDue)}</Heading> : null}
      <View style={{ marginTop: headed ? 8 : 0 }}>{late ? days : <Answers label={say.holds(c.due, c.otherDue)} answers={LEVELS.map((id) => ({ id, words: say.levels[id] }))} chosen={level} onAnswer={answer} />}</View>
    </View>
  );
  const shares = sharesFrom(c.percentComplete);
  const far = c.milestone ? null : (
    <View>
      <Heading size="name">{say.ask.far}</Heading>
      <View style={{ marginTop: 12 }}>
        <Answers snug label={say.ask.far} answers={[...shares.map((n) => ({ id: String(n), words: say.share(n) })), { id: DONE, words: say.ask.done }]} chosen={share} onAnswer={(id) => form.set({ share: id })} />
      </View>
    </View>
  );
  // Until there is something to send, the line under the button says what is missing. Then it says who reads it.
  const lacking = !plain && !ready;
  return (
    <View style={{ gap: 22 }}>
      <Brought of={form} sends />
      <View ref={opened} style={{ gap: 8 }}>
        {done ? far : when}
        {plain ? null : (
          <Go onPress={send} waiting={busy && chosen !== LEFT} notYet={lacking ? lacks : undefined} whyAt={why} missing={() => tell(lacks)} wide={wide} landing={key}>
            {done ? say.ask.sayDone : say.send(manager)}
          </Go>
        )}
      </View>
      <View style={{ marginTop: -14, gap: 8 }}>
        {error ? <NotSaved error={error} /> : null}
        {headed && matter?.askedBy && matter.askedOn ? (
          <Words as="note" weight="600">
            {say.askedBy(matter.askedBy, matter.askedOn)}
          </Words>
        ) : null}
        <Words as="note" tone="mute" id={why} align={wide && lacking ? 'center' : 'start'} balance style={{ minHeight: letters('note').lineHeight * 2 }}>
          {lacking ? lacks : (by.sees ?? say.sees(manager))}
        </Words>
      </View>
      <Unfolds open={!done && farther}>{far}</Unfolds>
      <Unfolds open={help !== null && !done}>
        <Field label={say.ask.helps} value={help ?? ''} onChange={(words) => form.set({ help: words })} kind="lines" focused={asks} />
      </Unfolds>
      {done ? null : (
        <Acts>
          {late && !c.milestone ? (
            <Act small onPress={() => form.set({ share: DONE })}>
              {say.ask.itsDone}
            </Act>
          ) : null}
          {farther || c.milestone ? null : (
            <Act small onPress={() => setFarther(true)}>
              {say.ask.sayFar}
            </Act>
          )}
          {help === null ? (
            <Act
              small
              onPress={() => {
                setAsks(true);
                form.set({ help: '' });
              }}
            >
              {say.ask.help}
            </Act>
          ) : null}
          {leave ? (
            <Act small onPress={leave} waiting={busy && chosen === LEFT} landing={key}>
              {words.notNow.act}
            </Act>
          ) : null}
        </Acts>
      )}
    </View>
  );
}

/** What the reader last said of it, over the page, where nothing beside the question says it. */
function LastSaid({ c, by }: { c: OwnPiece; by: Asker }) {
  const say = useMineWords();
  const word = lastWord(by, c);
  if (!word?.checkedOn || (word.confidence === null && word.expectedOn === null)) return null;
  const [said] = say.lastSaid({ percent: 0, level: word.confidence, on: word.checkedOn, day: word.expectedOn });
  return (
    <Words as="note" tone="mute" style={{ marginBottom: 12 }}>
      {said}
    </Words>
  );
}

/** One piece in a panel, for a row that says its day is in doubt. */
export function AskPanel({ c, by, onClose }: { c: OwnPiece | null; by: Asker; onClose: () => void }) {
  // Its words stay while the panel leaves.
  const [last, setLast] = useState(c);
  if (c && c !== last) setLast(c);
  const shown = c ?? last;
  if (!shown) return null;
  return (
    <Panel open={c !== null} onClose={onClose} title={shown.name} fills>
      <View style={{ paddingTop: 8 }}>
        <LastSaid c={shown} by={by} />
        <Question key={shown.taskId} c={shown} by={by} onSent={onClose} />
      </View>
    </Panel>
  );
}
