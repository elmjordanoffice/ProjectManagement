import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import Animated, { Easing, useAnimatedProps, useAnimatedReaction, useAnimatedStyle, useSharedValue, withTiming, type SharedValue } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { Path } from 'react-native-svg';
import { slipBetween, SLIP_LOOK, wordsAt, type Shape, type SlipMarks } from '@almodeer/charts';
import { movement } from '@almodeer/tokens';
import { useGround } from '../../kit/Ground';
import { useLook } from '../../kit/look';

const CURVE = Easing.bezier(...movement.curve);

export interface Bend {
  /** The movement's clock, 0 to 1, which the words follow. */
  clock: SharedValue<number>;
  from: SharedValue<(number | null)[]>;
  to: SharedValue<(number | null)[]>;
  along: SharedValue<number>;
  /** The plan whose dates are written now. It changes while nothing is written, a fifth of the way. */
  told: number;
}

/**
 * The movement from one plan to another. The marks set out from wherever they are, so a change can be tried before the
 * last one has arrived; the words go out from however much of them is there, and are never seen on the way.
 */
export function useBend(days: readonly (number | null)[][], shown: number): Bend {
  const { still } = useLook();
  const from = useSharedValue(days[shown]!);
  const to = useSharedValue(days[shown]!);
  const along = useSharedValue(1);
  const clock = useSharedValue(1);
  const goal = useSharedValue(shown);
  const [told, setTold] = useState(shown);
  const last = useRef({ days, shown });
  useEffect(() => {
    const was = last.current;
    last.current = { days, shown };
    const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
    goal.set(shown);
    // New facts, or less motion asked for, are simply there. Only a change travels.
    if (still || !same(was.days[0], days[0]) || same(was.days[was.shown], days[shown])) {
      from.set(days[shown]!);
      to.set(days[shown]!);
      along.set(1);
      clock.set(1);
      return;
    }
    from.set(slipBetween(from.get(), to.get(), along.get()));
    to.set(days[shown]!);
    along.set(0);
    along.set(withTiming(1, { duration: movement.bend, easing: CURVE }));
    const out = 0.21 * (1 - wordsAt(clock.get()).opacity);
    clock.set(out);
    clock.set(withTiming(1, { duration: movement.bend * (1 - out), easing: Easing.linear }));
  }, [days, shown, still, from, to, along, clock, goal]);
  useAnimatedReaction(
    () => (wordsAt(clock.get()).arrived ? goal.get() : -1),
    (now, was) => {
      if (now >= 0 && now !== was) scheduleOnRN(setTold, now);
    },
  );
  // What was tried can be taken from the page while its words stand.
  return useMemo(() => ({ clock, from, to, along, told: Math.min(told, days.length - 1) }), [clock, from, to, along, told, days.length]);
}

const Line = Animated.createAnimatedComponent(Path);

/** Where the marks are at each moment; on paper, which has no moment to wait for, where they stand. */
type Marks = SharedValue<SlipMarks> | SlipMarks;
type Mark<M> = { marks: M; of: keyof SlipMarks; look: Omit<Shape, 'd'> };

function useStroke(look: Omit<Shape, 'd'>) {
  const { c } = useLook();
  const ground = useGround();
  return {
    fill: look.fill ? (look.fill === 'ground' ? ground : c[look.fill]) : 'none',
    stroke: look.line ? c[look.line] : undefined,
    strokeWidth: look.line ? look.width : undefined,
    strokeDasharray: look.dash,
    strokeLinecap: look.round ? 'round' : 'butt',
    strokeLinejoin: 'round',
    opacity: look.opacity,
  } as const;
}

function Moving({ marks, of, look }: Mark<SharedValue<SlipMarks>>) {
  const travels = useAnimatedProps(() => ({ d: marks.get()[of] }));
  return <Line animatedProps={travels} {...useStroke(look)} />;
}

function Standing({ marks, of, look }: Mark<SlipMarks>) {
  return <Path d={marks[of]} {...useStroke(look)} />;
}

/** The marks that travel, a layer at a time. */
export function Travelling({ marks, of, thin }: { marks: Marks; of: readonly (keyof SlipMarks)[]; /** The pace's width where the drawing is small. */ thin?: number }) {
  return of.map((key) => {
    const look = thin && (key === 'paceLate' || key === 'paceInk') ? { ...SLIP_LOOK[key], width: thin } : SLIP_LOOK[key];
    return 'paceLate' in marks ? <Standing key={key} marks={marks} of={key} look={look} /> : <Moving key={key} marks={marks} of={key} look={look} />;
  });
}

/** Thin lines that belong to words, and go out and come in with them. */
export function Leaders({ of, clock }: { of: readonly Shape[]; clock: SharedValue<number> }) {
  const { c } = useLook();
  const fades = useAnimatedProps(() => ({ opacity: wordsAt(clock.get()).opacity }));
  return of.map(({ d, line, width, round }, i) => <Line key={i} animatedProps={fades} d={d} fill="none" stroke={line ? c[line] : undefined} strokeWidth={width} strokeLinecap={round ? 'round' : 'butt'} />);
}

const Clock = createContext<SharedValue<number> | null>(null);
export const ClockProvider = Clock.Provider;

/** The dates under a name that keeps its place: they go out and come in, and the name doesn't. */
export function Fades({ children }: { children: ReactNode }) {
  const clock = useContext(Clock);
  return clock ? <Faded clock={clock}>{children}</Faded> : children;
}
function Faded({ clock, children }: { clock: SharedValue<number>; children: ReactNode }) {
  const shown = useAnimatedStyle(() => ({ opacity: wordsAt(clock.get()).opacity }));
  return <Animated.View style={shown}>{children}</Animated.View>;
}
