/**
 * A slider for a whole number, such as a task's working days, that reports every step while the
 * finger or pointer moves (docs/foresight.md section 6.5: the result follows the finger). Keyboard: the arrow keys step by one, Page Up and Down by five, Home and End go
 * to the ends. Screen readers hear it as a slider with its value in words, and can step it. It runs
 * from the start edge, so in Arabic its low end is on the right.
 */
import { useRef, useState } from 'react';
import { PanResponder, View, type LayoutChangeEvent } from 'react-native';
import { radius } from '@almodeer/tokens';
import { useTheme } from '../theme/ThemeProvider';
import { web } from '../ui';

export function Slider({
  label,
  value,
  min,
  max,
  valueText,
  onChange,
  testID,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  /** The value in words, for screen readers: "15 working days". */
  valueText: string;
  /** Every step while it moves; the result follows it, and the server works it out once it rests. */
  onChange: (value: number) => void;
  testID?: string;
}) {
  const t = useTheme();
  const width = useRef(1);
  const start = useRef(value);
  const latest = useRef(value);
  const [dragging, setDragging] = useState(false);
  const span = Math.max(1, max - min);
  const share = (value - min) / span;
  // The responder is made once; what it reads changes with every render, so it reads it from here.
  const live = useRef({ value, min, max, span, rtl: t.isRTL, onChange });
  live.current = { value, min, max, span, rtl: t.isRTL, onChange };
  const held = (n: number) => Math.max(live.current.min, Math.min(live.current.max, Math.round(n)));
  const set = (n: number) => {
    const v = held(n);
    if (v === latest.current) return;
    latest.current = v;
    live.current.onChange(v);
  };
  const rest = () => setDragging(false);
  const responder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderGrant: (e) => {
        setDragging(true);
        const { rtl, min: low, span: range, value: now } = live.current;
        const x = e.nativeEvent.locationX;
        start.current = low + ((rtl ? width.current - x : x) / width.current) * range;
        latest.current = now;
        set(start.current);
      },
      onPanResponderMove: (_e, g) => set(start.current + ((live.current.rtl ? -g.dx : g.dx) / width.current) * live.current.span),
      onPanResponderRelease: rest,
      onPanResponderTerminate: rest,
    }),
  ).current;
  const keyed = (next: number) => {
    const v = held(next);
    latest.current = v;
    onChange(v);
  };
  const onKeyDown = (e: { key: string; preventDefault: () => void }) => {
    const back = t.isRTL ? 'ArrowRight' : 'ArrowLeft';
    const ahead = t.isRTL ? 'ArrowLeft' : 'ArrowRight';
    const steps: Record<string, number> = { [back]: -1, ArrowDown: -1, [ahead]: 1, ArrowUp: 1, PageDown: -5, PageUp: 5 };
    if (e.key in steps) keyed(value + steps[e.key]!);
    else if (e.key === 'Home') keyed(min);
    else if (e.key === 'End') keyed(max);
    else return;
    e.preventDefault();
  };
  const knob = t.touch ? 28 : 20;
  return (
    <View
      role="slider"
      aria-label={label}
      aria-valuemin={min}
      aria-valuemax={max}
      aria-valuenow={value}
      aria-valuetext={valueText}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={(e) => keyed(value + (e.nativeEvent.actionName === 'increment' ? 1 : -1))}
      focusable
      testID={testID}
      {...({ onKeyDown } as object)}
      onLayout={(e: LayoutChangeEvent) => {
        width.current = Math.max(1, e.nativeEvent.layout.width);
      }}
      style={[{ height: t.touch ? 44 : 32, justifyContent: 'center', flexGrow: 1, minWidth: 120 }, web({ cursor: dragging ? 'grabbing' : 'pointer', touchAction: 'none', userSelect: 'none' })]}
      {...responder.panHandlers}
    >
      <View pointerEvents="none" style={{ height: 4, borderRadius: radius.xs, backgroundColor: t.c.fill }}>
        <View style={{ position: 'absolute', start: 0, width: `${share * 100}%`, height: 4, borderRadius: radius.xs, backgroundColor: t.c.selectionFill }} />
      </View>
      <View
        pointerEvents="none"
        style={{
          position: 'absolute',
          start: `${share * 100}%`,
          marginStart: -knob / 2,
          width: knob,
          height: knob,
          borderRadius: knob / 2,
          backgroundColor: '#FFFFFF',
          borderWidth: 1,
          borderColor: t.c.controlLine,
          boxShadow: '0 1px 3px rgba(0,0,0,0.3)',
        }}
      />
    </View>
  );
}
