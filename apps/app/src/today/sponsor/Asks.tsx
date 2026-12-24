import { useState, type ComponentRef } from 'react';
import { View } from 'react-native';
import { calendarDaysBetween } from '@almodeer/domain';
import { sponsorDayWords } from '@almodeer/i18n';
import { Act, Acts, Answers, Choices, Done, Field, Go, NotSaved, Panel, useBringUp, useLook, usePage, usePlace, Words } from '../../kit';
import { errorCode } from '../../lib/trpc';
import { Talk } from '../../status/Talk';
import { useDayPage } from '../day';
import { askPlace } from '../useSince';
import type { DecideMatter } from './sponsor';

/** A server keeps a reason of one line. */
const MAX = 500;
const ONE_LINE = /[\r\n\u2028\u2029]+/g;

export function useSponsorWords() {
  const { locale } = useLook();
  return sponsorDayWords(locale, useDayPage().today);
}

/** The decisions that wait, two of them side by side, and then what was sent, a line each. In a panel, whose title is what is asked, it isn't said again. */
export function Asks({ of, managerName, titled = false }: { of: readonly DecideMatter[]; managerName: string | null; titled?: boolean }) {
  const { visit } = useDayPage();
  const { layout, scale, c } = useLook();
  const { width } = usePage();
  const phone = layout === 'phone';
  const waiting = of.filter((m) => !visit.settled(m.key));
  const sent = of.filter((m) => visit.settled(m.key));
  const beside = waiting.length === 2 && width / scale >= 700;
  return (
    <View style={{ marginTop: titled ? 4 : phone ? 20 : 36 }}>
      {waiting.length ? (
        <View style={beside ? { flexDirection: 'row', gap: width >= 900 ? 56 : 40 } : { gap: phone ? 40 : 44 }}>
          {waiting.map((matter) => (
            <View key={matter.key} style={beside ? { flex: 1, minWidth: 0 } : { maxWidth: phone ? undefined : 640 * scale }}>
              <Ask matter={matter} managerName={managerName} titled={titled} />
            </View>
          ))}
        </View>
      ) : null}
      {sent.map((matter, i) => (
        <View key={matter.key} style={{ marginTop: i || !waiting.length ? 0 : phone ? 36 : 44, borderTopWidth: 1, borderColor: c.hair, paddingVertical: phone ? 16 : 24 }}>
          <Sent matter={matter} />
        </View>
      ))}
    </View>
  );
}

/** One that was answered: what was asked, and what was decided. */
function Sent({ matter }: { matter: DecideMatter }) {
  const { layout } = useLook();
  const { visit } = useDayPage();
  const phone = layout === 'phone';
  return (
    <View style={{ flexDirection: phone ? 'column' : 'row', justifyContent: 'space-between', alignItems: phone ? 'stretch' : 'center', columnGap: 40, rowGap: 4 }}>
      <View style={{ flexShrink: 1, maxWidth: phone ? undefined : 600 }}>
        <Words weight="600" record="whole" heading={2} balance>
          {matter.ask.question}
        </Words>
      </View>
      <Done {...visit.of(matter.key).did!} landing={matter.key} />
    </View>
  );
}

/** By when; what is asked, as the project manager wrote it; why; and its answers, of equal weight. The first press chooses, and a line of why is sent with it. */
function Ask({ matter, managerName, titled }: { matter: DecideMatter; managerName: string | null; titled: boolean }) {
  const { layout } = useLook();
  const { acts, go, open, say: words, today, visit } = useDayPage();
  const say = useSponsorWords();
  const { ask } = matter;
  const phone = layout === 'phone';
  const place = usePlace<ComponentRef<typeof View>>(askPlace(ask.id));
  const [chosen, setChosen] = useState<string | null>(null);
  const [reason, setReason] = useState('');
  const { busy, error } = visit.of(matter.key);
  const options = ask.options.map((option) => ({ id: option.id, ...say.option(option) }));
  const guides = chosen === 'back_to_project';
  const opened = useBringUp(chosen);
  const late = ask.decideBy !== null && ask.decideBy < today;
  const send = () => {
    const given = options.find((o) => o.id === chosen);
    if (!given || !reason.trim()) return;
    void visit.act(matter.key, async () => {
      await acts.decide({ id: ask.id, version: ask.version, optionId: given.id, reason: reason.trim() });
      return { words: say.sent(given.given, managerName) };
    });
  };
  const oneLine = errorCode(error) === 'oneLineReason';
  return (
    <View ref={place} nativeID={askPlace(ask.id)} role="region" aria-label={ask.question}>
      {ask.decideBy || ask.remindedOn ? (
        <Words as="note" tone="mute" style={{ marginBottom: 10 }}>
          {ask.decideBy ? (
            <>
              <Words weight="600" tone={late ? 'lateInk' : 'ink'} piece>
                {say.by(ask.decideBy)}
              </Words>
              {` ${say.left(calendarDaysBetween(today, ask.decideBy))}`}
            </>
          ) : null}
          {ask.remindedOn ? `${ask.decideBy ? ' · ' : ''}${say.reminder(ask.remindedOn)}` : ''}
        </Words>
      ) : null}
      {titled ? null : (
        <Words as="name" record="whole" heading={2} balance>
          {ask.question}
        </Words>
      )}
      {ask.why ? (
        <Words as={titled ? 'body' : 'note'} tone="mute" record="whole" balance={!titled} style={{ marginTop: titled ? 0 : 6 }}>
          {ask.why}
        </Words>
      ) : null}
      <View style={{ marginTop: 16 }}>
        {ask.asks === 'decide' ? (
          <Choices label={say.answer} choices={options.map(({ id, words: w, note }) => ({ id, words: w, note }))} chosen={chosen} onChoose={setChosen} />
        ) : (
          <Answers label={say.answer} answers={options.map(({ id, words: w }) => ({ id, words: w }))} chosen={chosen} onAnswer={setChosen} />
        )}
      </View>
      {chosen ? (
        <View ref={opened} style={{ marginTop: 14, gap: 14 }}>
          <Field label={guides ? say.guidance : say.reason} value={reason} onChange={(typed) => setReason(typed.replace(ONE_LINE, ' ').slice(0, MAX))} onSubmit={send} error={oneLine ? (guides ? say.notYet.guidance : say.notYet.reason) : null} />
          <Acts>
            <Go onPress={send} waiting={busy} wide={phone} landing={matter.key} notYet={reason.trim() ? undefined : guides ? say.notYet.guidance : say.notYet.reason} said={say.about(say.send(managerName), ask.question)}>
              {say.send(managerName)}
            </Go>
          </Acts>
        </View>
      ) : null}
      {error && !oneLine ? <NotSaved error={error} /> : null}
      <View style={{ marginTop: 4 }}>
        <Acts>
          <Act small onPress={() => open({ ask: ask.id })} said={say.about(say.ask, ask.question)}>
            {say.ask}
          </Act>
          <Act small {...go({ href: `/run/decisions/${ask.id}` })} said={say.about(words.matter.openDecision, ask.question)}>
            {words.matter.openDecision}
          </Act>
          <Act small landing={`${matter.key}:later`} onPress={() => void visit.act(matter.key, async () => ({ words: words.notNow.done, undo: await acts.putOff(matter.parts) }))} said={say.about(words.notNow.act, ask.question)}>
            {words.notNow.act}
          </Act>
        </Acts>
      </View>
    </View>
  );
}

/** What the sponsor asks back before deciding: the decision's own comments, which its project reads. */
export function AskFirst({ asks }: { asks: readonly DecideMatter['ask'][] }) {
  const { over, projectId, shut } = useDayPage();
  const say = useSponsorWords();
  return asks.map((ask) => (
    <Panel key={ask.id} open={typeof over === 'object' && over !== null && 'ask' in over && over.ask === ask.id} onClose={shut} title={say.ask} fills>
      <View style={{ gap: 20 }}>
        <Words as="name" record="whole">
          {ask.question}
        </Words>
        <Talk target={{ projectId, subjectType: 'decision', subjectId: ask.id, readers: { kind: 'decision' } }} />
      </View>
    </Panel>
  ));
}
