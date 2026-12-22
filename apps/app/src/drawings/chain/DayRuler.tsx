import { useId, useLayoutEffect, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { AccessibilityInfo, PanResponder, TextInput, View } from 'react-native';
import { dayNumber, dayOnRuler, isoOfDay, layRuler, rulerCentre, rulerPitch, withinRuler } from '@almodeer/charts';
import { textDirection } from '@almodeer/i18n';
import { corners } from '@almodeer/tokens';
import { edge } from '../../kit/edge';
import { useLook } from '../../kit/look';
import { Words } from '../../kit/Words';
import { Icon } from '../../ui/Icon';
import { CaretLeftIcon, CaretRightIcon, WarningCircleIcon } from '../../ui/icons';
import { domProps, isWeb, web } from '../../ui/web';
import { Drawing } from '../Drawing';
import { Shapes } from '../Shapes';
import type { DayRulerProps } from './contract';
import { Ring } from './Ring';
import { monthOf, placed, Small, Told, useAxisWords, useChainWords, useWorkRoom } from './shared';
import { Figure } from './Spans';
import { typedDay } from './typed';

/** How far a finger or a pointer goes before a press is a pull. */
const PULL = 4;
const WEEK = 7;

/**
 * Gives a date: by pulling the days under one mark, by pressing a day, with the arrow keys, with the two buttons at its
 * ends, or by typing it. No day before tomorrow. A screen reader finds one slider that says the date.
 */
export function DayRuler({ today, value, onChange, onClear, label, last, calendar, notes }: DayRulerProps) {
  const { c, locale, rtl, scale, keyboard, focusRing } = useLook();
  const say = useChainWords(today);
  const roomOf = useWorkRoom();
  const axis = useAxisWords(today);
  const [width, setWidth] = useState(0);
  /** The day under the mark while the ruler is pulled; it is given when the hand lets go. */
  const [pulled, setPulled] = useState<number | null>(null);
  const [on, setOn] = useState(false);
  const [typing, setTyping] = useState(false);
  const [told, setTold] = useState('');
  const slider = useRef<ComponentRef<typeof View>>(null);

  const bounds = { today: dayNumber(today), last: dayNumber(last) };
  const given = value === null ? null : dayNumber(value);
  const shown = pulled ?? given;
  const near = (day: number) => day - bounds.today;
  const said = (day: number | null) => (day === null ? say.ruler.none : say.ruler.value(isoOfDay(day), near(day)));
  const give = (day: number) => {
    const held = withinRuler(day, bounds);
    if (held !== given) onChange(isoOfDay(held));
    return held;
  };
  const step = (by: number) => () => setTold(said(give((given ?? bounds.today) + by)));

  // The hand's own movement is watched by one responder, made once. What it needs of the day in hand it reads from here.
  const now = useRef({ width, scale, rtl, bounds, given, give });
  useLayoutEffect(() => {
    now.current = { width, scale, rtl, bounds, given, give };
  });
  const [hand] = useState(() => {
    let from = { x: 0, day: 0 };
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
        from = { x: room.rtl ? room.width - e.nativeEvent.locationX : e.nativeEvent.locationX, day: rulerCentre(room, { today: of.today, value: day }) };
      },
      onPanResponderMove: (_, { dx }) => {
        if (Math.abs(dx) > PULL) moved = true;
        if (moved) setPulled(under(dx));
      },
      onPanResponderRelease: (_, { dx }) => {
        const { given: day, bounds: of, give: take, ...room } = now.current;
        take(moved ? under(dx) : dayOnRuler(from.x, room, { ...of, value: day }));
        rest();
      },
      onPanResponderTerminate: rest,
    });
  });

  const onKeyDown = (e: { key: string; preventDefault: () => void }) => {
    const at = given ?? bounds.today;
    const [back, ahead] = rtl ? ['ArrowRight', 'ArrowLeft'] : ['ArrowLeft', 'ArrowRight'];
    const days: Record<string, number> = { [back]: at - 1, ArrowDown: at - 1, [ahead]: at + 1, ArrowUp: at + 1, PageDown: at - WEEK, PageUp: at + WEEK, Home: bounds.today, End: bounds.last };
    if (!(e.key in days)) return;
    e.preventDefault();
    give(days[e.key]!);
  };
  /** The date has another place to be read now, so the keyboard goes to it and it is read there. */
  const land = () => {
    if (isWeb) (slider.current as unknown as HTMLElement | null)?.focus({ preventScroll: true });
    else if (slider.current) AccessibilityInfo.sendAccessibilityEvent(slider.current, 'focus');
  };

  return (
    <View style={{ alignSelf: 'stretch' }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <View style={{ flex: 1, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', columnGap: 6 }}>
          <Words as="title" tone={shown === null ? 'mute' : 'ink'} piece>
            {shown === null ? say.ruler.none : say.date(isoOfDay(shown))}
          </Words>
          {shown === null ? null : (
            <Words as="note" tone="mute" piece>
              {say.ruler.from(near(shown))}
            </Words>
          )}
        </View>
        <Ring icon={CaretLeftIcon} label={say.ruler.back} off={given === null || given <= bounds.today + 1} onPress={step(-1)} directional />
        <Ring icon={CaretRightIcon} label={say.ruler.on} off={given === bounds.last} onPress={step(1)} directional />
      </View>
      <View
        ref={slider}
        role="slider"
        accessible
        focusable
        aria-label={label}
        aria-valuemin={1}
        aria-valuemax={near(bounds.last)}
        aria-valuenow={near(given ?? bounds.today + 1)}
        aria-valuetext={said(given)}
        accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
        onAccessibilityAction={(e) => give((given ?? bounds.today) + (e.nativeEvent.actionName === 'increment' ? 1 : -1))}
        onLayout={(e) => setWidth(Math.floor(e.nativeEvent.layout.width))}
        onFocus={() => setOn(true)}
        onBlur={() => setOn(false)}
        {...({ onKeyDown } as object)}
        {...hand.panHandlers}
        style={[
          { marginTop: 10, borderRadius: 6 },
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
      {typing ? (
        <Typed
          label={label}
          today={today}
          last={last}
          onGive={(day) => {
            give(dayNumber(day));
            setTyping(false);
            land();
          }}
        />
      ) : (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 24, marginTop: 4 }}>
          {given !== null && onClear ? (
            <Small
              words={say.ruler.clear}
              onPress={() => {
                onClear();
                land();
              }}
            />
          ) : null}
          <Small words={say.ruler.type} onPress={() => setTyping(true)} />
        </View>
      )}
      <Told words={told} />
    </View>
  );
}

/** The same date, typed. What was typed stays where it can't be read, with what would be. */
function Typed({ label, today, last, onGive }: { label: string; today: string; last: string; onGive: (day: string) => void }) {
  const { c, dir, rtl, scale, focusRing, letters } = useLook();
  const say = useChainWords(today);
  const [text, setText] = useState('');
  const [wrong, setWrong] = useState<string | null>(null);
  const [on, setOn] = useState(false);
  const under = useId();
  const first = isoOfDay(dayNumber(today) + 1);
  const save = () => {
    const day = typedDay(text, today);
    if (day === null) setWrong(say.ruler.unread(isoOfDay(dayNumber(today) + 35)));
    else if (day < first || day > last) setWrong(say.ruler.outside(first, last));
    else onGive(day);
  };
  return (
    <View style={{ marginTop: 10 }}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 24, rowGap: 4 }}>
        <View style={[{ flexGrow: 1, flexBasis: 180 * scale, maxWidth: 280 * scale, minHeight: 48, borderRadius: corners.field, backgroundColor: c.paper }, wrong && !on ? edge(c.late, 2) : on ? edge(c.focus, focusRing) : edge(c.control)]}>
          <TextInput
            value={text}
            onChangeText={(next) => {
              setText(next);
              setWrong(null);
            }}
            onSubmitEditing={save}
            submitBehavior="submit"
            autoFocus
            autoCorrect={false}
            onFocus={() => setOn(true)}
            onBlur={() => setOn(false)}
            selectionColor={c.focus}
            aria-label={label}
            accessibilityHint={wrong ?? undefined}
            {...domProps({ 'aria-describedby': wrong ? under : undefined, 'aria-invalid': wrong ? true : undefined })}
            style={[letters('body'), { minHeight: 48, paddingHorizontal: 14, color: c.ink, textAlign: rtl ? 'right' : 'left', writingDirection: text === '' ? dir : textDirection(text, dir) }, web({ outlineStyle: 'none' })]}
          />
        </View>
        <Small words={say.ruler.give} onPress={save} />
      </View>
      {wrong ? (
        <View role="alert" id={under} style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 6, marginTop: 6 }}>
          <Icon icon={WarningCircleIcon} weight="fill" size={16 * Math.min(scale, 1.6)} color={c.lateInk} />
          <Words as="small" tone="lateInk" style={{ flexShrink: 1 }}>
            {wrong}
          </Words>
        </View>
      ) : null}
    </View>
  );
}
