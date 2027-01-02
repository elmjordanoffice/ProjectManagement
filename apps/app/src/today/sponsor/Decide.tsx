import { useState, type ComponentRef, type ReactNode } from 'react';
import { View } from 'react-native';
import { calendarDaysBetween } from '@almodeer/domain';
import type { TileSize } from '@almodeer/tokens';
import { sponsorDayWords } from '@almodeer/i18n';
import { useSponsorAnswer } from '../../decisions/useSponsorAnswer';
import { Brought } from '../../drafts/Brought';
import { Act, Acts, Answers, Choices, Done, Facts, Field, Go, LeadFoot, LeadLine, NotSaved, Panel, Second, Third, Tile, Unfolds, useBringUp, useLook, usePlace, Words } from '../../kit';
import { errorCode } from '../../lib/trpc';
import { Talk } from '../../status/Talk';
import { useDayPage } from '../day';
import { HandEnds, HandSays, NextTile } from '../hand/Parts';
import { leaving } from '../leave';
import { askPlace } from '../useSince';
import type { DecideMatter } from './sponsor';

export function useSponsorWords() {
  const { locale } = useLook();
  return sponsorDayWords(locale, useDayPage().today);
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
function useLeave(matter: DecideMatter): { words: string; press: () => void } | null {
  const { acts, say, visit } = useDayPage();
  const leave = leaving(matter, { acts, say });
  return leave && { words: leave.words, press: () => void visit.act(matter.key, leave.does, LEFT) };
}

/** What "Not this week" is kept as among the answers. */
const LEFT = 'left';

/** How high what is said of a question is on a phone: three lines of it, and by when under them. */
const SAID = 208;

/** What waits for them: how many days are left for it, what is asked and why, and the answers under it. On a phone they are over the page. */
export function DecideTile({ matter, managerName }: { matter: DecideMatter; managerName: string | null }) {
  const { layout } = useLook();
  const { go, open, say: words, today } = useDayPage();
  const say = useSponsorWords();
  const [answering, setAnswering] = useState(false);
  const leave = useLeave(matter);
  const { ask } = matter;
  const phone = layout === 'phone';
  const page = go({ href: `/run/decisions/${ask.id}` });
  const about = say.about(words.matter.openDecision, ask.question);
  return (
    <Tile tone="lead" size="lead">
      <HandSays high={SAID}>
        <LeadLine {...say.forDecision(ask.decideBy ? calendarDaysBetween(today, ask.decideBy) : null)} open={phone ? undefined : { ...page, words: words.matter.openDecision, said: about }} />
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
          <When matter={matter} />
        </View>
      </HandSays>
      <LeadFoot>
        {phone ? (
          <>
            <Go arrow wide onPress={() => setAnswering(true)} said={say.about(say.decide, ask.question)} landing={matter.key}>
              {say.decide}
            </Go>
            <Second wide onPress={() => open({ ask: ask.id })} said={say.about(say.ask, ask.question)}>
              {say.ask}
            </Second>
          </>
        ) : (
          <View style={{ flexBasis: '100%', maxWidth: 520 }}>
            <Deciding key={ask.id} matter={matter} managerName={managerName} />
          </View>
        )}
        {/* The answers are the tile's own. What puts them off is quiet. */}
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 24 }}>
          {phone ? (
            <Third {...page} said={about}>
              {words.matter.openDecision}
            </Third>
          ) : (
            <Third onPress={() => open({ ask: ask.id })} said={say.about(say.ask, ask.question)}>
              {say.ask}
            </Third>
          )}
          {leave ? (
            <Third onPress={leave.press} landing={matter.key} said={say.about(leave.words, ask.question)}>
              {leave.words}
            </Third>
          ) : null}
        </View>
      </LeadFoot>
      <HandEnds />
      {phone ? (
        <Panel open={answering} onClose={() => setAnswering(false)} title={ask.question} fills>
          <View style={{ paddingTop: 8, gap: 16 }}>
            {ask.why ? (
              <Words tone="mute" record="whole">
                {ask.why}
              </Words>
            ) : null}
            <Deciding key={ask.id} matter={matter} managerName={managerName} onSent={() => setAnswering(false)} />
          </View>
        </Panel>
      ) : null}
    </Tile>
  );
}

/** By when, in red once it has passed, when they were reminded of it, and that they asked something first. */
function When({ matter: { ask } }: { matter: DecideMatter }) {
  const { today } = useDayPage();
  const say = useSponsorWords();
  if (!ask.decideBy && !ask.remindedOn && !ask.askedBack) return null;
  return (
    <Facts
      of={[
        ask.decideBy ? (
          <Words as="note" weight="600" tone={ask.decideBy < today ? 'lateInk' : 'ink'} piece>
            {say.by(ask.decideBy)}
          </Words>
        ) : null,
        ask.remindedOn ? say.reminder(ask.remindedOn) : null,
        ask.askedBack ? say.askedBack(ask.askedBack) : null,
      ]}
    />
  );
}

/** The same behind it: what it asks, why and by when, and the way to answer it now. */
export function DecideNext({ matter: { ask, key }, size }: { matter: DecideMatter; size: TileSize }) {
  const { hand } = useDayPage();
  const say = useSponsorWords();
  // Options of its own say what the question is between. Yes and no go without saying.
  const choices = ask.asks === 'decide' ? ask.options.map((option) => say.option(option).words) : [];
  return <NextTile of={key} size={size} name={hand.decision.toMake} what={ask.question} why={ask.why} choices={choices} on={ask.decideBy} by={ask.decideBy && say.by(ask.decideBy)} does={say.decide} />;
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
        {leave ? (
          <Act small landing={matter.key} onPress={leave.press}>
            {leave.words}
          </Act>
        ) : null}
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
        <Talk target={{ projectId, subjectType: 'decision', subjectId: ask.id, readers: { kind: 'decision' }, asks: true }} />
      </View>
    </Panel>
  ));
}
