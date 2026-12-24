import { useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { calendarDaysBetween, type Confidence } from '@almodeer/domain';
import { mineDayWords, type MineDayWords } from '@almodeer/i18n';
import { Given } from '../../drawings';
import { Act, Acts, Answers, Col, Cols, DayChoice, Done, Facts, Field, Go, Heading, NotSaved, Panel, Row, Rows, useBringUp, useLook, usePage, useTell, Words } from '../../kit';
import { Target } from '../../kit/Target';
import { weeksTo } from '../../kit/parts/days';
import { useDayPage } from '../day';
import { inFirstRow, lastWord, LEVELS, ownMatter, sharesFrom, startsAfter, type OwnPiece, type Work } from '../mine/mine';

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
  /** The question stands in one of the page's columns, so its two halves are one under the other. */
  column?: boolean;
  /** Closes a question that nobody had to answer. */
  onLeave?: { words: string; onPress: () => void };
}

/** Somebody on the team, as the plan has them. */
export const askerOf = (work: Work & { managerPersonId: string | null }): Asker => ({ myPersonId: work.myPersonId, manager: managerOf(work), after: (c) => startsAfter(work, c.taskId) });

/** The band that asks about the reader's work, one piece at a time: what was answered stays over it, and the others wait under it. */
export function AskBand({ of, by }: { of: readonly OwnPiece[]; by: Asker }) {
  const { today, visit } = useDayPage();
  const say = useMineWords();
  const { layout } = useLook();
  const [picked, setPicked] = useState<string | null>(null);
  const [again, setAgain] = useState<string | null>(null);
  const answered = (c: OwnPiece) => again !== c.taskId && (visit.of(`own:${c.taskId}`).did !== null || c.kept || lastWord(by, c)?.checkedOn === today);
  const open = of.filter((c) => !answered(c));
  const current = open.find((c) => c.taskId === picked) ?? open[0] ?? null;
  const others = open.filter((c) => c !== current);
  const told = of.filter(answered);
  return (
    <View style={{ gap: layout === 'phone' ? 28 : 40 }}>
      {told.map((c) => (
        <Told key={c.taskId} c={c} by={by} named={of.length > 1} onAgain={() => setAgain(c.taskId)} />
      ))}
      {current ? <Question key={current.taskId} c={current} by={by} named={of.length > 1} onSent={() => setAgain((was) => (was === current.taskId ? null : was))} /> : null}
      {others.length ? (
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
                  say.dueOn(c.due, c.otherDue)
                )
              }
              open={{ onPress: () => setPicked(c.taskId) }}
              caret
            />
          ))}
        </Rows>
      ) : null}
    </View>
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

/** When it will be done, or whether its day holds; how far it is; and what would help. One button sends it. */
export function Question({ c, by, named = false, narrow = false, onSent }: { c: OwnPiece; by: Asker; named?: boolean; /** In a panel it stands as it does on a phone. */ narrow?: boolean; onSent: () => void }) {
  const { acts, day, openTask, say: words, today, visit } = useDayPage();
  const { layout, letters } = useLook();
  const { wide } = usePage();
  const say = useMineWords();
  const phone = narrow || layout === 'phone';
  const { manager } = by;
  const key = `own:${c.taskId}`;
  const { busy, error, chosen } = visit.of(key);
  const word = lastWord(by, c);
  const matter = ownMatter(visit.shown, c.taskId);
  const live = matter !== null && visit.isOpen(matter.key);

  const [on, setOn] = useState<string | null>(word?.expectedOn && word.expectedOn >= today ? word.expectedOn : null);
  const [level, setLevel] = useState<Confidence | null>(null);
  const [share, setShare] = useState(String(c.percentComplete));
  const [help, setHelp] = useState<string | null>(null);
  const [later, setLater] = useState(false);
  const [farther, setFarther] = useState(false);
  const [missing, setMissing] = useState(false);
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
        if (plain) setLevel(null);
        throw refused;
      }
      onSent();
      return { words: say.has(manager, done), ...(plain ? { undo } : {}) };
    });
  const send = () => {
    if (ready) return keep(level);
    setMissing(true);
    tell(lacks);
  };
  const answer = (sure: Confidence) => {
    if (plain && busy) return;
    setLevel(sure);
    if (plain) keep(sure);
  };
  const leave = () => matter && visit.act(key, async () => ({ words: words.notNow.done, undo: await acts.putOff(matter.parts) }), LEFT);

  const after = by.after(c);
  const opened = useBringUp(phone && later ? 'later' : null);
  const row = phone && !later && inFirstRow(today, on);
  const days = day.calendar ? (
    <>
      <DayChoice label={say.ask.dayOf} today={today} chosen={on} onChoose={setOn} weeks={weeksTo(today, on, later ? WEEKS * 3 : WEEKS)} row={row} calendar={day.calendar} />
      {phone ? (
        // The lines the day will say are kept free from the start, so that choosing one never moves what sends it.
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
      ) : on !== null ? (
        <Words as="note" tone="mute" style={{ marginTop: 8 }}>
          <Words weight="600" tone="ink">
            {words.day(on)}
          </Words>
          {after ? `. ${say.nextStarts(after.name, after.others)}` : null}
        </Words>
      ) : null}
    </>
  ) : null;
  const itsDone = !c.milestone ? (
    <Act small onPress={() => setShare(DONE)}>
      {say.ask.itsDone}
    </Act>
  ) : null;
  const another =
    late && (row || !later) ? (
      <Act small onPress={() => setLater(true)}>
        {row ? say.ask.another : say.ask.later}
      </Act>
    ) : null;
  const when = (
    <View>
      <Heading>{late ? say.ask.when : say.holds(c.due, c.otherDue)}</Heading>
      <View style={{ marginTop: phone ? 8 : 14 }}>
        {late ? days : <Answers label={say.holds(c.due, c.otherDue)} answers={LEVELS.map((id) => ({ id, words: say.levels[id] }))} chosen={level} onAnswer={answer} />}
      </View>
      {another && !phone ? <View style={{ marginTop: 4 }}>{another}</View> : null}
    </View>
  );
  const shares = sharesFrom(c.percentComplete);
  const far = c.milestone ? null : (
    <View>
      <Heading size="name">{say.ask.far}</Heading>
      <View style={{ marginTop: 12 }}>
        <Answers snug label={say.ask.far} answers={[...shares.map((n) => ({ id: String(n), words: say.share(n) })), { id: DONE, words: say.ask.done }]} chosen={share} onAnswer={setShare} />
      </View>
    </View>
  );
  const helping = help !== null && !done ? <Field label={say.ask.helps} value={help} onChange={setHelp} kind="lines" focused /> : null;
  const helpAct =
    help === null && !done ? (
      <Act small={phone} onPress={() => setHelp('')}>
        {say.ask.help}
      </Act>
    ) : null;
  const notNow =
    live && !done ? (
      <Act small={phone} onPress={() => void leave()} waiting={busy && chosen === LEFT} landing={key}>
        {words.notNow.act}
      </Act>
    ) : by.onLeave ? (
      <Act small={phone} onPress={by.onLeave.onPress}>
        {by.onLeave.words}
      </Act>
    ) : null;
  const go = plain ? null : (
    <Go onPress={send} waiting={busy && chosen !== LEFT} wide={phone} landing={key}>
      {done ? say.ask.sayDone : say.send(manager)}
    </Go>
  );
  // What is missing is said where who sees it was, once Send was pressed without it.
  const sees = (
    <Words as="note" tone={missing && !ready ? 'ink' : 'mute'} weight={missing && !ready ? '600' : undefined} balance={phone}>
      {missing && !ready ? `${lacks}.` : (by.sees ?? say.sees(manager))}
    </Words>
  );
  const failed = error ? <NotSaved error={error} /> : null;
  const itself = (
    <Words as="name" record heading={2}>
      {c.name}
    </Words>
  );
  // On a phone nothing over it has named it yet.
  const name = !named ? null : phone ? (
    <View>
      <Target to={openTask(c.taskId)}>{itself}</Target>
      {c.overdue ? <Late c={c} /> : null}
    </View>
  ) : (
    itself
  );

  if (phone) {
    return (
      <View style={{ gap: 22 }}>
        {name}
        <View ref={opened} style={{ gap: 8, marginTop: name ? -8 : 0 }}>
          {done ? far : when}
          {go}
        </View>
        <View style={{ marginTop: -14, gap: 8 }}>
          {failed}
          {done || !late ? null : (
            <Acts centred>
              {another}
              {itsDone}
            </Acts>
          )}
          <View>
            {!narrow && matter?.askedBy && matter.askedOn ? (
              <Words as="note" weight="600">
                {say.askedBy(matter.askedBy, matter.askedOn)}
              </Words>
            ) : null}
            {sees}
          </View>
        </View>
        {!done && farther ? far : null}
        {helping}
        {done ? null : (
          <Acts>
            {farther || c.milestone ? null : (
              <>
                <Words>{say.percent(Number(share))}</Words>
                <Act small onPress={() => setFarther(true)}>
                  {say.ask.change}
                </Act>
              </>
            )}
            {helpAct}
            {notNow}
          </Acts>
        )}
      </View>
    );
  }
  const finished = (
    <View>
      <Heading>{say.ask.itsDone}</Heading>
      <Words as="note" tone="mute" style={{ marginTop: 6, maxWidth: 340 }}>
        {after ? `${say.ask.noDay} ${say.nextStarts(after.name, after.others)}` : say.ask.noDay}
      </Words>
    </View>
  );
  const rest = (
    <View style={{ gap: 28 }}>
      {far}
      {helping}
      <View style={{ gap: 12 }}>
        <Acts>
          {go}
          {helpAct}
          {notNow}
        </Acts>
        {sees}
        {failed}
      </View>
    </View>
  );
  return (
    <View style={{ gap: 20 }}>
      {name}
      {wide && !narrow && !by.column ? (
        <Cols>
          <Col of={5}>{done ? finished : when}</Col>
          <Col of={7}>
            <View style={{ paddingStart: 56, paddingTop: 6 }}>{rest}</View>
          </Col>
        </Cols>
      ) : (
        <View style={{ gap: 32 }}>
          {done ? finished : when}
          {rest}
        </View>
      )}
    </View>
  );
}

/** How long a piece is over its day, and that day. */
export function Late({ c }: { c: OwnPiece }) {
  const { say: words, today } = useDayPage();
  const say = useMineWords();
  return (
    <Words as="note" tone="mute">
      <Words weight="600" tone="lateInk" piece>
        {say.late(calendarDaysBetween(c.due, today), c.milestone)}
      </Words>
      {`${words.comma}${words.fill(words.matter.due, { date: say.date(c.due) })}`}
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
        <Question key={shown.taskId} c={shown} by={by} narrow onSent={onClose} />
      </View>
    </Panel>
  );
}

/** How far a piece is and what was last said of it, on one line where there is room. */
export function LastSaid({ c, by }: { c: OwnPiece; by: Pick<Asker, 'myPersonId'> }): ReactNode {
  const say = useMineWords();
  const word = lastWord(by, c);
  return <Facts of={say.lastSaid({ percent: c.kept ? 100 : c.percentComplete, level: word?.confidence ?? null, on: word?.checkedOn ?? null, day: word?.expectedOn ?? null })} />;
}
