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

/** What was delivered by its name, and how long is left to answer it, with the answers under it. On a phone they are over the page. */
export function DeliveryTile({ of: { one, waits }, alone }: { of: Waiting; /** Nothing stands beside it. */ alone: boolean }) {
  const { layout } = useLook();
  const { acts, say: words, today, visit } = useDayPage();
  const say = usePartyWords();
  const [answering, setAnswering] = useState(false);
  const phone = layout === 'phone';
  const { delivery } = one;
  const { id, round, deliveredOn, reviewDue } = delivery;
  const thing = say.thing(delivery);
  const { did, busy, chosen, error } = visit.of(one.key);
  const left = chosen === LEFT;
  const reply = <Reply key={`${one.key} ${delivery.version}`} matter={one} onSent={() => setAnswering(false)} />;
  return (
    <Tile tone="lead" size={alone ? 'full' : 'lead'}>
      <LeadLine {...(waits ? say.forAnswer(reviewDue === null ? null : daysLeft(today, reviewDue)) : { words: left ? say.delivery.undated : say.delivery.isIn })} />
      <View style={{ marginTop: phone ? 12 : 18, gap: 4 }}>
        <Named of={delivery} as="name" />
        <Words as="note" tone="mute">
          {say.delivered(deliveredOn, round)}
        </Words>
        {reviewDue === null ? null : (
          <Words as="note">
            <By on={reviewDue} days={delivery.reviewDays} />
          </Words>
        )}
      </View>
      {waits && !phone ? <View style={{ marginTop: 20, maxWidth: 560 }}>{reply}</View> : null}
      <LeadFoot>
        {did ? <Done {...did} landing={one.key} /> : null}
        {phone && waits ? (
          <Go arrow wide onPress={() => setAnswering(true)} said={say.about(say.delivery.give, thing)} landing={one.key}>
            {say.delivery.give}
          </Go>
        ) : null}
        <AskThem key={`${id}.${round}`} id={`delivery.${id}.${round}`} about={{ name: thing, deliveredOn }} words={say.ask.question} as="second" wide={phone} />
        {/* Where no answer counts as accepting it, putting it off would be an answer: it stays. */}
        {waits && !delivery.silenceAccepts ? (
          <View style={{ flexDirection: 'row' }}>
            <Third
              landing={one.key}
              said={say.about(words.notNow.act, thing)}
              onPress={() => (busy ? undefined : void visit.act(one.key, async () => ({ words: words.notNow.done, undo: await acts.putOff(one.parts) }), LEFT))}
            >
              {words.notNow.act}
            </Third>
          </View>
        ) : null}
      </LeadFoot>
      {error && left ? <NotSaved error={error} /> : null}
      {phone ? (
        <Panel open={answering && waits} onClose={() => setAnswering(false)} title={say.asked(delivery)} fills>
          <View style={{ paddingTop: 8 }}>{reply}</View>
        </Panel>
      ) : null}
    </Tile>
  );
}

/** What came: the deliverable in the contract's own words, or a line of the page's own: several of them, or a sentence about its milestone. */
function Named({ of, as }: { of: AnswerMatter['delivery']; as?: 'name' }) {
  const say = usePartyWords();
  return (
    <Words {...(as ? { as } : { weight: '600' as const })} heading={3} balance {...(of.things.length === 1 ? { record: 'whole' as const } : null)}>
      {say.asked(of)}
    </Words>
  );
}

/** By when, in red once it has passed, and what the contract gives for it. */
function By({ on, days }: { on: string; days?: number | null }) {
  const { today } = useDayPage();
  const say = usePartyWords();
  return (
    <Words weight="600" tone={on < today ? 'lateInk' : 'ink'} piece={!days}>
      {say.answerBy(on, days)}
    </Words>
  );
}

/** What was answered on this visit about the other deliveries. The one that is asked about says its own answer. */
const sentOf = ({ one, told }: Waiting) => told.filter((matter) => matter !== one);
export const hasMore = (of: Waiting, more: number): boolean => sentOf(of).length + of.others.length + more > 0;

/** What else there is for them beside the delivery that is asked about: what they answered on this visit, and what still waits. */
export function MoreTile({ of, more, children }: { of: Waiting; /** How many other things need them, whose rows are the children. */ more: number; children?: ReactNode }) {
  const { layout } = useLook();
  const { say: words, visit } = useDayPage();
  const say = usePartyWords();
  const { others, pick } = of;
  const sent = sentOf(of);
  const left = others.length + more;
  if (!hasMore(of, more)) return null;
  return (
    <Tile size={layout === 'phone' ? 'full' : 'beside'} name={sent.length ? say.delivery.given : words.othersNeed(left)}>
      {sent.map((matter) => (
        <View key={matter.key} style={{ marginTop: 10, gap: 6 }}>
          <Named of={matter.delivery} />
          <Done {...visit.of(matter.key).did!} landing={matter.key} />
        </View>
      ))}
      {left ? (
        <View style={{ marginTop: sent.length ? 20 : 4 }}>
          {sent.length ? (
            <Words weight="600" heading={3}>
              {words.othersNeed(left)}
            </Words>
          ) : null}
          <Rows>
            {others.map(({ key, delivery }) => (
              <Row key={key} whole={delivery.things.length !== 1} name={say.asked(delivery)} note={delivery.reviewDue === null ? say.delivered(delivery.deliveredOn, delivery.round) : <By on={delivery.reviewDue} />} open={{ onPress: () => pick(key) }} caret />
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
  const { id, version } = matter.delivery;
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
            <Go onPress={send} waiting={busy && chosen !== LEFT} wide={layout === 'phone'} landing={matter.key} said={say.about(words, say.thing(matter.delivery))}>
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
