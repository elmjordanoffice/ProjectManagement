import { useCallback, useEffect, useMemo, type ReactNode } from 'react';
import type { ViewStyle } from 'react-native';
import { Path } from 'react-native-svg';
import Animated, { Easing, useAnimatedProps, useAnimatedStyle, useSharedValue, withTiming, type SharedValue } from 'react-native-reanimated';
import { dayNumber, isoOfDay, ticksAt, writtenLine, type WrittenDrawn } from '@almodeer/charts';
import { formatDate, isolate, slipDay, slipWords } from '@almodeer/i18n';
import { movement } from '@almodeer/tokens';
import type { Day } from '../../kit/hand';
import { useLook } from '../../kit/look';
import { useSourceLine } from '../../kit/parts/Source';
import { Words } from '../../kit/Words';
import { Measured } from '../../ui/Measured';
import { Drawing, type Label } from '../Drawing';
import { Shapes } from '../Shapes';
import { useLaid, type Pen, type PenRoom } from '../slip/pen';

/** A day that a contract writes, and what it says is due then: a few of its own words, or its clause. Without one, the day alone. */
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
/** A word of a name, the gap between two of them, a day as it is said. */
type Piece = { is: 'word'; of: string } | { is: 'gap' } | { is: 'day'; i: number } | { is: 'month' | 'year'; on: number };
type Laid = WrittenDrawn & { of: Facts; scale: number };

/** From this width on a day has its name under it. */
const WIDE = 640;
const wordsIn = (name: string | null): string[] => name?.split(/\s+/u).filter(Boolean) ?? [];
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
      const wide = room.width >= WIDE * room.scale;
      const now = dayNumber(facts.today);
      const word = (of: string) => pen.width({ is: 'word', of });
      return {
        of: facts,
        scale: room.scale,
        ...writtenLine(
          { today: now, days: facts.days.map((d) => dayNumber(d.on)) },
          {
            width: room.width,
            scale: room.scale,
            line: room.lines.note,
            space: pen.width({ is: 'gap' }),
            day: (i) => pen.width({ is: 'day', i }),
            name: (i) => (wide ? wordsIn(facts.days[i]!.name).map(word) : []),
            month: Math.max(...MONTHS.map((on) => pen.width({ is: 'month', on }))),
            year: pen.width({ is: 'year', on: now }),
          },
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
            press: onDay ? laid.names.map(({ i, s, y, w, h, end }) => <Spot key={laid.of.days[i]!.on} at={{ s: end ? s - w : s, y, w, h }} on={(place) => onDay(laid.of.days[i]!.on, place)} />) : null,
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

function Lit({ come, end, children }: { come: SharedValue<number>; end: boolean; children: ReactNode }) {
  const way = useAnimatedStyle(() => ({ opacity: lit(come.get()) }));
  return <Animated.View style={[{ alignItems: end ? 'flex-end' : 'flex-start' }, way]}>{children}</Animated.View>;
}

/** The whole of a day's words is pressed, and a little round them. */
function Spot({ at, on }: { at: { s: number; y: number; w: number; h: number }; on: (place: ViewStyle) => ReactNode }) {
  return on({ position: 'absolute', start: at.s - 4, top: at.y - 2, width: at.w + 8, height: at.h + 4 });
}

function labelsOf({ of, scale, names, months, today }: Laid, come: SharedValue<number>, pressed: boolean): Label[] {
  // With no days yet nothing is drawn behind these words, and they need no ground of their own.
  const empty = !of.days.length;
  const words = (piece: Piece) => <LineWords piece={piece} of={of} pressed={pressed} />;
  return [
    ...names.map(
      ({ i, s, y, w, end, lines }): Label => ({
        key: `name:${of.days[i]!.on}`, s, y, w: w + 8, a: end ? 'end' : 'start', silent: true,
        words: (
          <Lit come={come} end={end}>
            {words({ is: 'day', i })}
            {lines.map(([from, to]) => (
              <Words key={from} as="note" piece>
                {isolate(wordsIn(of.days[i]!.name).slice(from, to).join(' '))}
              </Words>
            ))}
          </Lit>
        ),
      }),
    ),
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
  if (piece.is === 'word' || piece.is === 'gap') {
    return (
      <Words as="note" piece>
        {piece.is === 'word' ? piece.of : '\u00a0'}
      </Words>
    );
  }
  if (piece.is !== 'day') {
    const on = isoOfDay(piece.on);
    return (
      <Words as="small" tone="mute" piece>
        {piece.is === 'year' ? on.slice(0, 4) : formatDate(locale, on, 'month')}
      </Words>
    );
  }
  const { on } = of.days[piece.i]!;
  return (
    <Words as="note" weight="600" piece style={pressed ? line : null}>
      {of.years ? slipDay({ locale, today: of.today }, on, true) : formatDate(locale, on, 'short').replaceAll(' ', '\u00a0')}
    </Words>
  );
}
