import { useState } from 'react';
import { View } from 'react-native';
import { Tick } from '../../drawings';
import { Act, Acts, Answers, Col, Cols, Done, Facts, Field, Go, NotSaved, Second, useBringUp, useLook, usePage, useTell, Words } from '../../kit';
import { useDayPage } from '../day';
import { AskThem } from './Letters';
import { daysLeft, type AnswerMatter } from './party';
import { Rights } from './Rights';
import { usePartyWords } from './usePartyDay';

/** Each delivery that waits for the reader's answer, beside what the contract gives them for it. */
export function Deliveries({ of }: { of: readonly AnswerMatter[] }) {
  const { layout } = useLook();
  const { wide } = usePage();
  const { visit } = useDayPage();
  const phone = layout === 'phone';
  // One answer at a time is the page's action: the first that is still open.
  const first = of.find((m) => !visit.settled(m.key));
  const all = (
    <View style={{ gap: 44 }}>
      {of.map((matter) => (
        <Delivery key={matter.key} matter={matter} lead={matter === first} />
      ))}
    </View>
  );
  return (
    <View style={{ marginTop: phone ? 18 : 32 }}>
      {wide ? (
        <Cols>
          <Col of={7}>{all}</Col>
          <Col of={5}>
            <View style={{ paddingStart: 40 }}>
              <Rights />
            </View>
          </Col>
        </Cols>
      ) : (
        <View style={{ gap: 36 }}>
          {all}
          <Rights />
        </View>
      )}
    </View>
  );
}

type Reply = 'accept' | 'defects';

/** What was delivered, how long is left to answer, and the answer: accepted, or what is wrong with it. */
function Delivery({ matter, lead }: { matter: AnswerMatter; lead: boolean }) {
  const { layout } = useLook();
  const { acts, say: words, today, visit } = useDayPage();
  const say = usePartyWords();
  const tell = useTell();
  const phone = layout === 'phone';
  const { id, taskName, round, deliveredOn, reviewDue, version } = matter.delivery;
  const { busy, chosen, did, error } = visit.of(matter.key);
  const [reply, setReply] = useState<Reply | null>(null);
  const [note, setNote] = useState('');
  const [missing, setMissing] = useState(false);
  const left = reviewDue === null ? null : daysLeft(today, reviewDue);
  const opened = useBringUp(reply);
  const lacks = missing && reply === 'defects' && !note.trim();
  const send = () => {
    if (reply === 'defects' && !note.trim()) {
      setMissing(true);
      tell(say.delivery.needWrong);
      return;
    }
    void visit.act(matter.key, async () => {
      await acts.accept({ id, version, accept: reply === 'accept', note: note.trim() || null });
      return { words: reply === 'accept' ? say.delivery.accepted : say.delivery.sentBack };
    });
  };
  const Send = lead ? Go : Second;
  return (
    <View role="region" aria-label={taskName}>
      <Words as="name" heading={2} record="longer">
        {taskName}
      </Words>
      <Words as="note" tone="mute" style={{ marginTop: 2 }}>
        {say.delivered(deliveredOn, round)}
      </Words>
      {did ? null : reviewDue !== null && left !== null ? (
        <View style={{ marginTop: 16, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 12, rowGap: 8 }}>
          {/* In large letters the two facts take a line each beside their marks, never past the edge. */}
          <View style={{ flexShrink: 1, minWidth: 0 }}>
            <Facts
              of={[
                <Words key="by" as="note" tone="ink" weight="600">
                  {say.answerBy(reviewDue)}
                </Words>,
                <Words key="left" as="note" tone={left < 0 ? 'lateInk' : 'mute'} weight={left < 0 ? '600' : undefined}>
                  {say.left(left)}
                </Words>,
              ]}
            />
          </View>
          {left !== 0 && Math.abs(left) <= MOST ? <Tick days={Math.abs(left)} kind={left > 0 ? 'plan' : 'past'} tone={left > 0 ? 'ink' : 'late'} /> : null}
        </View>
      ) : null}
      <View style={{ marginTop: 18 }}>
        {did ? (
          <Done {...did} landing={matter.key} />
        ) : (
          <View style={{ gap: 18 }}>
            <Answers<Reply>
              label={say.delivery.label}
              answers={[
                { id: 'accept', words: say.delivery.accept, does: say.delivery.acceptDoes },
                { id: 'defects', words: say.delivery.defects, does: say.delivery.defectsDoes },
              ]}
              chosen={reply}
              onAnswer={(next) => {
                setReply(next);
                setMissing(false);
              }}
            />
            {reply ? (
              <View ref={opened} style={{ gap: 18 }}>
                <Field label={reply === 'accept' ? say.delivery.note : say.delivery.wrong} value={note} onChange={(next) => setNote(next.slice(0, reply === 'accept' ? SHORT : LONG))} kind="lines" error={lacks ? say.delivery.needWrong : undefined} focused={reply === 'defects'} />
                <View style={{ alignItems: phone ? 'stretch' : 'flex-start' }}>
                  <Send onPress={send} waiting={busy && chosen !== LEFT} wide={phone} landing={matter.key}>
                    {reply === 'accept' ? say.delivery.sendAccept : say.delivery.sendDefects}
                  </Send>
                </View>
              </View>
            ) : null}
            {error ? <NotSaved error={error} /> : null}
          </View>
        )}
      </View>
      {did ? null : (
        <View style={{ marginTop: 6 }}>
          <Acts>
            <AskThem id={`delivery.${id}.${round}`} about={{ name: taskName, deliveredOn }} words={say.ask.question} as="act" />
            {visit.isOpen(matter.key) ? (
              <Act onPress={() => void visit.act(matter.key, async () => ({ words: words.notNow.done, undo: await acts.putOff(matter.parts) }), LEFT)} waiting={busy && chosen === LEFT} landing={matter.key}>
                {words.notNow.act}
              </Act>
            ) : null}
          </Acts>
        </View>
      )}
    </View>
  );
}

/** What "Not this week" is kept as among the answers. */
const LEFT = 'left';
/** Past this many a day is no longer counted one by one. */
const MOST = 60;
/** As much as the server keeps with an acceptance, and with a list of what is wrong. */
const [SHORT, LONG] = [500, 2000];
