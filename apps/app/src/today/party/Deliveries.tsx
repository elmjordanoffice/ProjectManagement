import { useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { Brought } from '../../drafts/Brought';
import { useForm } from '../../drafts/useDraft';
import { Answers, Done, Field, Go, LeadFoot, LeadLine, NotSaved, Panel, Row, Rows, Third, Tile, Unfolds, useBringUp, useLook, useTell, Words } from '../../kit';
import { useDayPage } from '../day';
import { inTurn, type InTurn } from '../sponsor/sponsor';
import { AskThem } from './Letters';
import { daysLeft, type AnswerMatter } from './party';
import { usePartyWords } from './usePartyDay';

interface Waiting extends InTurn<AnswerMatter> {
  pick: (key: string) => void;
}

/** The deliveries that wait for the reader's answer, one asked about at a time. */
export function useDeliveries(of: readonly AnswerMatter[]): Waiting | null {
  const { visit } = useDayPage();
  const [picked, pick] = useState<string | null>(null);
  const turn = inTurn(of, (key) => visit.of(key).did !== null, picked);
  return turn && { ...turn, pick };
}

/** What was delivered and how long is left to answer it, and on a phone the way to answer. */
export function DeliveryTile({ of: { one, waits } }: { of: Waiting }) {
  const { layout } = useLook();
  const { acts, say: words, today, visit } = useDayPage();
  const say = usePartyWords();
  const [answering, setAnswering] = useState(false);
  const phone = layout === 'phone';
  const { id, taskName, round, deliveredOn, reviewDue } = one.delivery;
  const { did, busy, chosen, error } = visit.of(one.key);
  const left = chosen === LEFT;
  return (
    <Tile tone="lead" size="lead">
      <LeadLine {...(waits ? say.forAnswer(reviewDue === null ? null : daysLeft(today, reviewDue)) : { words: left ? say.delivery.undated : say.delivery.isIn })} />
      <View style={{ marginTop: phone ? 12 : 18, gap: 4 }}>
        <Words as="name" heading={3} record="whole" balance>
          {taskName}
        </Words>
        <Words as="note" tone="mute">
          {say.delivered(deliveredOn, round)}
          {reviewDue === null ? null : (
            <>
              {' · '}
              <By on={reviewDue} />
            </>
          )}
        </Words>
      </View>
      <LeadFoot>
        {phone && did ? <Done {...did} landing={one.key} /> : null}
        {phone && waits ? (
          <Go arrow wide onPress={() => setAnswering(true)} said={say.about(say.delivery.give, taskName)} landing={one.key}>
            {say.delivery.give}
          </Go>
        ) : null}
        <AskThem key={`${id}.${round}`} id={`delivery.${id}.${round}`} about={{ name: taskName, deliveredOn }} words={say.ask.question} as="second" wide={phone} />
        {waits ? (
          <View style={{ flexDirection: 'row' }}>
            <Third
              landing={one.key}
              said={say.about(words.notNow.act, taskName)}
              onPress={() => (busy ? undefined : void visit.act(one.key, async () => ({ words: words.notNow.done, undo: await acts.putOff(one.parts) }), LEFT))}
            >
              {words.notNow.act}
            </Third>
          </View>
        ) : null}
      </LeadFoot>
      {error && left ? <NotSaved error={error} /> : null}
      {phone ? (
        <Panel open={answering && waits} onClose={() => setAnswering(false)} title={taskName} fills>
          <View style={{ paddingTop: 8 }}>
            <Reply key={`${one.key} ${one.delivery.version}`} matter={one} onSent={() => setAnswering(false)} />
          </View>
        </Panel>
      ) : null}
    </Tile>
  );
}

/** By when, in red once it has passed. */
function By({ on }: { on: string }) {
  const { today } = useDayPage();
  const say = usePartyWords();
  return (
    <Words weight="600" tone={on < today ? 'lateInk' : 'ink'} piece>
      {say.answerBy(on)}
    </Words>
  );
}

/** The answers beside what was delivered, what was answered on this visit, and what else waits. On a phone the answers are over the page, and this holds the rest. */
export function ReplyTile({ of: { one, waits, others, told, pick }, more, children }: { of: Waiting; /** How many other things need them, whose rows are the children. */ more: number; children?: ReactNode }) {
  const { layout } = useLook();
  const { say: words, visit } = useDayPage();
  const say = usePartyWords();
  const phone = layout === 'phone';
  // The dark tile of a phone says its own answer.
  const sent = told.filter((matter) => !(phone && matter === one));
  const left = others.length + more;
  const answering = waits && !phone;
  if (!answering && !sent.length && !left) return null;
  return (
    <Tile size={phone ? 'full' : 'beside'} name={answering ? say.delivery.label : sent.length ? say.delivery.given : words.othersNeed(left)}>
      {answering ? (
        <View style={{ marginTop: 10 }}>
          <Reply key={`${one.key} ${one.delivery.version}`} matter={one} />
        </View>
      ) : null}
      {sent.map((matter) => (
        <View key={matter.key} style={{ marginTop: answering ? 20 : 10, gap: 6 }}>
          <Words weight="600" record="longer" heading={3} balance>
            {matter.delivery.taskName}
          </Words>
          <Done {...visit.of(matter.key).did!} landing={matter.key} />
        </View>
      ))}
      {left ? (
        <View style={{ marginTop: answering || sent.length ? 20 : 4 }}>
          {answering || sent.length ? (
            <Words weight="600" heading={3}>
              {words.othersNeed(left)}
            </Words>
          ) : null}
          <Rows>
            {others.map(({ key, delivery: { taskName, reviewDue, deliveredOn, round } }) => (
              <Row key={key} name={taskName} note={reviewDue === null ? say.delivered(deliveredOn, round) : <By on={reviewDue} />} open={{ onPress: () => pick(key) }} caret />
            ))}
            {children}
          </Rows>
        </View>
      ) : null}
    </Tile>
  );
}

type Answer = 'accept' | 'defects';

/** The answer to a delivery: accepted, or what is wrong with it. The first press chooses, and it is sent with a note. */
function Reply({ matter, onSent }: { matter: AnswerMatter; onSent?: () => void }) {
  const { layout } = useLook();
  const { acts, visit } = useDayPage();
  const say = usePartyWords();
  const tell = useTell();
  const { id, taskName, version } = matter.delivery;
  const { busy, chosen, error } = visit.of(matter.key);
  const none = { reply: null as Answer | null, note: '', to: version };
  // Taken back and delivered again it is another delivery, and what was begun for the one before isn't offered on it.
  const form = useForm('deliveryAnswer', id, none, { holds: (it) => it.reply !== null || !!it.note.trim(), brings: (was) => (was.to === version ? was : none) });
  const { reply, note } = form.written;
  const [pressed, setPressed] = useState(false);
  const [missing, setMissing] = useState(false);
  const opened = useBringUp(pressed ? reply : null);
  const lacks = missing && reply === 'defects' && !note.trim();
  const send = () => {
    if (reply === 'defects' && !note.trim()) {
      setMissing(true);
      tell(say.delivery.needWrong);
      return;
    }
    void visit.act(matter.key, async () => {
      await acts.accept({ id, version, accept: reply === 'accept', note: note.trim() || null });
      form.letGo();
      onSent?.();
      return { words: reply === 'accept' ? say.delivery.accepted : say.delivery.sentBack };
    });
  };
  const words = reply === 'accept' ? say.delivery.sendAccept : say.delivery.sendDefects;
  return (
    <View style={{ gap: 16 }}>
      <Brought of={form} sends />
      <Answers<Answer>
        label={say.delivery.label}
        answers={[
          { id: 'accept', words: say.delivery.accept, does: say.delivery.acceptDoes },
          { id: 'defects', words: say.delivery.defects, does: say.delivery.defectsDoes },
        ]}
        chosen={reply}
        onAnswer={(next) => {
          form.set({ reply: next });
          setPressed(true);
          setMissing(false);
        }}
      />
      <Unfolds open={!!reply}>
        <View ref={opened} style={{ gap: 16 }}>
          <Field label={reply === 'accept' ? say.delivery.note : say.delivery.wrong} value={note} onChange={(next) => form.set({ note: next.slice(0, reply === 'accept' ? SHORT : LONG) })} kind="lines" error={lacks ? say.delivery.needWrong : undefined} focused={pressed && reply === 'defects'} />
          <View style={{ alignItems: layout === 'phone' ? 'stretch' : 'flex-start' }}>
            <Go onPress={send} waiting={busy && chosen !== LEFT} wide={layout === 'phone'} landing={matter.key} said={say.about(words, taskName)}>
              {words}
            </Go>
          </View>
        </View>
      </Unfolds>
      {error && chosen !== LEFT ? <NotSaved error={error} /> : null}
    </View>
  );
}

/** What "Not this week" is kept as among the answers. */
const LEFT = 'left';
/** As much as the server keeps with an acceptance, and with a list of what is wrong. */
const [SHORT, LONG] = [500, 2000];
