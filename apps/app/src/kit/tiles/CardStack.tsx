import { useId, useRef, useState } from 'react';
import { View } from 'react-native';
import { interpolate, tileWords } from '@almodeer/i18n';
import { corner, tileLift, toneGround } from '@almodeer/tokens';
import { domProps } from '../../ui/web';
import { edge } from '../edge';
import { TAKES } from '../frame/smooth';
import { Ground } from '../Ground';
import { heardAs } from '../Heard';
import { useLook } from '../look';
import { Done } from '../parts/Buttons';
import { usePlace } from '../parts/landing';
import { Target, type TargetNode } from '../Target';
import { Words, type TextNode } from '../Words';
import type { AnswerPillsProps, CardStackProps, StackCard } from './contract';
import { answers, Deals, FrontPlace, placed } from './Deals';
import { useTiled } from './look';
import { turned } from './stackOrder';
import { useBeside, useTileRoom } from './Tile';

/** How far a card behind stands under the one before it, and how much of its foot is hidden. What shows of it is 46. */
const OVER = 17;
const HIDDEN = 13;

/**
 * Several of the same thing, the front one answered where it stands. The two behind it show what they ask; a press on one
 * brings it to the front, and what stood there goes to the back, so every card is reached however many there are.
 */
export function CardStack({ cards, onAnswer, did, none }: CardStackProps) {
  const { still } = useLook();
  const lit = useLit();
  const key = useId();
  const [lead, setLead] = useState<{ first: string | null; after: string | null }>({ first: null, after: null });
  const [pressed, setPressed] = useState<{ card: string; answer: string } | null>(null);
  const [lifted, lift] = useState(false);
  const answered = useRef(-Infinity);
  const [front, near, far] = turned(cards, lead.first, lead.after);
  const bring = (card: StackCard) => setLead({ first: card.id, after: null });
  // The keyboard goes from an answer to the next question, and from the last one to what says there are none left.
  const land = (card: StackCard | undefined) => `${key}-${card?.id ?? 'none'}`;
  return (
    <Deals
      cards={cards.map(({ id }) => id)}
      when={[front, near, far].map((card) => card?.id ?? '').join(' ') + (did ? ' did' : '')}
      still={still}
      pressed={pressed && { ...pressed, ...lit }}
      onNext={near ? () => bring(near) : null}
      onLift={lift}
      style={{ marginTop: 14, flexGrow: 1 }}
    >
      {far ? <Waiting card={far} place="far" landing={land(far)} onPress={() => bring(far)} /> : null}
      {near ? <Waiting card={near} place="near" landing={land(near)} onPress={() => bring(near)} /> : null}
      {front ? (
        <View style={{ flexGrow: 1 }}>
          {lifted && near ? (
            <View {...placed('under', near.id)} {...domProps({ inert: true })} aria-hidden style={{ position: 'absolute', inset: 0 }}>
              <Front card={near} onAnswer={() => undefined} />
            </View>
          ) : null}
          <FrontPlace id={front.id} still={still} lifts={!!near}>
            <Front
              card={front}
              landing={land(front)}
              next={land(near)}
              onAnswer={(answer) => {
                // The second half of a double press is no answer to the question that has come in the meantime.
                if (performance.now() - answered.current < TAKES) return;
                answered.current = performance.now();
                setPressed({ card: front.id, answer });
                setLead({ first: front.id, after: near?.id ?? null });
                onAnswer(front.id, answer);
              }}
            />
          </FrontPlace>
        </View>
      ) : (
        <Nothing landing={land(undefined)}>{none}</Nothing>
      )}
      {did ? (
        <View {...placed('said', 'said')} style={{ marginTop: 6 }}>
          <Done {...did} />
        </View>
      ) : null}
    </Deals>
  );
}

/** An answer that was pressed. */
function useLit(): { ground: string; ink: string } {
  const { appearance } = useLook();
  const { agreedInk } = useTiled();
  return { ground: toneGround(appearance, 'agreed', 'card'), ink: agreedInk };
}

function Waiting({ card, place, landing, onPress }: { card: StackCard; place: 'far' | 'near'; landing: string; onPress: () => void }) {
  const { locale } = useLook();
  const { space, stack, clientInk, line } = useTiled();
  const node = usePlace<TargetNode>(landing, { leaves: true });
  const words = card.beside ? `${card.words} ${card.beside}` : card.words;
  const heard = heardAs(interpolate(tileWords(locale).bringForward, { words }));
  return (
    <Target
      ref={node}
      {...placed('waits', card.id)}
      to={{ onPress }}
      ring="inside"
      aria-label={heard.label}
      style={({ hovered }) => [
        { borderRadius: space.card, ...corner, paddingTop: 13, paddingHorizontal: 18, paddingBottom: HIDDEN + OVER, marginBottom: -OVER, marginHorizontal: place === 'far' ? 20 : 10, backgroundColor: hovered && place === 'far' ? stack.near : stack[place] },
        line ? edge(line) : null,
      ]}
    >
      {heard.words}
      <View aria-hidden={heard.hidden} style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', columnGap: 10 }}>
        <Words as="note" weight="600" record="whole" style={{ flexShrink: 1 }}>
          {card.words}
        </Words>
        {card.beside ? (
          <Words as="note" weight="500" piece style={{ color: clientInk }}>
            {card.beside}
          </Words>
        ) : null}
      </View>
    </Target>
  );
}

/** Without a `landing` it is only seen: the keyboard finds the card itself. */
function Front({ card, landing, next, onAnswer }: { card: StackCard; landing?: string; next?: string; onAnswer: (id: string) => void }) {
  const { appearance, layout } = useLook();
  const { space, stack, line } = useTiled();
  const node = usePlace<TextNode>(landing);
  return (
    <Ground of="raised" style={[{ flexGrow: 1, borderRadius: space.card, ...corner, padding: 20 }, line ? edge(line) : { boxShadow: tileLift[appearance].front }]}>
      <Words ref={node} landing as="title" heading={3} record="whole" style={{ marginTop: 4, marginBottom: 6 }}>
        {card.words}
      </Words>
      {card.note ? (
        <Words as="small" weight="400" tone="mute">
          {card.note}
        </Words>
      ) : null}
      <View style={{ marginTop: 'auto', paddingTop: layout === 'phone' ? 18 : 22 }}>
        <Pills answers={card.answers} chosen={card.chosen} onAnswer={onAnswer} landing={next} ground={stack.answer} held={stack.answerHover} />
      </View>
    </Ground>
  );
}

function Nothing({ landing, children }: { landing: string; children: string }) {
  const { space } = useTiled();
  const node = usePlace<TextNode>(landing);
  return (
    <Ground {...placed('none', '')} of="raised" style={{ flexGrow: 1, borderRadius: space.card, ...corner, padding: 20, justifyContent: 'center' }}>
      <Words ref={node} landing tone="mute">
        {children}
      </Words>
    </Ground>
  );
}

/** A question's answers, on the tile itself. A press answers. */
export function AnswerPills({ close = false, ...props }: AnswerPillsProps) {
  const { soft, softHover } = useTiled();
  const beside = useBeside();
  return (
    <View style={{ marginTop: 'auto', paddingTop: beside || close ? 0 : 20 }}>
      <Pills {...props} ground={soft} held={softHover} />
    </View>
  );
}

function Pills({ answers, chosen, onAnswer, landing, ground, held }: Omit<AnswerPillsProps, 'close'> & { ground: string; held: string }) {
  const { scale } = useLook();
  const room = useTileRoom();
  // Two long answers side by side in a narrow tile would each break over three lines.
  const each = room.width / scale < 240 ? '100%' : '40%';
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
      {answers.map((answer) => (
        <Pill key={answer.id} id={answer.id} words={answer.words} onPress={() => onAnswer(answer.id)} landing={landing} ground={ground} held={held} chosen={answer.id === chosen} basis={each} />
      ))}
    </View>
  );
}

function Pill({ id, words, onPress, landing, ground, held, chosen, basis }: { id: string; words: string; onPress: () => void; landing: string | undefined; ground: string; held: string; chosen: boolean; basis: '100%' | '40%' }) {
  const { line } = useTiled();
  const lit = useLit();
  const node = usePlace<TargetNode>(landing, { leaves: true });
  return (
    <Target
      ref={node}
      {...answers(id)}
      to={{ onPress }}
      gives
      style={({ hovered }) => [{ flexBasis: basis, flexGrow: 1, minHeight: 48, paddingHorizontal: 10, paddingVertical: 8, borderRadius: 24, ...corner, alignItems: 'center', justifyContent: 'center', backgroundColor: chosen ? lit.ground : hovered ? held : ground }, line ? edge(line) : null]}
    >
      <Words weight="600" align="center" balance style={chosen ? { color: lit.ink } : null}>
        {words}
      </Words>
    </Target>
  );
}
