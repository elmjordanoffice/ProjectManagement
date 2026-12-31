import { useState } from 'react';
import { View } from 'react-native';
import type { TileSize } from '@almodeer/tokens';
import { Brought } from '../../drafts/Brought';
import { useForm } from '../../drafts/useDraft';
import { Answers, Field, Go, LeadFoot, LeadLine, NotSaved, Panel, Third, Tile, Unfolds, useBringUp, useLook, useTell, Words } from '../../kit';
import { useDayPage } from '../day';
import { HandEnds, HandSays, NextTile } from '../hand/Parts';
import { leaving } from '../leave';
import { AskThem } from './Letters';
import { daysLeft, SAID, type AnswerMatter } from './party';
import { usePartyWords } from './usePartyDay';

/** What was delivered by its name, and how long is left to answer it, with the answers under it. On a phone they are over the page. */
export function DeliveryTile({ matter }: { matter: AnswerMatter }) {
  const { layout } = useLook();
  const { acts, say: words, today, visit } = useDayPage();
  const say = usePartyWords();
  const [answering, setAnswering] = useState(false);
  const phone = layout === 'phone';
  const { delivery } = matter;
  const { id, round, deliveredOn, reviewDue } = delivery;
  const thing = say.thing(delivery);
  const { busy, chosen, error } = visit.of(matter.key);
  // Where no answer counts as accepting it, putting it off would be an answer: it stays.
  const leave = delivery.silenceAccepts ? null : leaving(matter, { acts, say: words });
  const reply = <Reply key={`${matter.key} ${delivery.version}`} matter={matter} onSent={() => setAnswering(false)} />;
  return (
    <Tile tone="lead" size="lead">
      <HandSays high={SAID}>
        <LeadLine {...say.forAnswer(reviewDue === null ? null : daysLeft(today, reviewDue))} />
        <View style={{ marginTop: phone ? 12 : 18, gap: 4 }}>
          <Named of={delivery} />
          <Words as="note" tone="mute">
            {say.delivered(deliveredOn, round)}
          </Words>
          {reviewDue === null ? null : (
            <Words as="note">
              <By on={reviewDue} days={delivery.reviewDays} />
            </Words>
          )}
        </View>
      </HandSays>
      {phone ? null : <View style={{ marginTop: 20, maxWidth: 560 }}>{reply}</View>}
      <LeadFoot>
        {phone ? (
          <Go arrow wide onPress={() => setAnswering(true)} said={say.about(say.delivery.give, thing)} landing={matter.key}>
            {say.delivery.give}
          </Go>
        ) : null}
        <AskThem key={`${id}.${round}`} id={`delivery.${id}.${round}`} about={{ name: thing, deliveredOn }} words={say.ask.question} as="second" wide={phone} />
        {leave ? (
          <View style={{ flexDirection: 'row' }}>
            <Third landing={matter.key} said={say.about(leave.words, thing)} onPress={() => (busy ? undefined : void visit.act(matter.key, leave.does, LEFT))}>
              {leave.words}
            </Third>
          </View>
        ) : null}
      </LeadFoot>
      {error && chosen === LEFT ? <NotSaved error={error} /> : null}
      <HandEnds />
      {phone ? (
        <Panel open={answering} onClose={() => setAnswering(false)} title={say.asked(delivery)} fills>
          <View style={{ paddingTop: 8 }}>{reply}</View>
        </Panel>
      ) : null}
    </Tile>
  );
}

/** The same behind it: what came and by when to answer, and the way to answer it now. */
export function DeliveryNext({ matter: { key, delivery }, size }: { matter: AnswerMatter; size: TileSize }) {
  const say = usePartyWords();
  const { deliveredOn, reviewDue, round } = delivery;
  return <NextTile of={key} size={size} name={say.delivery.undated} what={say.asked(delivery)} why={say.delivered(deliveredOn, round)} on={reviewDue} by={reviewDue && say.answerBy(reviewDue)} does={say.delivery.give} />;
}

/** What came: the deliverable in the contract's own words, or a line of the page's own: several of them, or a sentence about its milestone. */
function Named({ of }: { of: AnswerMatter['delivery'] }) {
  const say = usePartyWords();
  return (
    <Words as="name" heading={3} balance {...(of.things.length === 1 ? { record: 'whole' as const } : null)}>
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
