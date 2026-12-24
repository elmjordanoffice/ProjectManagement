import { View } from 'react-native';
import { Countdown, Term } from '../../drawings';
import { Act, Acts, Col, Cols, Facts, Heading, useLanding, useLook, usePage } from '../../kit';
import { AskBand, type Asker } from '../mine/Ask';
import { lastWord } from '../mine/mine';
import { useDayPage } from '../day';
import { askable, dayOf, ownPiece, type Owe, type PartyLead } from './party';
import { Rights } from './Rights';
import { ANY_DAY, usePartySides, usePartyWords } from './usePartyDay';

/**
 * The one question about the reader's own work: when their late piece will be done, or whether the next one's day holds.
 * While a review can't start yet, the time the contract gives for it stands here, and a day can still be given.
 */
export function Time({ lead, rights: offered, giving, onGive }: { lead: PartyLead; /** Beside a delivery the contract's days have been said already. */ rights: boolean; /** The next piece's question is open. */ giving: boolean; onGive: (open: boolean) => void }) {
  const { layout } = useLook();
  const { wide } = usePage();
  const { between } = usePartySides();
  const phone = layout === 'phone';
  // Late work of somebody else on their side is named over this, and only its own people are asked about it.
  const pieces = askable(lead).filter((p) => lead.kind !== 'past' || lastWord(between, p) !== null);
  const rights = offered && between.terms.length > 0;
  const asks = pieces.length ? lead.kind === 'past' ? <Asking of={pieces} /> : <Holds c={pieces[0]!} waits={lead.kind === 'ours'} giving={giving} onGive={onGive} beside={rights} /> : null;
  if (!asks) return rights ? <Rights /> : null;
  // The question about late work takes the page's width: its days stand beside how far the work is.
  if (!rights || !wide || lead.kind === 'past')
    return (
      <View style={{ gap: phone ? 36 : 44 }}>
        {asks}
        {rights ? <Rights /> : null}
      </View>
    );
  return (
    <Cols>
      <Col of={7}>{asks}</Col>
      <Col of={5}>
        <View style={{ paddingStart: 40 }}>
          <Rights />
        </View>
      </Col>
    </Cols>
  );
}

function useAsker(): Asker {
  const { today } = useDayPage();
  const { between } = usePartySides();
  const say = usePartyWords();
  return { myPersonId: between.myPersonId, manager: between.managerName, after: () => null, sees: say.seen(between.managerName), dated: (c) => c.due < today };
}

function Asking({ of, column = false, onLeave }: { of: readonly Owe[]; column?: boolean; onLeave?: () => void }) {
  const say = usePartyWords();
  const by = useAsker();
  return <AskBand of={of.map(ownPiece)} by={{ ...by, column, ...(onLeave ? { onLeave: { words: say.time.notNow, onPress: onLeave } } : {}) }} />;
}

/** What was last said of the next piece and the days until it, or the time its answer takes; either opens the question. */
function Holds({ c, waits, giving, onGive, beside }: { c: Owe; waits: boolean; giving: boolean; onGive: (open: boolean) => void; /** The contract's days stand beside it. */ beside: boolean }) {
  const { layout } = useLook();
  const { today, visit } = useDayPage();
  const { between } = usePartySides();
  const say = usePartyWords();
  const land = useLanding();
  const phone = layout === 'phone';
  const answer = between.terms.find((t) => t.term === 'answer' && t.days !== null);
  const word = lastWord(between, c);
  const key = `give:${c.taskId}`;
  // Whoever isn't on the piece themselves can't answer for it.
  const mine = word !== null;
  if (giving || visit.of(`own:${c.taskId}`).did !== null)
    return (
      <Asking
        of={[c]}
        column={beside}
        onLeave={() => {
          onGive(false);
          land(key);
        }}
      />
    );
  if (waits && answer)
    return (
      <View role="region" aria-label={say.toAnswer(answer.days!)}>
        <Heading>{say.toAnswer(answer.days!)}</Heading>
        <View style={{ marginTop: 20 }}>
          <Term days={answer.days!} from={say.time.from} to={say.time.to} />
        </View>
        {mine ? (
          <View style={{ marginTop: 16 }}>
            <Acts>
              <Act small onPress={() => onGive(true)} landing={key}>
                {say.time.give}
              </Act>
            </Acts>
          </View>
        ) : null}
      </View>
    );
  const on = dayOf(c, today);
  const said = word?.checkedOn ? <Facts of={say.last({ percent: c.percentComplete, level: word.confidence, on: word.checkedOn, day: word.expectedOn })} /> : null;
  const title = said ? say.time.last : say.howSure(on);
  return (
    <View role="region" aria-label={title}>
      <Heading>{title}</Heading>
      {said ? <View style={{ marginTop: 2 }}>{said}</View> : null}
      {/* Where the piece can start already, the days until it are the page's own drawing. */}
      {c.needs && on >= today ? (
        <View style={{ marginTop: phone ? 20 : 24 }}>
          <Countdown today={today} until={on} calendar={ANY_DAY} notes={[{ on, words: say.time.itsDate }]} />
        </View>
      ) : null}
      {mine ? (
        <View style={{ marginTop: 16 }}>
          <Acts>
            <Act small onPress={() => onGive(true)} landing={key}>
              {said ? say.time.change : say.time.say}
            </Act>
          </Acts>
        </View>
      ) : null}
    </View>
  );
}
