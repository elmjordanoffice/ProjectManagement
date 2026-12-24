import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { View } from 'react-native';
import Animated, { Easing, ReduceMotion, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { interpolate, tileWords } from '@almodeer/i18n';
import { corner, movement, tileLift } from '@almodeer/tokens';
import { edge } from '../edge';
import { Ground } from '../Ground';
import { heardAs } from '../Heard';
import { useLook } from '../look';
import { Done } from '../parts/Buttons';
import { usePlace } from '../parts/landing';
import { Target, type TargetNode } from '../Target';
import { Words, type TextNode } from '../Words';
import type { AnswerPillsProps, CardStackProps, StackCard } from './contract';
import { useTiled } from './look';
import { turned } from './stackOrder';
import { useTileRoom } from './Tile';

/** How far a card behind stands under the one before it, and how much of its foot is hidden. What shows of it is 46. */
const OVER = 17;
const HIDDEN = 13;

/**
 * Several of the same thing, the front one answered where it stands. The two behind it show what they ask; a press on one
 * brings it to the front, and what stood there goes to the back, so every card is reached however many there are.
 */
export function CardStack({ cards, onAnswer, did, none }: CardStackProps) {
  const { still } = useLook();
  const key = useId();
  const [lead, setLead] = useState<{ first: string | null; after: string | null }>({ first: null, after: null });
  const [front, near, far] = turned(cards, lead.first, lead.after);
  const bring = (card: StackCard) => setLead({ first: card.id, after: null });
  const opened = useRef(true);
  useEffect(() => {
    opened.current = false;
  }, []);
  // The keyboard goes from an answer to the next question, and from the last one to what says there are none left.
  const land = (card: StackCard | undefined) => `${key}-${card?.id ?? 'none'}`;
  return (
    <View style={{ marginTop: 14, flexGrow: 1 }}>
      {far ? <Waiting card={far} place="far" landing={land(far)} onPress={() => bring(far)} /> : null}
      {near ? <Waiting card={near} place="near" landing={land(near)} onPress={() => bring(near)} /> : null}
      {front ? (
        <Comes key={front.id} still={still || opened.current}>
          <Front
            card={front}
            landing={land(front)}
            next={land(near)}
            onAnswer={(answer) => {
              setLead({ first: front.id, after: near?.id ?? null });
              onAnswer(front.id, answer);
            }}
          />
        </Comes>
      ) : (
        <Nothing landing={land(undefined)}>{none}</Nothing>
      )}
      {did ? (
        <View style={{ marginTop: 6 }}>
          <Done {...did} />
        </View>
      ) : null}
    </View>
  );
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

function Front({ card, landing, next, onAnswer }: { card: StackCard; landing: string; next: string; onAnswer: (id: string) => void }) {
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
        <Pills answers={card.answers} onAnswer={onAnswer} landing={next} ground={stack.answer} held={stack.answerHover} />
      </View>
    </Ground>
  );
}

function Nothing({ landing, children }: { landing: string; children: string }) {
  const { space } = useTiled();
  const node = usePlace<TextNode>(landing);
  return (
    <Ground of="raised" style={{ flexGrow: 1, borderRadius: space.card, ...corner, padding: 20, justifyContent: 'center' }}>
      <Words ref={node} landing tone="mute">
        {children}
      </Words>
    </Ground>
  );
}

/** A card comes to the front from where it waited. With less motion asked for it is simply there. */
function Comes({ still, children }: { still: boolean; children: ReactNode }) {
  const [moves] = useState(!still);
  const at = useSharedValue(moves ? 0 : 1);
  useEffect(() => {
    if (moves) at.set(withTiming(1, { duration: movement.standard, easing: Easing.bezier(...movement.curve), reduceMotion: ReduceMotion.Never }));
  }, [at, moves]);
  const coming = useAnimatedStyle(() => {
    const t = at.get();
    return { opacity: 0.4 + 0.6 * t, transform: [{ translateY: (t - 1) * 26 }, { scale: 0.96 + 0.04 * t }] };
  });
  return <Animated.View style={[{ flexGrow: 1 }, moves ? coming : null]}>{children}</Animated.View>;
}

/** A question's answers, on the tile itself. A press answers. */
export function AnswerPills(props: AnswerPillsProps) {
  const { soft, softHover } = useTiled();
  return (
    <View style={{ marginTop: 'auto', paddingTop: 20 }}>
      <Pills {...props} ground={soft} held={softHover} />
    </View>
  );
}

function Pills({ answers, onAnswer, landing, inLine = false, ground, held }: AnswerPillsProps & { ground: string; held: string }) {
  const { scale } = useLook();
  const room = useTileRoom();
  const oneLine = inLine && room.width / scale >= 110 * answers.length;
  // Two long answers side by side in a narrow tile would each break over three lines.
  const each = room.width / scale < 240 ? '100%' : '40%';
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
      {answers.map((answer) => (
        <Pill key={answer.id} words={answer.words} onPress={() => onAnswer(answer.id)} landing={landing} ground={ground} held={held} style={oneLine ? null : { flexBasis: each, flexGrow: 1 }} />
      ))}
    </View>
  );
}

function Pill({ words, onPress, landing, ground, held, style }: { words: string; onPress: () => void; landing: string | undefined; ground: string; held: string; style: { flexBasis: '100%' | '40%'; flexGrow: number } | null }) {
  const { line } = useTiled();
  const node = usePlace<TargetNode>(landing, { leaves: true });
  return (
    <Target
      ref={node}
      to={{ onPress }}
      gives
      style={({ hovered }) => [{ minHeight: style ? 48 : 44, paddingHorizontal: style ? 10 : 18, paddingVertical: 8, borderRadius: 24, ...corner, alignItems: 'center', justifyContent: 'center', backgroundColor: hovered ? held : ground }, line ? edge(line) : null, style]}
    >
      <Words as={style ? 'body' : 'note'} weight="600" align="center" balance>
        {words}
      </Words>
    </Target>
  );
}
