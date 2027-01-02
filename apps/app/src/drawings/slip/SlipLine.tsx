import { useCallback, useMemo } from 'react';
import { View } from 'react-native';
import { useDerivedValue } from 'react-native-reanimated';
import {
  lying, lyingLeaders, lyingMarks, lyingPeeks, lyingStill, lyingWords, noMarks, SLIP_LAYERS, slipBetween, standing, standingMarks, standingStill, standingWords,
  type SlipPiece,
} from '@almodeer/charts';
import { goLiveSaid, slipFixed, slipResult, slipSentences, slipTold, slipWords } from '@almodeer/i18n';
import { formOf } from '@almodeer/tokens';
import { useLook } from '../../kit/look';
import { Words } from '../../kit/Words';
import { Measured } from '../../ui/Measured';
import { Drawing } from '../Drawing';
import { Shapes } from '../Shapes';
import { useToldChange } from '../told';
import { ClockProvider, Leaders, Travelling, useBend } from './bend';
import type { SlipLineProps } from './contract';
import { landingOf, leavesGoLive, useSlip, type SlipHand } from './facts';
import { Peeks } from './Peeks';
import { useLaid, type Pen, type PenRoom } from './pen';
import { Heard } from '../../kit/Heard';
import { Bits } from './said';
import { labelled, SlipWords } from './words';

/** Beside what the drawing says itself: the change being tried and what it gives, over the drawing. */
type Piece = SlipPiece | { is: 'caption'; plan: number; show: 'both' | 'plan' | 'pace' };

/** The room for a line of the caption is kept over a line that lies, so nothing under it moves. On a phone the changes stand far below. */
const CAPTION = { over: 14, under: 8 };

function layLine(hand: SlipHand, arabic: boolean) {
  return (room: PenRoom, pen: Pen<Piece>) => {
    const { facts, plans } = hand;
    if (formOf('slip', room.width, room.scale) === 0) {
      const frame = standing(facts, room, pen, arabic ? 15 : 17);
      return { of: hand, lies: null, stands: frame, height: frame.height, caption: null, show: 'plan' as const, words: plans.map((_, told) => standingWords(frame, facts, told, pen)) };
    }
    const frame = lying(facts, room, pen);
    // A desktop's caption gives both dates; a tablet's the one the page's large date can be held against.
    const show = formOf('slip', room.width, room.scale) === 2 ? ('both' as const) : ('pace' as const);
    const caption = Math.max(room.lines.note, ...plans.map((plan, i) => (plan.change ? pen.height({ is: 'caption', plan: i, show }, room.width) : 0)));
    return { of: hand, lies: frame, stands: null, height: frame.height, caption: plans.length > 1 ? caption : null, show, words: plans.map((_, told) => lyingWords(frame, facts, told, pen)) };
  };
}

/**
 * The slip line: the contract is straight, and each day late or early is one step from it. It lies on a wide page and
 * stands up on a phone. A change bends it, and its frame, its names and its calendar never move.
 */
export function SlipLine({ onList, ...props }: SlipLineProps) {
  const { locale, paper, rtl } = useLook();
  const hand = useSlip(props);
  const lay = useMemo(() => layLine(hand, rtl), [hand, rtl]);
  const write = useCallback((piece: Piece) => (piece.is === 'caption' ? <Caption hand={hand} plan={piece.plan} show={piece.show} /> : <SlipWords piece={piece} of={hand} onList={onList} />), [hand, onList]);
  const { onSize, laid, pen, unseen } = useLaid(lay, write, hand.key + JSON.stringify(hand.plans.map(({ change }) => change?.words)));
  const drawn = laid?.of ?? hand;
  const { facts, shown } = drawn;
  const bend = useBend(drawn.days, shown);
  const [lies, stands] = [laid?.lies ?? null, laid?.stands ?? null];
  const { from, to, along, clock, told } = bend;
  const marksAt = (now: SlipHand['days'][number]) => {
    'worklet';
    return lies ? lyingMarks(lies, now) : stands ? standingMarks(stands, now) : noMarks();
  };
  const moving = useDerivedValue(() => marksAt(slipBetween(from.get(), to.get(), along.get())));
  const marks = paper ? marksAt(drawn.days[shown]!) : moving;
  const w = slipWords(locale);
  const { at, goLive, plans } = hand;
  const change = plans[hand.shown]!.change;
  const said = goLiveSaid(at, goLive.due, landingOf(plans[hand.shown]!.lands, goLive), goLive.metOn);
  useToldChange(change ? `${w.withChange} ${changeSaid(hand)}` : said);
  const still = laid && (lies ? lyingStill(lies, facts, shown, pen) : standingStill(stands!, facts, shown));
  return (
    <Measured onSize={onSize}>
      <View style={laid?.caption ? { minHeight: laid.caption, marginTop: CAPTION.over, marginBottom: CAPTION.under } : change ? { marginVertical: CAPTION.over } : null}>
        {change && laid ? (
          <>
            <Heard>{`${w.withChange} `}</Heard>
            <Caption hand={hand} plan={hand.shown} show={laid.show} />
          </>
        ) : null}
      </View>
      <ClockProvider value={clock}>
        <Drawing
          said={said}
          clock={clock}
          draw={({ width }) => ({
            height: laid?.height ?? 0,
            under: still ? (
              <>
                <Shapes of={still.under} />
                <Travelling marks={marks} of={SLIP_LAYERS.strands} />
                {lies ? <Leaders of={lyingLeaders(lies, facts, told, pen)} clock={clock} /> : null}
              </>
            ) : null,
            over: still ? (
              <>
                <Travelling marks={marks} of={SLIP_LAYERS.lines} />
                <Shapes of={still.over} />
                <Travelling marks={marks} of={SLIP_LAYERS.lands} />
              </>
            ) : null,
            labels: laid ? laid.words[told]!.map((label) => labelled(drawn, label, onList)) : [],
            press: lies ? <Peeks key={told} of={lyingPeeks(lies, facts, told)} hand={drawn} width={width} /> : null,
          })}
        />
      </ClockProvider>
      {unseen}
    </Measured>
  );
}

/** The change by its name with both of go-live's dates, whichever of them the drawing has room to show. */
function changeSaid({ at, plans, shown, goLive, open, apart }: SlipHand): string {
  const { change, lands } = plans[shown]!;
  const [was, gives] = [landingOf(plans[0]!.lands, goLive), landingOf(lands, goLive)];
  const says = leavesGoLive([...open, ...apart], plans[0]!.lands, change!) ? [slipFixed(at.locale, gives, was)] : slipTold(at, goLive.due, was, gives);
  return slipSentences([change!.words, ...says]);
}

/** The change by its name, then what it gives, so nobody reads the page's large date as its result. */
function Caption({ hand, plan, show }: { hand: SlipHand; plan: number; show: 'both' | 'plan' | 'pace' }) {
  const { at, plans, goLive, open, apart } = hand;
  const { change, lands } = plans[plan]!;
  const w = slipWords(at.locale);
  const gives = landingOf(lands, goLive);
  if (!change) return null;
  const result = leavesGoLive([...open, ...apart], plans[0]!.lands, change) ? [{ words: slipFixed(at.locale, gives, landingOf(plans[0]!.lands, goLive)) }] : slipResult(at, goLive.due, gives, show);
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', columnGap: 14 }}>
      <Words as="note" weight="600" record="whole">
        {change.words}
      </Words>
      <Heard>{w.comma}</Heard>
      <Bits as="note" of={result} />
    </View>
  );
}
