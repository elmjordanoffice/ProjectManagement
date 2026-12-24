import { useEffect, useRef, type ComponentRef } from 'react';
import { View } from 'react-native';
import { CONFIDENCE_LEVELS, type Confidence } from '@almodeer/domain';
import { Act, Acts, Answers, Done, Go, NotSaved, Second } from '../kit/parts';
import { useLook } from '../kit/look';
import { Words } from '../kit/Words';
import { Icon } from '../ui/Icon';
import { ClockCounterClockwiseIcon } from '../ui/icons';
import { isWeb } from '../ui/web';
import { useWhy, WhyField, OfferLine } from './Offer';
import { useAnswer } from './useAnswer';
import { useTaskPage } from './useTask';
import type { Owner } from './view';

const TROUBLE: readonly Confidence[] = ['at_risk', 'will_miss'];

/** The date a piece of work is asked about: both, while the contract gives two. */
export const askedDate = ({ w, c, task }: Pick<ReturnType<typeof useTaskPage>, 'w' | 'c' | 'task'>): string => {
  const due = c?.due ?? task.due ?? task.finish;
  return w.due(c?.otherDue ? [due, c.otherDue] : [due]);
};

/** What would help is being asked, so there is one place to write at a time. */
export function useAskingHelp(): boolean {
  const { mine, lead } = useTaskPage();
  const { given, waiting, pending } = useAnswer(mine);
  return lead === 'question' && !!given && TROUBLE.includes(given.confidence) && !given.note && !waiting && !pending;
}

/** "Will it be done by 18 April?" with four answers, each saved as it is pressed. For an owner who can't sign in, the manager presses what they said. */
export function Question({ owner }: { owner: Owner }) {
  const { c: colour } = useLook();
  const page = useTaskPage();
  const { w, task, go } = page;
  const q = w.question;
  const answer = useAnswer(owner);
  const why = useWhy(owner);
  const { given, waiting } = answer;
  const chosen = waiting?.confidence ?? (answer.pending ? (answer.sent?.confidence ?? null) : (given?.confidence ?? null));
  const before = given ? null : owner.checkedOn && owner.confidence ? { level: q.levels[owner.confidence].words, date: w.long(owner.checkedOn) } : null;
  const ask = w.fill(task.milestone ? q.askMet : q.ask, { date: askedDate(page) });
  const help = given && TROUBLE.includes(given.confidence) && !waiting && !answer.pending;
  // What opens under the answer is brought whole into view.
  const asks = !!help && !given.note;
  const opened = useRef<ComponentRef<typeof View>>(null);
  const stood = useRef(asks);
  useEffect(() => {
    if (asks && !stood.current && isWeb) (opened.current as unknown as HTMLElement | null)?.scrollIntoView({ block: 'nearest' });
    stood.current = asks;
  }, [asks]);
  const press = (level: Confidence) => {
    if (level === 'will_miss') return go({ at: 'give', owner: owner.id });
    // What Deputy wrote goes with the answer once it has been used.
    answer.say(level, why.used ? why.given : {});
  };
  return (
    <View>
      <Words as="name" heading={3} balance>
        {ask}
      </Words>
      <Words as="note" tone="mute" style={{ marginTop: 4 }}>
        {before ? (owner.me ? w.fill(q.last, before) : w.person(q.lastOf, owner.name, before)) : given ? q.press : owner.me ? `${q.none}. ${q.press}` : w.person(q.noneOf, owner.name)}
      </Words>
      <View style={{ marginTop: 14 }}>
        <Answers label={owner.me ? q.label : w.person(q.labelOf, owner.name)} chosen={chosen} onAnswer={press} answers={CONFIDENCE_LEVELS.map((id) => ({ id, ...q.levels[id] }))} />
      </View>
      {answer.error ? (
        <View style={{ marginTop: 12, gap: 10 }}>
          <NotSaved error={answer.error} />
          {answer.sent ? (
            <Acts>
              <Second onPress={() => answer.say(answer.sent!.confidence, answer.sent!)}>{q.again}</Second>
            </Acts>
          ) : null}
        </View>
      ) : waiting ? (
        <View style={{ marginTop: 6 }}>
          <Acts>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 44, flexShrink: 1 }}>
              <Icon icon={ClockCounterClockwiseIcon} size={18} color={colour.mute} />
              <Words weight="600" style={{ flexShrink: 1 }}>
                {q.kept}
              </Words>
            </View>
            <Act small onPress={answer.undo}>
              {w.schedule.undo}
            </Act>
          </Acts>
        </View>
      ) : given && !answer.pending ? (
        <View style={{ marginTop: 6 }}>
          <Done words={given.note && help ? q.sent : owner.me ? q.saved : w.lands.recorded} undo={answer.undo} landing="answer" />
        </View>
      ) : null}
      {asks ? (
        <View ref={opened} style={{ marginTop: 14, gap: 12, paddingBottom: 12 }}>
          <WhyField why={why} label={q.help} placeholder={q.optional} help={q.team} />
          {why.words.trim() ? (
            <Acts>
              <Go
                waiting={answer.pending}
                onPress={() => {
                  answer.say(given!.confidence, why.given);
                  why.clear();
                }}
              >
                {q.send}
              </Go>
            </Acts>
          ) : null}
        </View>
      ) : help && given.note ? (
        <Words as="note" record="whole" weight="400" balance={false} style={{ marginTop: 2 }}>
          {given.note}
        </Words>
      ) : why.offer ? (
        <OfferLine why={why} />
      ) : null}
    </View>
  );
}
