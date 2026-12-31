import { useCallback, useEffect, useMemo, type ReactNode } from 'react';
import type { ViewStyle } from 'react-native';
import { Path } from 'react-native-svg';
import Animated, { Easing, useAnimatedProps, useAnimatedStyle, useSharedValue, withTiming, type SharedValue } from 'react-native-reanimated';
import { dayNumber, isoOfDay, ticksAt, writtenLine, type WrittenDrawn } from '@almodeer/charts';
import { formatDate, slipDay, slipWords } from '@almodeer/i18n';
import { movement } from '@almodeer/tokens';
import type { Day } from '../../kit/hand';
import { useLook } from '../../kit/look';
import { useSourceLine } from '../../kit/parts/Source';
import { Words } from '../../kit/Words';
import { Measured } from '../../ui/Measured';
import { Drawing, type Label } from '../Drawing';
import { Shapes } from '../Shapes';
import { useLaid, type Pen, type PenRoom } from '../slip/pen';

/** A day that a contract writes, and what it says is due then: a few of its own words, or its clause. */
export interface LineDay {
  on: Day;
  name: string | null;
}

export interface DatesLineProps {
  today: Day;
  /** In their order. None while they aren't known, and where there are none. */
  days: readonly LineDay[];
  /** The one sentence for the whole of it. */
  said: string;
  /**
   * What is pressed over a day's words: it takes the place it is given, and says the day itself. The line is laid out a moment after its
   * days change, so it can ask for one that has just gone.
   */
  onDay?: (on: Day, place: ViewStyle) => ReactNode;
}

interface Facts {
  today: Day;
  days: LineDay[];
  /** Whether a day has to say its year: over less than one, its month says enough. */
  years: boolean;
}
const YEAR = 330;
/** A day of each month: they are set as far apart as the longest of their names needs. */
const MONTHS = Array.from({ length: 12 }, (_, i) => dayNumber(`2027-${String(i + 1).padStart(2, '0')}-01`));
/** `bare`: the day alone, where there is no room for what it is. */
type Piece = { is: 'name'; i: number; bare: boolean } | { is: 'month' | 'year'; on: number };
type Laid = WrittenDrawn & { of: Facts; bare: boolean; scale: number };

/** Longer than this, a name ends at a word. The list under the line has the whole of it. */
const FLAG = 32;
const onFlag = (name: string): string => (name.length <= FLAG ? name : `${name.slice(0, FLAG).replace(/\s+\S*$/, '')}…`);
/** From this width on a day has its name beside it. */
const WIDE = 640;
/** How many steps the names may take: every one of a few, and the first of many. */
const stepsFor = (days: number, bare: boolean) => (bare ? 2 : days <= 12 ? 10 : 5);
const CURVE = Easing.bezier(...movement.curve);

/**
 * The line of the days that a contract writes, from the moment its page is open (docs/delivery-and-agile.md section 4.2). It
 * stands there with the months to come. When the days are found, all of them set out from Today to their places at once, and
 * their words come in as they arrive. Nothing waits for that.
 */
export function DatesLine({ today, days, said, onDay }: DatesLineProps) {
  const key = JSON.stringify([today, days]);
  const facts = useMemo<Facts>(() => {
    const [now, all] = JSON.parse(key) as [Day, LineDay[]];
    const first = all[0]?.on ?? now;
    const last = all.at(-1)?.on ?? now;
    return { today: now, days: all, years: dayNumber(last > now ? last : now) - dayNumber(first < now ? first : now) > YEAR };
  }, [key]);
  const { still } = useLook();
  const lay = useCallback(
    (room: PenRoom, pen: Pen<Piece>): Laid => {
      const bare = room.width < WIDE * room.scale;
      const now = dayNumber(facts.today);
      return {
        of: facts,
        bare,
        scale: room.scale,
        ...writtenLine(
          { today: now, days: facts.days.map((d) => dayNumber(d.on)) },
          { width: room.width, scale: room.scale, name: (i) => pen.width({ is: 'name', i, bare }), month: Math.max(...MONTHS.map((on) => pen.width({ is: 'month', on }))), year: pen.width({ is: 'year', on: now }), steps: stepsFor(facts.days.length, bare) },
        ),
      };
    },
    [facts],
  );
  const pressed = !!onDay;
  const write = useCallback((piece: Piece) => <LineWords piece={piece} of={facts} pressed={pressed} />, [facts, pressed]);
  const { onSize, laid, unseen } = useLaid(lay, write, key);
  // A line that opens with its days has them where they are: only those that come later set out.
  const there = !!laid?.of.days.length;
  const come = useSharedValue(facts.days.length ? 1 : 0);
  useEffect(() => {
    come.set(!there ? 0 : still ? 1 : withTiming(1, { duration: movement.bend, easing: CURVE }));
  }, [there, still, come]);
  return (
    <Measured onSize={onSize}>
      {laid ? (
        <Drawing
          said={said}
          draw={() => ({
            height: laid.height,
            under: (
              <>
                <Shapes of={laid.under} />
                <Stems of={laid} come={come} />
              </>
            ),
            over: (
              <>
                <Ticks of={laid} come={come} />
                <Shapes of={laid.over} />
              </>
            ),
            labels: labelsOf(laid, come, pressed),
            press: onDay ? laid.names.map(({ i, s, y, w, end }) => <Spot key={laid.of.days[i]!.on} at={{ s: end ? s - w : s, y, w }} on={(place) => onDay(laid.of.days[i]!.on, place)} />) : null,
          })}
        />
      ) : null}
      {unseen}
    </Measured>
  );
}

const Marks = Animated.createAnimatedComponent(Path);
type Came = { of: Laid; come: SharedValue<number> };

function Ticks({ of: { ticks, y, today }, come }: Came) {
  const { c } = useLook();
  const from = today.s;
  const way = useAnimatedProps(() => ({ d: ticksAt(ticks, y, from, come.get()) }));
  return <Marks animatedProps={way} fill="none" stroke={c.ink} strokeWidth={2} strokeLinecap="round" />;
}

/** How much of a day's words is there: they come in at its place once it is nearly in it. */
const lit = (come: number) => {
  'worklet';
  return Math.max(0, (come - 0.8) / 0.2);
};

function Stems({ of: { stems }, come }: Came) {
  const { c } = useLook();
  const way = useAnimatedProps(() => ({ opacity: lit(come.get()) }));
  return <Marks animatedProps={way} d={stems.map(({ d }) => d).join('')} fill="none" stroke={c.planned} strokeWidth={1.25} />;
}

function Lit({ come, children }: { come: SharedValue<number>; children: ReactNode }) {
  const way = useAnimatedStyle(() => ({ opacity: lit(come.get()) }));
  return <Animated.View style={way}>{children}</Animated.View>;
}

/** The whole of a day's words is pressed: each stands in a step of its own. */
function Spot({ at, on }: { at: { s: number; y: number; w: number }; on: (place: ViewStyle) => ReactNode }) {
  const { scale } = useLook();
  return on({ position: 'absolute', start: at.s, top: at.y - 2, width: at.w, height: 24 * scale });
}

function labelsOf({ of, bare, scale, names, months, today }: Laid, come: SharedValue<number>, pressed: boolean): Label[] {
  // With no days yet nothing is drawn behind these words, and they need no ground of their own.
  const empty = !of.days.length;
  const words = (piece: Piece) => <LineWords piece={piece} of={of} pressed={pressed} />;
  return [
    ...names.map(({ i, s, y, w, end }): Label => ({ key: `name:${of.days[i]!.on}`, s, y, w, a: end ? 'end' : 'start', silent: true, words: <Lit come={come}>{words({ is: 'name', i, bare })}</Lit> })),
    ...months.map(({ on, s, y, year }): Label => ({ key: `month:${on}`, s, y, w: 90 * scale, bare: empty, silent: true, words: words({ is: year ? 'year' : 'month', on }) })),
    { key: 'today', ...today, w: 120 * scale, bare: empty, silent: true, words: <Today /> },
  ];
}

function Today() {
  const { locale } = useLook();
  return (
    <Words as="small" weight="600" tone="today" piece>
      {slipWords(locale).today}
    </Words>
  );
}

function LineWords({ piece, of, pressed }: { piece: Piece; of: Facts; pressed: boolean }) {
  const { locale } = useLook();
  const line = useSourceLine();
  if (piece.is !== 'name') {
    const on = isoOfDay(piece.on);
    return (
      <Words as="small" tone="mute" piece>
        {piece.is === 'year' ? on.slice(0, 4) : formatDate(locale, on, 'month')}
      </Words>
    );
  }
  const { on, name } = of.days[piece.i]!;
  return (
    <Words as="note" weight="500" piece>
      <Words weight="600" style={pressed ? line : null}>
        {of.years ? slipDay({ locale, today: of.today }, on, true) : formatDate(locale, on, 'short').replaceAll(' ', '\u00a0')}
      </Words>
      {name && !piece.bare ? ` ${onFlag(name)}` : null}
    </Words>
  );
}
