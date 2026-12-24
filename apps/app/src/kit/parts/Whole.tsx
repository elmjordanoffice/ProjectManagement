import { createContext, useCallback, useContext, useId, useLayoutEffect, useMemo, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { View, type ViewStyle } from 'react-native';
import { movement } from '@almodeer/tokens';
import { isWeb, web } from '../../ui/web';
import { Fade } from '../Fade';
import { useLook } from '../look';
import { Act } from './Buttons';
import { cutOf, firstOf, WAY } from './cut';

/** The last of a proof that is cut goes out over this much. */
const FADES = 28;
/** Between a proof and what can be done about it, and where the proof is cut and goes out by itself. */
const [APART, NEAR] = [14, 4];
/** From this size of letters a card is as tall as what is in it, and its action comes after the first of its proof. */
const LARGE = 1.6;

interface Whole {
  id: string;
  /** Not all of the proof has room. */
  cut: boolean;
  /** Somebody asked for all of it. */
  open: boolean;
  turn: () => void;
  /** The card's foot has the way to the rest of it among its own. */
  take: () => () => void;
  /** Something in the proof is being answered, which has to be there whole. */
  ask: () => () => void;
}

const counted = () => () => undefined;
const WholeContext = createContext<Whole>({ id: '', cut: false, open: false, turn: () => undefined, take: counted, ask: counted });

/** For a proof that opens into something to answer: as long as it is `on`, the card has all of it. */
export function useWhole(on: boolean): void {
  const { ask } = useContext(WholeContext);
  useLayoutEffect(() => (on ? ask() : undefined), [on, ask]);
}

/** The way to the rest of a card's proof and back, for a foot that has one like it: `otherwise` is that one, where nothing is cut. */
export function WholeWay({ otherwise = null }: { otherwise?: ReactNode }) {
  const { take } = useContext(WholeContext);
  useLayoutEffect(() => take(), [take]);
  return <Way otherwise={otherwise} />;
}

function Way({ otherwise = null }: { otherwise?: ReactNode }) {
  const { id, cut, open, turn } = useContext(WholeContext);
  const { m } = useLook();
  return cut || open ? (
    <Act small opens={{ id, open }} onPress={turn}>
      {open ? m.feel.showLess : m.feel.showAll}
    </Act>
  ) : (
    otherwise
  );
}

/** Counts who asks for something, for as long as they do. */
function useCount(): [number, () => () => void] {
  const [n, setN] = useState(0);
  const add = useCallback(() => {
    setN((was) => was + 1);
    return () => setN((was) => was - 1);
  }, []);
  return [n, add];
}

/**
 * What a phone's card rests on, and what can be done about it. The card keeps `room`, so its action is always at one place
 * over the tab bar; a proof that needs more goes out at its foot, with the way to all of it. The page scrolls then, and
 * never the card. `height` is the card's own style.
 */
export function useWholeCard(room: number, { proof, foot }: { proof: ReactNode; foot: ReactNode }): { height: Pick<ViewStyle, 'height' | 'minHeight' | 'alignSelf'>; body: ReactNode } {
  const { scale, still } = useLook();
  const id = useId();
  const [open, setOpen] = useState(false);
  const [asked, ask] = useCount();
  const [taken, take] = useCount();
  const [needs, setNeeds] = useState(0);
  const [has, setHas] = useState<{ height: number; taken: number | null }>({ height: Infinity, taken: null });
  // Decided once for a window and a size of letters, so that what it changes can't change it back.
  const at = `${Math.round(room)} ${scale}`;
  const [short, setShort] = useState<string | null>(null);
  const flows = scale >= LARGE || short === at;
  const whole = open || asked > 0;
  const { cut, tooShort } = whole ? { cut: false, tooShort: false } : cutOf({ needs, has, flows, scale });
  if (tooShort) setShort(at);
  const takes = cut ? (taken ? 0 : WAY) - (foot ? APART - NEAR : 0) : null;

  const box = useRef<ComponentRef<typeof View>>(null);
  const before = useRef<number | null>(null);
  const turn = useCallback(() => {
    before.current = isWeb ? (box.current as unknown as HTMLElement).offsetHeight : null;
    setOpen((on) => !on);
  }, []);
  useLayoutEffect(() => {
    const from = before.current;
    before.current = null;
    if (from === null) return;
    const node = box.current as unknown as HTMLElement;
    if (!open) (node.parentElement ?? node).scrollIntoView({ block: 'nearest' });
    else if (!still) node.animate([{ height: `${from}px`, overflowY: 'clip' }, { height: `${node.offsetHeight}px`, overflowY: 'clip' }], { duration: movement.standard, easing: `cubic-bezier(${movement.curve.join(',')})` });
  }, [open, still]);

  // The keyboard may reach what is out of sight. It is shown then.
  const reach = (e: { target: unknown }) => {
    const [part, all] = [e.target, box.current].map((one) => (one as unknown as HTMLElement).getBoundingClientRect()) as [DOMRect, DOMRect];
    if (part.bottom > all.bottom + 1) turn();
  };
  const context = useMemo<Whole>(() => ({ id, cut, open, turn, take, ask }), [id, cut, open, turn, take, ask]);
  return {
    height: flows ? { alignSelf: 'flex-start' } : whole ? { minHeight: room } : { height: room },
    body: (
      <WholeContext.Provider value={context}>
        <View
          ref={box}
          nativeID={id}
          onLayout={(e) => setHas({ height: e.nativeEvent.layout.height, taken: takes })}
          {...(isWeb && cut ? ({ onFocus: reach } as object) : null)}
          style={[whole ? null : flows ? { maxHeight: cut ? firstOf(scale) : undefined } : { flexShrink: 1, minHeight: 0 }, cut ? [{ overflow: 'hidden' }, web({ overflowX: 'visible', overflowY: 'clip' })] : null]}
        >
          <View onLayout={(e) => setNeeds(e.nativeEvent.layout.height)}>{proof}</View>
          {cut ? (
            <View style={{ position: 'absolute', bottom: 0, start: 0, end: 0 }}>
              <Fade height={FADES} over={FADES} />
            </View>
          ) : null}
        </View>
        {taken ? null : <Way />}
        {foot ? <View style={{ marginTop: 'auto', paddingTop: cut ? NEAR : APART, gap: 2 }}>{foot}</View> : null}
      </WholeContext.Provider>
    ),
  };
}
