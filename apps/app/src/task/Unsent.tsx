import { View } from 'react-native';
import { Act, Acts, NotSaved, Second } from '../kit/parts';
import { useLook } from '../kit/look';
import { Words } from '../kit/Words';
import { errorCode } from '../lib/trpc';
import { Icon } from '../ui/Icon';
import { ClockCounterClockwiseIcon } from '../ui/icons';
import { Block } from './parts';
import { useAnswer } from './useAnswer';
import { useTaskPage } from './useTask';
import { toRecord, type Owner } from './view';

/** What stood against it, by the server's word for it. Anything else is worded as elsewhere. */
const WHY: Partial<Record<string, 'since' | 'passed' | 'old'>> = { answeredSince: 'since', expectedInPast: 'passed', answerTooOld: 'old' };

/**
 * An answer that was given without a connection: that it goes by itself, with the way to take it back, or why it couldn't be
 * recorded when it went, with what was said and written, to send as it is or to let go. `marked` where the answer itself stands
 * marked beside it.
 */
export function Unsent({ answer, marked = false }: { answer: ReturnType<typeof useAnswer>; marked?: boolean }) {
  const { c, m } = useLook();
  const { w } = useTaskPage();
  const { waiting, refused, why, error, pending } = answer;
  const held = waiting ?? refused;
  // One that is sent anew says what came of it itself.
  if (!held || pending || error) return null;
  const said = held.expectedOn ? w.fill(w.lands.on, { date: w.long(held.expectedOn) }) : marked && waiting ? null : w.question.levels[held.confidence!].words;
  if (!refused) {
    return (
      <View style={{ marginTop: 6 }}>
        {said ? <Words weight="600">{said}</Words> : null}
        <Acts>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 44, flexShrink: 1 }}>
            <Icon icon={ClockCounterClockwiseIcon} size={18} color={c.mute} />
            <Words weight="600" style={{ flexShrink: 1 }}>
              {w.question.kept}
            </Words>
          </View>
          <Act small onPress={answer.undo}>
            {w.schedule.undo}
          </Act>
        </Acts>
      </View>
    );
  }
  const code = errorCode(why);
  const again = () => (refused.expectedOn ? answer.land(refused.expectedOn, refused) : answer.say(refused.confidence!, refused));
  return (
    <View style={{ marginTop: 12, gap: 8 }}>
      <NotSaved error={why} why={(code && WHY[code] && m.waiting[WHY[code]]) || undefined} />
      <View>
        <Words weight="600">{said}</Words>
        {refused.note ? (
          <Words as="note" record="whole" weight="400" balance={false}>
            {refused.note}
          </Words>
        ) : null}
      </View>
      <Acts>
        {code === 'expectedInPast' ? null : <Second onPress={again}>{w.question.again}</Second>}
        <Act small onPress={answer.letGo}>
          {m.waiting.drop}
        </Act>
      </Acts>
    </View>
  );
}

function UnsentOf({ owner }: { owner: Owner }) {
  const answer = useAnswer(owner);
  return answer.waiting || answer.refused ? (
    <Block gap={14}>
      <Unsent answer={answer} />
    </Block>
  ) : null;
}

/** The same over what the task was opened for, where that isn't the question itself. */
export function UnsentAnswers() {
  const { mine, owners, canEdit } = useTaskPage();
  return (mine ? [mine] : toRecord(owners, canEdit)).map((owner) => <UnsentOf key={owner.id} owner={owner} />);
}
