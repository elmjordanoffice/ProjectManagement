import { useCallback, useMemo, type ReactNode } from 'react';
import { useDerivedValue } from 'react-native-reanimated';
import {
  flatMarks, flatSlip, flatStill, flatWords, noMarks, roomMarks, roomRows, roomStill, roomWords, SLIP_LAYERS, slipBetween, slipLane,
  type SlipLabel, type SlipLayers, type SlipMarks, type SlipPiece,
} from '@almodeer/charts';
import { goLiveSaid, slipRoomSaid } from '@almodeer/i18n';
import { useLook } from '../../kit/look';
import { Measured } from '../../ui/Measured';
import { Drawing } from '../Drawing';
import { Shapes } from '../Shapes';
import { ClockProvider, Travelling, useBend } from './bend';
import type { RoomLineProps, ShortSlipProps } from './contract';
import { landingOf, useSlip, type SlipHand } from './facts';
import { useLaid, type Pen, type PenRoom } from './pen';
import { labelled, SlipWords } from './words';

interface Form<T> {
  lay: (hand: SlipHand, room: PenRoom, pen: Pen<SlipPiece>) => T;
  marks: (frame: T, days: readonly (number | null)[]) => SlipMarks;
  still: (frame: T, hand: SlipHand) => SlipLayers;
  words: (frame: T, hand: SlipHand, told: number, pen: Pen<SlipPiece>) => SlipLabel[];
  /** The pace's line, which is thinner where the drawing is small. */
  thin?: number;
}

/** A part of the slip line by itself. It bends with the whole one, by the same clock. */
function Bent<T extends { height: number }>({ hand, said, form }: { hand: SlipHand; said: string; form: Form<T> }): ReactNode {
  const { paper } = useLook();
  const { key, plans } = hand;
  const lay = useCallback(
    (room: PenRoom, pen: Pen<SlipPiece>) => {
      const frame = form.lay(hand, room, pen);
      return { of: hand, frame, words: plans.map((_, plan) => form.words(frame, hand, plan, pen)) };
    },
    [form, hand, plans],
  );
  const write = useCallback((piece: SlipPiece) => <SlipWords piece={piece} of={hand} />, [hand]);
  const { onSize, laid, unseen } = useLaid(lay, write, key);
  const drawn = laid?.of ?? hand;
  const { from, to, along, clock, told } = useBend(drawn.days, drawn.shown);
  const frame = laid?.frame ?? null;
  const marksOf = form.marks;
  const moving = useDerivedValue(() => (frame ? marksOf(frame, slipBetween(from.get(), to.get(), along.get())) : noMarks()));
  const marks = paper && frame ? marksOf(frame, drawn.days[drawn.shown]!) : moving;
  const still = useMemo(() => (frame ? form.still(frame, drawn) : null), [form, frame, drawn]);
  return (
    <Measured onSize={onSize}>
      <ClockProvider value={clock}>
        <Drawing
          said={said}
          clock={clock}
          draw={() => ({
            height: frame?.height ?? 0,
            under: still ? <Shapes of={still.under} /> : null,
            over: still ? (
              <>
                <Travelling marks={marks} of={SLIP_LAYERS.lines} thin={form.thin} />
                <Shapes of={still.over} />
                <Travelling marks={marks} of={SLIP_LAYERS.lands} />
              </>
            ) : null,
            labels: laid ? laid.words[told]!.map((label) => labelled(drawn, label)) : [],
          })}
        />
      </ClockProvider>
      {unseen}
    </Measured>
  );
}

const SHORT: Form<ReturnType<typeof flatSlip>> = {
  lay: ({ facts }, room, pen) => flatSlip(facts, room, pen),
  marks: flatMarks,
  still: (frame, { facts, shown }) => flatStill(frame, facts, shown),
  words: (frame, { facts }, told, pen) => flatWords(frame, facts, told, pen),
  thin: 3,
};

/** Go-live's date in the contract and its two landings on one flat line, which stays in sight while changes are tried. */
export function ShortSlip(props: ShortSlipProps) {
  const hand = useSlip(props);
  const { at, goLive, plans, shown } = hand;
  return <Bent hand={hand} said={goLiveSaid(at, goLive.due, landingOf(plans[shown]!.lands, goLive), goLive.metOn)} form={SHORT} />;
}

const ROOM: Form<ReturnType<typeof roomRows>> = {
  lay: ({ facts }, room, pen) => roomRows(facts, room, pen),
  marks: roomMarks,
  still: (frame, { facts, shown }) => ({ under: [], over: roomStill(frame, facts, shown) }),
  words: (frame, { facts }, told) => roomWords(frame, facts, told),
};

/** The dates that go-live waits for with room to spare, each as a row of a phone's standing line, under the page's action. */
export function RoomLine(props: RoomLineProps) {
  const hand = useSlip(props);
  const { at, apart, shown, facts } = hand;
  if (apart.length === 0) return null;
  const said = apart.map(({ name }, i) => {
    const [is, was] = [slipLane(facts.sets[shown]!, i), slipLane(facts.sets[0]!, i)];
    return slipRoomSaid(at.locale, name, is.before, is.on !== was.on);
  });
  return <Bent hand={hand} said={said.join(' ')} form={ROOM} />;
}
