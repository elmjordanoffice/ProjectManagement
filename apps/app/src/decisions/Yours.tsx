/** The sponsor answers here what they were asked, as they do on their Today: an answer, a line of why, and it is sent. */
import { View } from 'react-native';
import { sponsorDayWords, type DecisionPageWords } from '@almodeer/i18n';
import { Brought } from '../drafts/Brought';
import { useForm } from '../drafts/useDraft';
import { Act, Acts, Answers, Field, Go, NotSaved, useBringUp, useLanding, useLook, useTell, Words } from '../kit';
import { errorCode } from '../lib/trpc';
import { NO_ANSWER } from './draft';
import { Options, thenOf } from './parts';
import type { DecisionActs, DecisionRead } from './useDecision';

/** The server keeps a reason of one line. */
const MOST = 500;
const ONE_LINE = /[\r\n\u2028\u2029]+/g;

export function Yours({ read, acts, w }: { read: DecisionRead; acts: DecisionActs; w: DecisionPageWords }) {
  const { layout, locale } = useLook();
  const tell = useTell();
  const land = useLanding();
  const { options, today } = read.of;
  const ask = read.of.ask!;
  const say = sponsorDayWords(locale, today);
  const form = useForm('sponsorAnswer', read.of.decision.id, NO_ANSWER);
  const { why } = form.written;
  const chosen = options.some((o) => o.id === form.written.chosen) ? form.written.chosen : null;
  const setChosen = (id: string) => form.set({ chosen: id });
  const opened = useBringUp(chosen);
  const guides = chosen === 'back_to_project';
  const missing = guides ? say.notYet.guidance : say.notYet.reason;
  const { answer } = acts;
  const oneLine = errorCode(answer.error) === 'oneLineReason';
  const send = () => {
    const given = options.find((o) => o.id === chosen);
    if (!given || !why.trim() || answer.isPending) return;
    void answer.mutateAsync({ optionId: given.id, reason: why.trim() }, { onSuccess: () => tell(say.sent(say.option(given).given, ask.askedBy)) }).then(form.letGo, () => undefined);
  };
  return (
    <View>
      {ask.asks === 'decide' ? (
        <Options read={read} options={options} chosen={chosen} onChoose={setChosen} label={say.answer} w={w} />
      ) : (
        <Answers label={say.answer} answers={options.map((o) => ({ id: o.id, words: say.option(o).words, does: thenOf(locale, read, o, w) ?? '' }))} chosen={chosen} onAnswer={setChosen} />
      )}
      {chosen ? (
        <View ref={opened} style={{ marginTop: 20, gap: 14 }}>
          <Brought of={form} sends />
          <Field label={guides ? say.guidance : say.reason} value={why} onChange={(typed) => form.set({ why: typed.replace(ONE_LINE, ' ').slice(0, MOST) })} onSubmit={send} error={oneLine ? missing : null} />
          <Acts>
            <Go onPress={send} waiting={answer.isPending} wide={layout === 'phone'} notYet={why.trim() ? null : missing}>
              {say.send(ask.askedBy)}
            </Go>
          </Acts>
          <Words as="note" tone="mute">
            {w.askPanel.staysSent}
          </Words>
          {answer.error && !oneLine ? <NotSaved error={answer.error} /> : null}
        </View>
      ) : null}
      <View style={{ marginTop: 8 }}>
        <Acts>
          <Act small onPress={() => land('comments')}>
            {w.askFirst}
          </Act>
        </Acts>
      </View>
    </View>
  );
}
