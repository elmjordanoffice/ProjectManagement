/** The sponsor answers here what they were asked, as they do on their Today: an answer, a line of why where it needs one, and it is sent. */
import { View } from 'react-native';
import { sponsorDayWords, type DecisionPageWords } from '@almodeer/i18n';
import { Brought } from '../drafts/Brought';
import { Act, Acts, Answers, Field, Go, NotSaved, useBringUp, useLanding, useLook, useTell, Words } from '../kit';
import { errorCode } from '../lib/trpc';
import { Options, thenOf } from './parts';
import type { DecisionActs, DecisionRead } from './useDecision';
import { useSponsorAnswer } from './useSponsorAnswer';

export function Yours({ read, acts, w }: { read: DecisionRead; acts: DecisionActs; w: DecisionPageWords }) {
  const { layout, locale } = useLook();
  const tell = useTell();
  const land = useLanding();
  const { options, today } = read.of;
  const ask = read.of.ask!;
  const say = sponsorDayWords(locale, today);
  const { form, chosen, choose, reason, missing, notYet, field } = useSponsorAnswer({ id: read.of.decision.id, asks: ask.asks, options, say });
  const opened = useBringUp(chosen);
  const { answer } = acts;
  const oneLine = errorCode(answer.error) === 'oneLineReason';
  const send = () => {
    const given = options.find((o) => o.id === chosen);
    if (!given || notYet || answer.isPending) return;
    void answer.mutateAsync({ optionId: given.id, reason }, { onSuccess: () => tell(say.sent(say.option(given).given, ask.askedBy)) }).then(form.letGo, () => undefined);
  };
  return (
    <View>
      {ask.asks === 'decide' ? (
        <Options read={read} options={options} chosen={chosen} onChoose={choose} label={say.answer} w={w} />
      ) : (
        <Answers label={say.answer} answers={options.map((o) => ({ id: o.id, words: say.option(o).words, does: thenOf(locale, read, o, w) ?? '' }))} chosen={chosen} onAnswer={choose} />
      )}
      {chosen ? (
        <View ref={opened} style={{ marginTop: 20, gap: 14 }}>
          <Brought of={form} sends />
          <Field {...field} onSubmit={send} error={oneLine ? missing : null} />
          <Acts>
            <Go onPress={send} waiting={answer.isPending} wide={layout === 'phone'} notYet={notYet}>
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
        {ask.askedBack && !ask.askedBack.answered ? (
          <Words as="note" tone="mute">
            {w.askedBackOf({ me: true, name: ask.askedBack.by }, ask.askedBack.on)}
          </Words>
        ) : null}
        <Acts>
          <Act small onPress={() => land('comments')}>
            {w.askFirst}
          </Act>
        </Acts>
      </View>
    </View>
  );
}
