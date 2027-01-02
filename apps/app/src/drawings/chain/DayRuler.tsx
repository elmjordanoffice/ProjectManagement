import { useLayoutEffect, useMemo, useRef, useState, type ComponentRef } from 'react';
import { AccessibilityInfo, PanResponder, View } from 'react-native';
import { recordDayWords } from '@almodeer/i18n';
import { dayNumber, dayOnRuler, isoOfDay, rulerCentre, rulerPitch, withinRuler } from '@almodeer/charts';
import type { Going } from '../../kit/frame/smooth';
import { useLook } from '../../kit/look';
import { Act, Acts } from '../../kit/parts/Buttons';
import { Round } from '../../kit/parts/Choosing';
import { Field } from '../../kit/parts/Fields';
import { useTell } from '../../kit/parts/tell';
import { Unfolds } from '../../kit/parts/Unfolds';
import { Target } from '../../kit/Target';
import { vibrate } from '../../kit/vibrate';
import { Words } from '../../kit/Words';
import { CaretLeftIcon, CaretRightIcon, MinusIcon, PlusIcon } from '../../ui/icons';
import { isWeb, web } from '../../ui/web';
import type { DayRulerProps } from './contract';
import { follows, stopsOn } from './rolling';
import { RulerBand, type RulerHand } from './RulerBand';
import { useChainWords } from './shared';
import { typedDay } from './typed';

/** How far a finger or a pointer goes before a press is a pull. */
const PULL = 4;
/** Let go of this long after its last move, in milliseconds, it doesn't throw the days. */
const STOPPED = 60;
const WEEK = 7;
/** Typing a date takes the place of the button that asks for it and gives it back: what stands under them, a Save that has just come, stays where it is. */
const LINE = { marginTop: 8, minHeight: 48 } as const;

/**
 * Gives a date: by pulling the days under one mark, by pressing a day, with the arrow keys, with the two buttons at its
 * ends, or by typing it. No day before the first, which is tomorrow unless the page says another. A screen reader finds one slider that says the date.
 */
export function DayRuler({ today, value, was, onChange, onClear, label, first, before, last, says, calendar, notes, centred = false }: DayRulerProps) {
  const { c, locale, rtl, scale, keyboard, focusRing, still } = useLook();
  const say = useChainWords(today);
  const [width, setWidth] = useState(0);
  /** The day under the mark while the ruler is pulled; it is given when the hand lets go. `plain` where the days go under it one whole day at a time. */
  const [pulled, setPulled] = useState<{ day: number; plain: boolean } | null>(null);
  const [on, setOn] = useState(false);
  const [typing, setTyping] = useState(false);
  const tell = useTell();
  const slider = useRef<ComponentRef<typeof View>>(null);
  const band = useRef<RulerHand>(null);

  const bounds = { today: dayNumber(today), first: first ? dayNumber(first) : dayNumber(today) + 1, last: dayNumber(last) };
  const given = value === null ? null : dayNumber(value);
  const shown = pulled?.day ?? given;
  /** What the days are drawn for: where they go by themselves they need no telling. */
  const under = pulled?.plain ? pulled.day : given;
  const ends = useMemo(() => ({ first: bounds.first, last: bounds.last }), [bounds.first, bounds.last]);
  const isOff = (day: number) => !calendar.isWorkday(isoOfDay(day));
  const near = (day: number) => day - bounds.today;
  /** A day nobody works on is named: what ends or starts on it does so on another. */
  const off = (day: number) => (isOff(day) ? `${say.comma}${say.ruler.off}` : '');
  const far = (day: number) => `${says ? says(isoOfDay(day)) : say.ruler.from(near(day))}${off(day)}`;
  const said = (day: number | null) => (day === null ? (was ? `${say.date(was.on)} ${was.words}` : say.ruler.none) : says ? `${say.date(isoOfDay(day))}${say.comma}${far(day)}` : `${say.ruler.value(isoOfDay(day), near(day))}${off(day)}`);
  const give = (day: number) => {
    const held = withinRuler(day, bounds);
    // The same day too: whoever gives it means that day, even where the one shown moves a moment later.
    onChange(isoOfDay(held));
    return held;
  };
  const step = (by: number) => () => tell(said(give((given ?? bounds.first - 1) + by)));

  // The hand's own movement is watched by one responder, made once. What it needs of the day in hand it reads from here.
  const now = useRef({ width, scale, rtl, bounds, given, give, isOff });
  useLayoutEffect(() => {
    now.current = { width, scale, rtl, bounds, given, give, isOff };
  });
  const [hand] = useState(() => {
    /** Where it came down, and the day that stood in the middle then. */
    let from = { x: 0, way: 0, plain: true };
    let at: Going & { time: number } = { way: 0, speed: 0, time: 0 };
    let day: number | null = null;
    let moved = false;
    /** How far it went toward the reading side's end. The days come with the hand, so the day under the mark goes the other way. */
    const under = (dx: number) => follows(from.way - (now.current.rtl ? -dx : dx) / rulerPitch(now.current.scale), now.current.bounds, rulerPitch(now.current.scale));
    return PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      // Until it is a pull, the page may take the finger to scroll.
      onPanResponderTerminationRequest: () => !moved,
      onPanResponderGrant: (e) => {
        const { given, bounds: of, ...room } = now.current;
        const way = band.current?.takes() ?? null;
        moved = false;
        day = null;
        from = { x: room.rtl ? room.width - e.nativeEvent.locationX : e.nativeEvent.locationX, way: way ?? rulerCentre(room, { today: of.today, value: given }), plain: way === null };
        at = { way: from.way, speed: 0, time: e.timeStamp };
      },
      onPanResponderMove: (e, { dx }) => {
        if (Math.abs(dx) > PULL) moved = true;
        if (!moved) return;
        const way = under(dx);
        const took = Math.max(1, e.timeStamp - at.time);
        at = { way, speed: (at.speed + ((way - at.way) / took) * 1000) / 2, time: e.timeStamp };
        band.current?.follows(way);
        const next = withinRuler(Math.round(way), now.current.bounds);
        if (next === day) return;
        if (day !== null) vibrate('passed');
        day = next;
        setPulled({ day, plain: from.plain });
      },
      onPanResponderRelease: (e) => {
        const { given: _given, bounds: of, give: take, isOff: off, ...room } = now.current;
        if (moved) vibrate('letGo');
        // A hand that waited before it let go had stopped them.
        const speed = from.plain || e.timeStamp - at.time > STOPPED ? 0 : at.speed;
        band.current?.lets(moved ? speed : 0, moved ? 'letGo' : 'pressed');
        take(moved ? stopsOn({ way: at.way, speed }, of, off) : dayOnRuler(from.x, room, { ...of, value: from.way }));
        setPulled(null);
      },
      onPanResponderTerminate: () => {
        band.current?.lets(0, 'given');
        setPulled(null);
      },
    });
  });

  const onKeyDown = (e: { key: string; preventDefault: () => void }) => {
    const at = given ?? bounds.first - 1;
    const [back, ahead] = rtl ? ['ArrowRight', 'ArrowLeft'] : ['ArrowLeft', 'ArrowRight'];
    const days: Record<string, number> = { [back]: at - 1, ArrowDown: at - 1, [ahead]: at + 1, ArrowUp: at + 1, PageDown: at - WEEK, PageUp: at + WEEK, Home: bounds.first, End: bounds.last };
    if (!(e.key in days)) return;
    e.preventDefault();
    give(days[e.key]!);
  };
  /** The date has another place to be read now, so the keyboard goes to it and it is read there. */
  const land = () => {
    if (isWeb) (slider.current as unknown as HTMLElement | null)?.focus({ preventScroll: true });
    else if (slider.current) AccessibilityInfo.sendAccessibilityEvent(slider.current, 'focus');
  };

  const typed = (
    <Typed
      label={label}
      today={today}
      first={isoOfDay(bounds.first)}
      before={before}
      last={last}
      onGive={(day) => {
        give(dayNumber(day));
        setTyping(false);
        land();
      }}
      onLeft={(day) => give(dayNumber(day))}
    />
  );

  return (
    // The buttons say how far they move, and the group says which date.
    <View role="group" aria-label={label} style={{ alignSelf: 'stretch' }}>
      {centred ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Round icon={MinusIcon} label={say.ruler.back} off={given === null || given <= bounds.first} onPress={step(-1)} ringed />
          <View style={{ flex: 1, minWidth: 0, alignItems: 'center' }}>
            <Target to={{ onPress: () => setTyping(!typing) }} aria-expanded={typing} aria-label={`${shown === null ? say.ruler.none : recordDayWords(locale, isoOfDay(shown), today)}${say.comma}${say.ruler.type}`} style={{ minHeight: 32, justifyContent: 'center' }}>
              <Words as="name" align="center" tone={shown === null ? 'mute' : 'ink'} style={web({ textDecorationLine: 'underline', textDecorationThickness: '1.5px', textUnderlineOffset: '6px', textDecorationColor: c.control })}>
                {shown === null ? say.ruler.none : recordDayWords(locale, isoOfDay(shown), today)}
              </Words>
            </Target>
            {shown === null ? null : (
              <Words as="note" tone="mute" align="center" style={{ marginTop: 6 }}>
                {far(shown)}
              </Words>
            )}
          </View>
          <Round icon={PlusIcon} label={say.ruler.on} off={given === bounds.last} onPress={step(1)} ringed />
        </View>
      ) : (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <View style={{ flex: 1, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', columnGap: 6 }}>
            <Words as="title" tone={shown === null && !was ? 'mute' : 'ink'} piece>
              {shown !== null ? say.date(isoOfDay(shown)) : was ? say.date(was.on) : say.ruler.none}
            </Words>
            {shown !== null ? (
              <Words as="note" tone="mute" piece>
                {far(shown)}
              </Words>
            ) : was ? (
              <Words as="note" tone="mute" piece>
                {was.words}
              </Words>
            ) : null}
          </View>
          <Round icon={CaretLeftIcon} label={say.ruler.back} off={given === null || given <= bounds.first} onPress={step(-1)} ringed directional />
          <Round icon={CaretRightIcon} label={say.ruler.on} off={given === bounds.last} onPress={step(1)} ringed directional />
        </View>
      )}
      <View
        ref={slider}
        role="slider"
        accessible
        focusable
        aria-label={label}
        aria-valuemin={near(bounds.first)}
        aria-valuemax={near(bounds.last)}
        aria-valuenow={near(given ?? bounds.first)}
        aria-valuetext={said(given)}
        accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
        onAccessibilityAction={(e) => give((given ?? bounds.first - 1) + (e.nativeEvent.actionName === 'increment' ? 1 : -1))}
        onLayout={(e) => setWidth(Math.floor(e.nativeEvent.layout.width))}
        onFocus={() => setOn(true)}
        onBlur={() => setOn(false)}
        {...({ onKeyDown } as object)}
        {...hand.panHandlers}
        style={[
          { marginTop: centred ? 12 : 10, borderRadius: 6 },
          web({ cursor: pulled === null ? 'grab' : 'grabbing', touchAction: 'pan-y', userSelect: 'none', outlineStyle: 'none' }),
          on && keyboard ? web({ outlineStyle: 'solid', outlineWidth: focusRing, outlineColor: c.focus, outlineOffset: 4 }) : null,
        ]}
      >
        <View pointerEvents="none">
          <RulerBand ref={band} width={width} still={still} rtl={rtl} today={today} ends={ends} value={under} marked={shown !== null} calendar={calendar} notes={notes} said={said(under)} />
        </View>
      </View>
      {centred ? (
        <Unfolds open={typing} shutsAtOnce>
          {typed}
        </Unfolds>
      ) : typing ? (
        typed
      ) : (
        <View style={{ ...LINE, justifyContent: 'center' }}>
          <Acts>
            {given !== null && onClear ? (
              <Act
                small
                onPress={() => {
                  onClear();
                  land();
                }}
              >
                {say.ruler.clear}
              </Act>
            ) : null}
            <Act small onPress={() => setTyping(true)}>
              {say.ruler.type}
            </Act>
          </Acts>
        </View>
      )}
    </View>
  );
}

/**
 * The same date, typed. What was typed stays where it can't be read, with what would be. Whoever types it and goes straight to
 * the form's own button has given it too: the field stays as it is then, so that nothing moves under the finger.
 */
function Typed({ label, today, first, before, last, onGive, onLeft }: { label: string; today: string; first: string; before?: string; last: string; onGive: (day: string) => void; onLeft: (day: string) => void }) {
  const { scale } = useLook();
  const say = useChainWords(today);
  const [text, setText] = useState('');
  const [wrong, setWrong] = useState<string | null>(null);
  const read = (then: (day: string) => void) => () => {
    const day = typedDay(text, today);
    if (day === null) setWrong(say.ruler.unread(isoOfDay(dayNumber(today) + 35)));
    else if (day < first || day > last) setWrong((day < first && before) || say.ruler.outside(first, last));
    else then(day);
  };
  const save = read(onGive);
  return (
    <View style={{ ...LINE, flexDirection: 'row', flexWrap: 'wrap', columnGap: 24, rowGap: 4 }}>
      <View style={{ flexGrow: 1, flexBasis: 180 * scale, maxWidth: 280 * scale }}>
        <Field
          label={label}
          unlabelled
          focused
          value={text}
          error={wrong}
          onChange={(next) => {
            setText(next);
            setWrong(null);
          }}
          onSubmit={save}
          onLeave={text.trim() ? read(onLeft) : undefined}
        />
      </View>
      {/* Level with the field, whatever is said under it. */}
      <View style={{ minHeight: 48, justifyContent: 'center' }}>
        <Act small onPress={save}>
          {say.ruler.give}
        </Act>
      </View>
    </View>
  );
}
