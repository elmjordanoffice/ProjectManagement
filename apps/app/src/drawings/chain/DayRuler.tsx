import { useLayoutEffect, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { AccessibilityInfo, PanResponder, View } from 'react-native';
import { recordDayWords } from '@almodeer/i18n';
import { dayNumber, dayOnRuler, isoOfDay, layRuler, rulerCentre, rulerPitch, withinRuler } from '@almodeer/charts';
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
import { Drawing } from '../Drawing';
import { Shapes } from '../Shapes';
import type { DayRulerProps } from './contract';
import { monthOf, placed, useAxisWords, useChainWords, useWorkRoom } from './shared';
import { Figure } from './Spans';
import { typedDay } from './typed';

/** How far a finger or a pointer goes before a press is a pull. */
const PULL = 4;
const WEEK = 7;
/** Typing a date takes the place of the button that asks for it and gives it back: what stands under them, a Save that has just come, stays where it is. */
const LINE = { marginTop: 8, minHeight: 48 } as const;

/**
 * Gives a date: by pulling the days under one mark, by pressing a day, with the arrow keys, with the two buttons at its
 * ends, or by typing it. No day before the first, which is tomorrow unless the page says another. A screen reader finds one slider that says the date.
 */
export function DayRuler({ today, value, onChange, onClear, label, first, last, says, calendar, notes, centred = false }: DayRulerProps) {
  const { c, locale, rtl, scale, keyboard, focusRing } = useLook();
  const say = useChainWords(today);
  const roomOf = useWorkRoom();
  const axis = useAxisWords(today);
  const [width, setWidth] = useState(0);
  /** The day under the mark while the ruler is pulled; it is given when the hand lets go. */
  const [pulled, setPulled] = useState<number | null>(null);
  const [on, setOn] = useState(false);
  const [typing, setTyping] = useState(false);
  const tell = useTell();
  const slider = useRef<ComponentRef<typeof View>>(null);

  const bounds = { today: dayNumber(today), first: first ? dayNumber(first) : dayNumber(today) + 1, last: dayNumber(last) };
  const given = value === null ? null : dayNumber(value);
  const shown = pulled ?? given;
  const near = (day: number) => day - bounds.today;
  const far = (day: number) => (says ? says(isoOfDay(day)) : say.ruler.from(near(day)));
  const said = (day: number | null) => (day === null ? say.ruler.none : says ? `${say.date(isoOfDay(day))}${say.comma}${says(isoOfDay(day))}` : say.ruler.value(isoOfDay(day), near(day)));
  const give = (day: number) => {
    const held = withinRuler(day, bounds);
    // The same day too: whoever gives it means that day, even where the one shown moves a moment later.
    onChange(isoOfDay(held));
    return held;
  };
  const step = (by: number) => () => tell(said(give((given ?? bounds.first - 1) + by)));

  // The hand's own movement is watched by one responder, made once. What it needs of the day in hand it reads from here.
  const now = useRef({ width, scale, rtl, bounds, given, give });
  useLayoutEffect(() => {
    now.current = { width, scale, rtl, bounds, given, give };
  });
  const [hand] = useState(() => {
    let from = { x: 0, day: 0 };
    let at: number | null = null;
    let moved = false;
    /** How far it went toward the reading side's end. The days come with the hand, so the day under the mark goes the other way. */
    const under = (dx: number) => withinRuler(from.day - Math.round((now.current.rtl ? -dx : dx) / rulerPitch(now.current.scale)), now.current.bounds);
    const rest = () => setPulled(null);
    return PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      // Until it is a pull, the page may take the finger to scroll.
      onPanResponderTerminationRequest: () => !moved,
      onPanResponderGrant: (e) => {
        const { given: day, bounds: of, ...room } = now.current;
        moved = false;
        at = null;
        from = { x: room.rtl ? room.width - e.nativeEvent.locationX : e.nativeEvent.locationX, day: rulerCentre(room, { today: of.today, value: day }) };
      },
      onPanResponderMove: (_, { dx }) => {
        if (Math.abs(dx) > PULL) moved = true;
        if (!moved) return;
        const day = under(dx);
        if (at !== null && at !== day) vibrate('passed');
        at = day;
        setPulled(day);
      },
      onPanResponderRelease: (_, { dx }) => {
        const { given: day, bounds: of, give: take, ...room } = now.current;
        if (moved) vibrate('letGo');
        take(moved ? under(dx) : dayOnRuler(from.x, room, { ...of, value: day }));
        rest();
      },
      onPanResponderTerminate: rest,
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
            <Words as="title" tone={shown === null ? 'mute' : 'ink'} piece>
              {shown === null ? say.ruler.none : say.date(isoOfDay(shown))}
            </Words>
            {shown === null ? null : (
              <Words as="note" tone="mute" piece>
                {far(shown)}
              </Words>
            )}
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
          <Drawing
            said={said(shown)}
            draw={(room) => {
              const laid = layRuler(roomOf(room), { ...bounds, value: shown, isOff: (day) => !calendar.isWorkday(isoOfDay(day)), notes: notes.map((n) => dayNumber(n.on)) });
              const words = (key: string): ReactNode => {
                const [kind, at = ''] = key.split(':');
                if (kind === 'day') return <Figure of={Number(at)} />;
                if (kind === 'month')
                  return (
                    <Words as="small" tone="mute" piece>
                      {monthOf(locale)(dayNumber(at))}
                    </Words>
                  );
                const note = kind === 'note' ? notes[Number(at)] : undefined;
                if (!note) return axis(key);
                return (
                  <Words as="small" tone="mute" piece>
                    <Words weight="600" tone="ink">
                      {say.date(note.on, true)}
                    </Words>
                    {` ${note.words}`}
                  </Words>
                );
              };
              return { height: laid.height, over: <Shapes of={laid.hand ? [...laid.shapes, laid.hand] : laid.shapes} />, labels: placed(laid.places, words) };
            }}
          />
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
function Typed({ label, today, first, last, onGive, onLeft }: { label: string; today: string; first: string; last: string; onGive: (day: string) => void; onLeft: (day: string) => void }) {
  const { scale } = useLook();
  const say = useChainWords(today);
  const [text, setText] = useState('');
  const [wrong, setWrong] = useState<string | null>(null);
  const read = (then: (day: string) => void) => () => {
    const day = typedDay(text, today);
    if (day === null) setWrong(say.ruler.unread(isoOfDay(dayNumber(today) + 35)));
    else if (day < first || day > last) setWrong(say.ruler.outside(first, last));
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
