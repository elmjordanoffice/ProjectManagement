import { useState, type ComponentRef, type ReactNode } from 'react';
import { View } from 'react-native';
import { calendarDaysBetween } from '@almodeer/domain';
import { sponsorDayWords } from '@almodeer/i18n';
import { useSponsorAnswer } from '../../decisions/useSponsorAnswer';
import { Brought } from '../../drafts/Brought';
import { Act, Acts, Answers, Choices, Done, Field, Go, LeadFoot, LeadLine, NotSaved, Panel, Row, Rows, Second, Third, Tile, TileActs, Unfolds, useBringUp, useLook, usePlace, Words } from '../../kit';
import { errorCode } from '../../lib/trpc';
import { Talk } from '../../status/Talk';
import { useDayPage, useSays } from '../day';
import { spoken } from '../says';
import { askPlace } from '../useSince';
import { inTurn, type DecideMatter, type InTurn, type ValueMatter } from './sponsor';

export function useSponsorWords() {
  const { locale } = useLook();
  return sponsorDayWords(locale, useDayPage().today);
}

interface Decisions extends InTurn<DecideMatter> {
  pick: (key: string) => void;
}

/** The decisions of the page, one asked about at a time. */
export function useDecisions(of: readonly DecideMatter[]): Decisions | null {
  const { pick, picked, visit } = useDayPage();
  const turn = inTurn(of, (key) => visit.of(key).did !== null, picked);
  return turn && { ...turn, pick };
}

/** Whoever follows a link to a question stands on it, wherever on the page it is. */
function Place({ id, children }: { id: string; children: ReactNode }) {
  const place = usePlace<ComponentRef<typeof View>>(askPlace(id));
  return (
    <View ref={place} nativeID={askPlace(id)}>
      {children}
    </View>
  );
}

/** Leaving it for this week. */
function useLeave(matter: DecideMatter) {
  const { acts, say, visit } = useDayPage();
  return () => void visit.act(matter.key, async () => ({ words: say.notNow.done, undo: await acts.putOff(matter.parts) }), LEFT);
}

/** What "Not this week" is kept as among the answers. */
const LEFT = 'left';

/** What waits for them: how many days are left for it, what is asked and why, and the answers under it. On a phone they are over the page. */
export function DecideTile({ of: { one, waits }, alone, managerName }: { of: Decisions; /** Nothing stands beside it. */ alone: boolean; managerName: string | null }) {
  const { layout } = useLook();
  const { go, open, say: words, today, visit } = useDayPage();
  const say = useSponsorWords();
  const [answering, setAnswering] = useState(false);
  const leave = useLeave(one);
  const { ask } = one;
  const phone = layout === 'phone';
  const { chosen, did } = visit.of(one.key);
  return (
    <Tile tone="lead" size={alone ? 'full' : 'lead'}>
      <LeadLine {...(waits ? say.forDecision(ask.decideBy ? calendarDaysBetween(today, ask.decideBy) : null) : { words: chosen === LEFT ? say.undated : say.isIn })} />
      <View style={{ marginTop: phone ? 12 : 18, gap: 6 }}>
        <Place id={ask.id}>
          <Words as="name" record="whole" heading={3} balance>
            {ask.question}
          </Words>
        </Place>
        {ask.why && !phone ? (
          <Words tone="mute" record="whole" balance style={{ maxWidth: 620 }}>
            {ask.why}
          </Words>
        ) : null}
        <When matter={one} />
      </View>
      {waits && !phone ? (
        <View style={{ marginTop: 20, maxWidth: 520 }}>
          <Deciding key={ask.id} matter={one} managerName={managerName} />
        </View>
      ) : null}
      <LeadFoot>
        {did ? <Done {...did} landing={one.key} /> : null}
        {phone && waits ? (
          <Go arrow wide onPress={() => setAnswering(true)} said={say.about(say.decide, ask.question)} landing={one.key}>
            {say.decide}
          </Go>
        ) : null}
        <Second wide={phone} onPress={() => open({ ask: ask.id })} said={say.about(say.ask, ask.question)}>
          {say.ask}
        </Second>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
          <Third {...go({ href: `/run/decisions/${ask.id}` })} said={say.about(words.matter.openDecision, ask.question)}>
            {words.matter.openDecision}
          </Third>
          {waits ? (
            <Third onPress={leave} landing={one.key} said={say.about(words.notNow.act, ask.question)}>
              {words.notNow.act}
            </Third>
          ) : null}
        </View>
      </LeadFoot>
      {phone ? (
        <Panel open={answering && waits} onClose={() => setAnswering(false)} title={ask.question} fills>
          <View style={{ paddingTop: 8, gap: 16 }}>
            {ask.why ? (
              <Words tone="mute" record="whole">
                {ask.why}
              </Words>
            ) : null}
            <Deciding key={ask.id} matter={one} managerName={managerName} onSent={() => setAnswering(false)} />
          </View>
        </Panel>
      ) : null}
    </Tile>
  );
}

/** By when, in red once it has passed, and when they were reminded of it. */
function When({ matter: { ask } }: { matter: DecideMatter }) {
  const { today } = useDayPage();
  const say = useSponsorWords();
  if (!ask.decideBy && !ask.remindedOn) return null;
  return (
    <Words as="note" tone="mute">
      {ask.decideBy ? (
        <Words weight="600" tone={ask.decideBy < today ? 'lateInk' : 'ink'} piece>
          {say.by(ask.decideBy)}
        </Words>
      ) : null}
      {ask.remindedOn ? `${ask.decideBy ? ' · ' : ''}${say.reminder(ask.remindedOn)}` : ''}
    </Words>
  );
}

/** What was decided on this visit about the other questions, and what else waits. The one that is asked about says its own answer. */
const besides = ({ one, others, told }: Decisions, values: readonly ValueMatter[]) => ({ sent: told.filter((m) => m !== one), more: others.length + values.length });
export const hasBesides = (of: Decisions, values: readonly ValueMatter[]): boolean => {
  const { sent, more } = besides(of, values);
  return sent.length + more > 0;
};

/** What else there is for them, beside what is asked: one by itself with why and by when, several in rows. A press asks about it in the dark tile. */
export function BesidesTile({ of, values }: { of: Decisions; /** What is asked of them that is no decision. */ values: readonly ValueMatter[] }) {
  const { layout } = useLook();
  const { open, say: words, visit } = useDayPage();
  const says = useSays();
  const say = useSponsorWords();
  const phone = layout === 'phone';
  const { others, pick } = of;
  const { sent, more } = besides(of, values);
  if (!sent.length && !more) return null;
  const [only] = others;
  if (only && more === 1 && !sent.length && !phone) return <NextTile matter={only} onPick={() => pick(only.key)} />;
  return (
    <Tile size={phone ? 'full' : 'beside'} name={sent.length ? say.decided : words.othersNeed(more)}>
      {sent.map((matter) => (
        <View key={matter.key} style={{ marginTop: 10, gap: 6 }}>
          <Words weight="600" record="whole" heading={3} balance>
            {matter.ask.question}
          </Words>
          <Done {...visit.of(matter.key).did!} landing={matter.key} />
        </View>
      ))}
      {more ? (
        <View style={{ marginTop: sent.length ? 20 : 4 }}>
          {sent.length ? (
            <Words weight="600" heading={3}>
              {words.othersNeed(more)}
            </Words>
          ) : null}
          <Rows>
            {others.map((matter) => (
              <Place key={matter.key} id={matter.ask.id}>
                <Row name={matter.ask.question} whole note={<When matter={matter} />} open={{ onPress: () => pick(matter.key) }} caret />
              </Place>
            ))}
            {values.map((matter) => (
              <Row key={matter.key} name={matter.value.title} note={spoken(says(matter))} open={{ onPress: () => open({ value: matter.value.benefitId }) }} caret />
            ))}
          </Rows>
        </View>
      ) : null}
    </Tile>
  );
}

/** The one other question that waits: what it asks, why and by when, and the way to answer it now. */
function NextTile({ matter: { ask, ...matter }, onPick }: { matter: DecideMatter; onPick: () => void }) {
  const { say: words } = useDayPage();
  const say = useSponsorWords();
  return (
    <Tile size="beside" name={words.othersNeed(1)}>
      <View style={{ marginTop: 14, gap: 6 }}>
        <Place id={ask.id}>
          <Words weight="600" record="whole" heading={3} balance>
            {ask.question}
          </Words>
        </Place>
        {ask.why ? (
          <Words as="note" tone="mute" record="whole" balance>
            {ask.why}
          </Words>
        ) : null}
        <When matter={{ ask, ...matter }} />
      </View>
      <TileActs>
        <Second onPress={onPick} said={say.about(say.decide, ask.question)}>
          {say.decide}
        </Second>
      </TileActs>
    </Tile>
  );
}

/** The answers, of equal weight. The first press chooses, and a line of why goes with it: an approval may go without. */
function Deciding({ matter, managerName, onSent }: { matter: DecideMatter; managerName: string | null; onSent?: () => void }) {
  const { layout } = useLook();
  const { acts, visit } = useDayPage();
  const say = useSponsorWords();
  const { ask } = matter;
  const { form, chosen, choose, reason, missing, notYet, field } = useSponsorAnswer({ id: ask.id, asks: ask.asks, options: ask.options, say });
  const { busy, chosen: pressed, error } = visit.of(matter.key);
  const options = ask.options.map((option) => ({ id: option.id, ...say.option(option) }));
  const opened = useBringUp(chosen);
  const send = () => {
    const given = options.find((o) => o.id === chosen);
    if (!given || notYet) return;
    void visit.act(matter.key, async () => {
      await acts.decide({ id: ask.id, version: ask.version, optionId: given.id, reason });
      form.letGo();
      onSent?.();
      return { words: say.sent(given.given, managerName) };
    });
  };
  const oneLine = errorCode(error) === 'oneLineReason';
  return (
    <View>
      {ask.asks === 'decide' ? (
        <Choices label={say.answer} choices={options.map(({ id, words: w, note }) => ({ id, words: w, note }))} chosen={chosen} onChoose={choose} />
      ) : (
        <Answers label={say.answer} answers={options.map(({ id, words: w }) => ({ id, words: w }))} chosen={chosen} onAnswer={choose} />
      )}
      <Unfolds open={!!chosen} style={{ marginTop: 14 }}>
        <View ref={opened} style={{ gap: 14 }}>
          <Brought of={form} sends />
          <Field {...field} onSubmit={send} error={oneLine ? missing : null} />
          <Go onPress={send} waiting={busy && pressed !== LEFT} wide={layout === 'phone'} landing={matter.key} notYet={notYet} said={say.about(say.send(managerName), ask.question)}>
            {say.send(managerName)}
          </Go>
        </View>
      </Unfolds>
      {error && !oneLine ? <NotSaved error={error} /> : null}
    </View>
  );
}

/** One decision in a panel, whose title is what is asked: by when and why, its answers, and the ways to look further into it or leave it. */
export function DecideHere({ matter, managerName }: { matter: DecideMatter; managerName: string | null }) {
  const { go, open, say: words, visit } = useDayPage();
  const say = useSponsorWords();
  const leave = useLeave(matter);
  const { ask } = matter;
  const { did } = visit.of(matter.key);
  if (did) return <Done {...did} landing={matter.key} />;
  return (
    <View style={{ gap: 14, paddingTop: 4 }}>
      <When matter={matter} />
      {ask.why ? (
        <Words tone="mute" record="whole">
          {ask.why}
        </Words>
      ) : null}
      <Deciding matter={matter} managerName={managerName} />
      <Acts>
        <Act small onPress={() => open({ ask: ask.id })}>
          {say.ask}
        </Act>
        <Act small {...go({ href: `/run/decisions/${ask.id}` })}>
          {words.matter.openDecision}
        </Act>
        <Act small landing={matter.key} onPress={leave}>
          {words.notNow.act}
        </Act>
      </Acts>
    </View>
  );
}

/** What the sponsor asks back before deciding: the decision's own comments, which its project reads. */
export function AskFirst({ asks }: { asks: readonly DecideMatter['ask'][] }) {
  const { over, projectId, shut } = useDayPage();
  const say = useSponsorWords();
  return asks.map((ask) => (
    <Panel key={ask.id} open={typeof over === 'object' && over !== null && 'ask' in over && over.ask === ask.id} onClose={shut} title={say.ask} about={ask.question} fills>
      <View style={{ gap: 20 }}>
        <Words as="name" record="whole">
          {ask.question}
        </Words>
        <Talk target={{ projectId, subjectType: 'decision', subjectId: ask.id, readers: { kind: 'decision' } }} />
      </View>
    </Panel>
  ));
}
