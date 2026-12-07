import { useRef, useState } from 'react';
import { View } from 'react-native';
import Animated from 'react-native-reanimated';
import { corner, radius, shadow, space } from '@almodeer/tokens';
import { useTheme } from '../theme/ThemeProvider';
import { useBarActions } from './BarActions';
import { useMarkerSlide } from './motion';
import { spanFromStart, type Rect } from './moves';
import { Press, type PressRef } from './Press';
import { Text } from './Text';

export interface Segment<T extends string> {
  value: T;
  label: string;
  /** The segment's label is in another language (the language switch shows each language in itself). */
  lang?: 'en' | 'ar';
}

const INSET = 2;

/** A segmented control holds this many of a page's views on a phone; more go to a menu in the navigation bar. */
const PHONE_VIEWS = 3;

/**
 * Two to four choices, one selected. Arrow keys move within it on the web (radio group semantics).
 * The chosen segment is filled with the accent, which slides to a new choice. On a phone it is the
 * native control: neutral, the chosen segment raised in white (an elevated grey in dark appearance),
 * and a page's views (`views`) fill the width; a page with more views than fit offers them from a
 * menu in the navigation bar instead.
 */
export function Segmented<T extends string>({
  label,
  value,
  segments,
  onChange,
  views,
}: {
  label: string;
  value: T;
  segments: Segment<T>[];
  onChange: (value: T) => void;
  /** These are the page's views, as Tasks' are, rather than a choice inside a form. */
  views?: boolean;
}) {
  const t = useTheme();
  const phone = t.layout === 'phone';
  const chosenLabel = segments.find((s) => s.value === value)?.label ?? label;
  const inBar = useBarActions(
    views && phone && segments.length > PHONE_VIEWS
      ? [{ key: 'views', label: chosenLabel, menu: segments.map((s) => ({ key: s.value, label: s.label, checked: s.value === value, onPress: () => onChange(s.value) })) }]
      : null,
  );
  const refs = useRef<(PressRef | null)[]>([]);
  const [track, setTrack] = useState(0);
  const [laid, setLaid] = useState<Partial<Record<T, Rect>>>({});
  // The chosen segment fills itself until the person first chooses another; from then on the
  // marker beneath carries the fill, so it can slide. The marker is drawn a frame after it is
  // measured, so carrying the fill from the start would leave that first frame without it.
  // Under reduced motion there is no marker: the chosen segment fills itself and the fill moves at
  // once, so its label never stands for a moment on the bare track while a marker fades through.
  const [chosenOnce, setSliding] = useState(false);
  const sliding = chosenOnce && !t.prefs.reduceMotion;
  const index = segments.findIndex((s) => s.value === value);
  const chosen = laid[value];
  const marker = useMarkerSlide(value, chosen && track > 0 ? spanFromStart(chosen, track, 'x', t.isRTL) : null);
  // The native look on a phone: no accent, the chosen segment raised off a grey track.
  const raised = phone ? t.c.selectedFill : t.c.accent;
  if (inBar) return null;
  const choose = (next: T) => {
    setSliding(true);
    onChange(next);
  };
  const move = (delta: number) => {
    const at = (index + delta + segments.length) % segments.length;
    const next = segments[at];
    if (!next) return;
    choose(next.value);
    refs.current[at]?.focus();
  };
  return (
    <View
      role="radiogroup"
      aria-label={label}
      onLayout={(e) => setTrack(e.nativeEvent.layout.width)}
      style={{
        flexDirection: 'row',
        padding: INSET,
        borderRadius: radius.pill,
        ...corner,
        backgroundColor: t.c.fill,
        alignSelf: views && phone ? 'stretch' : 'flex-start',
      }}
    >
      {t.prefs.reduceMotion ? null : (
        <Animated.View
          aria-hidden
          style={[
            {
              position: 'absolute',
              start: 0,
              top: INSET,
              bottom: INSET,
              borderRadius: radius.pill,
              ...corner,
              backgroundColor: raised,
              boxShadow: phone ? shadow(1, t.appearance) : undefined,
              pointerEvents: 'none',
            },
            marker,
          ]}
        />
      )}
      {segments.map((s, i) => {
        const selected = s.value === value;
        return (
          <Press
            key={s.value}
            ref={(el) => {
              refs.current[i] = el;
            }}
            role="radio"
            aria-checked={selected}
            aria-label={s.label}
            tabIndex={selected ? 0 : -1}
            onPress={() => choose(s.value)}
            onLayout={(e) => {
              const box = e.nativeEvent.layout;
              setLaid((was) => {
                const old = was[s.value];
                return old && old.x === box.x && old.width === box.width ? was : { ...was, [s.value]: box };
              });
            }}
            onKeyDown={(e: { nativeEvent: { key: string }; preventDefault?: () => void }) => {
              const k = e.nativeEvent.key;
              const forward = t.isRTL ? 'ArrowLeft' : 'ArrowRight';
              const backward = t.isRTL ? 'ArrowRight' : 'ArrowLeft';
              if (k === forward || k === 'ArrowDown') {
                e.preventDefault?.();
                move(1);
              } else if (k === backward || k === 'ArrowUp') {
                e.preventDefault?.();
                move(-1);
              }
            }}
            style={({ hovered }) => ({
              minHeight: t.touch ? 44 : 28,
              paddingHorizontal: space[3],
              flexGrow: views && phone ? 1 : 0,
              alignItems: 'center',
              borderRadius: radius.pill,
              justifyContent: 'center',
              backgroundColor: selected ? (sliding ? 'transparent' : raised) : hovered ? t.c.surface : 'transparent',
              boxShadow: selected && !sliding && phone ? shadow(1, t.appearance) : undefined,
            })}
          >
            <Text variant="footnote" weight={selected ? '600' : '500'} tone={selected && !phone ? 'onAccent' : 'primary'} lang={s.lang}>
              {s.label}
            </Text>
          </Press>
        );
      })}
    </View>
  );
}
