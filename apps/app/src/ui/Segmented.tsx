import { useRef } from 'react';
import { View } from 'react-native';
import { radius, space } from '@almodeer/tokens';
import { useTheme } from '../theme/ThemeProvider';
import { Press, type PressRef } from './Press';
import { Text } from './Text';

export interface Segment<T extends string> {
  value: T;
  label: string;
  /** The segment's label is in another language (the language switch shows each language in itself). */
  lang?: 'en' | 'ar';
}

/** Two to four choices, one selected. Arrow keys move within it on the web (radio group semantics). */
export function Segmented<T extends string>({
  label,
  value,
  segments,
  onChange,
}: {
  label: string;
  value: T;
  segments: Segment<T>[];
  onChange: (value: T) => void;
}) {
  const t = useTheme();
  const refs = useRef<(PressRef | null)[]>([]);
  const index = segments.findIndex((s) => s.value === value);
  const move = (delta: number) => {
    const at = (index + delta + segments.length) % segments.length;
    const next = segments[at];
    if (!next) return;
    onChange(next.value);
    refs.current[at]?.focus();
  };
  return (
    <View
      role="radiogroup"
      aria-label={label}
      style={{
        flexDirection: 'row',
        padding: 2,
        borderRadius: radius.pill,
        backgroundColor: t.c.fill,
        alignSelf: 'flex-start',
      }}
    >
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
            onPress={() => onChange(s.value)}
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
              minHeight: t.layout === 'phone' ? 40 : 28,
              paddingHorizontal: space[3],
              borderRadius: radius.pill,
              justifyContent: 'center',
              backgroundColor: selected ? t.c.selectedFill : hovered ? t.c.surface : 'transparent',
              boxShadow: selected && t.appearance === 'light' ? '0 1px 2px rgba(29,29,31,0.12)' : undefined,
            })}
          >
            <Text variant="footnote" weight={selected ? '600' : '500'} lang={s.lang}>
              {s.label}
            </Text>
          </Press>
        );
      })}
    </View>
  );
}
