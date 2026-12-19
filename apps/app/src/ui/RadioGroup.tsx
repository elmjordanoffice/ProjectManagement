import { useRef } from 'react';
import { View } from 'react-native';
import { corner, radius, space } from '@almodeer/tokens';
import { useTheme } from '../theme/ThemeProvider';
import { Press, type PressRef } from './Press';
import { Text } from './Text';

export interface RadioOption<T extends string> {
  value: T;
  label: string;
  hint?: string;
}

/** A list of choices with one selected, for when there are more than a segmented control can hold. */
export function RadioGroup<T extends string>({
  label,
  value,
  options,
  onChange,
  error,
}: {
  label: string;
  value: T | null;
  options: RadioOption<T>[];
  onChange: (value: T) => void;
  error?: string | null;
}) {
  const t = useTheme();
  const refs = useRef<(PressRef | null)[]>([]);
  const index = Math.max(0, options.findIndex((o) => o.value === value));
  const move = (delta: number) => {
    const at = (index + delta + options.length) % options.length;
    const next = options[at];
    if (!next) return;
    onChange(next.value);
    refs.current[at]?.focus();
  };
  return (
    <View style={{ gap: 6 }}>
      <Text variant="footnote" weight="600">
        {label}
      </Text>
      <View role="radiogroup" aria-label={label} style={{ borderWidth: 1, borderColor: error ? t.c.redInk : t.c.controlLine, borderRadius: radius.s, ...corner, overflow: 'hidden' }}>
        {options.map((o, i) => {
          const selected = o.value === value;
          return (
            <Press
              key={o.value}
              ref={(el) => {
                refs.current[i] = el;
              }}
              role="radio"
              aria-checked={selected}
              aria-label={o.hint ? `${o.label}${/[.?!؟]$/.test(o.label) ? '' : '.'} ${o.hint}` : o.label}
              tabIndex={i === index ? 0 : -1}
              onPress={() => onChange(o.value)}
              ring="inner"
              onKeyDown={(e: { nativeEvent: { key: string }; preventDefault?: () => void }) => {
                const k = e.nativeEvent.key;
                if (k === 'ArrowDown' || k === 'ArrowRight') {
                  e.preventDefault?.();
                  move(1);
                } else if (k === 'ArrowUp' || k === 'ArrowLeft') {
                  e.preventDefault?.();
                  move(-1);
                }
              }}
              style={({ hovered }) => ({
                flexDirection: 'row',
                alignItems: 'center',
                gap: space[3],
                paddingHorizontal: space[3],
                paddingVertical: space[2],
                minHeight: 44,
                borderTopWidth: i === 0 ? 0 : 1,
                borderTopColor: t.c.line,
                backgroundColor: selected ? t.c.fill : hovered ? t.c.surface : 'transparent',
              })}
            >
              <View
                aria-hidden
                style={{
                  width: 18,
                  height: 18,
                  borderRadius: 9,
                  borderWidth: selected ? 5 : 1.5,
                  borderColor: selected ? t.c.ink : t.c.controlLine,
                  backgroundColor: t.c.raised,
                }}
              />
              <View style={{ flex: 1 }}>
                <Text variant="body" weight={selected ? '600' : '400'} autoDirection>
                  {o.label}
                </Text>
                {o.hint ? (
                  <Text variant="footnote" tone={selected ? 'mutedOnFill' : 'muted'}>
                    {o.hint}
                  </Text>
                ) : null}
              </View>
            </Press>
          );
        })}
      </View>
      {error ? (
        <Text variant="footnote" tone="danger" role="alert">
          {error}
        </Text>
      ) : null}
    </View>
  );
}
