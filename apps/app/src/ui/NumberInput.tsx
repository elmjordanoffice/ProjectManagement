import { useEffect, useRef, useState } from 'react';
import { TextInput } from 'react-native';
import { radius } from '@almodeer/tokens';
import { familyFor, useTheme } from '../theme/ThemeProvider';
import { domProps } from './web';

/** Arabic-Indic and Persian digits typed on an Arabic keyboard, read as the Western digits the app shows. */
function westernDigits(text: string): string {
  return text.replace(/[٠-٩۰-۹]/g, (d) => String((d.charCodeAt(0) & 0xf) % 10));
}

/**
 * A whole number typed on the number keyboard (UX-54), such as a duration in days or a percent. It
 * keeps what is typed until the field is left or Enter is pressed, then gives the number, held
 * between `min` and `max`; anything else puts back the number it had.
 */
export function NumberInput({
  label,
  value,
  onCommit,
  min = 0,
  max,
  width = 64,
}: {
  label: string;
  value: number;
  onCommit: (value: number) => void;
  min?: number;
  max?: number;
  width?: number;
}) {
  const t = useTheme();
  const [text, setText] = useState(String(value));
  const focused = useRef(false);
  useEffect(() => {
    if (!focused.current) setText(String(value));
  }, [value]);
  const commit = () => {
    const n = Number.parseInt(westernDigits(text), 10);
    if (Number.isNaN(n)) {
      setText(String(value));
      return;
    }
    const held = Math.max(min, max === undefined ? n : Math.min(max, n));
    setText(String(held));
    if (held !== value) onCommit(held);
  };
  const body = t.text('body');
  return (
    <TextInput
      value={text}
      onChangeText={(s) => setText(westernDigits(s).replace(/[^0-9]/g, ''))}
      keyboardType="number-pad"
      inputMode="numeric"
      aria-label={label}
      selectTextOnFocus
      onFocus={() => {
        focused.current = true;
      }}
      onBlur={() => {
        focused.current = false;
        commit();
      }}
      onSubmitEditing={commit}
      {...domProps({ dir: 'ltr' })}
      style={{
        width,
        minHeight: t.touch ? 44 : 32,
        paddingHorizontal: 6,
        textAlign: 'center',
        borderWidth: 1,
        borderColor: t.c.controlLine,
        borderRadius: radius.s,
        backgroundColor: t.c.raised,
        color: t.c.ink,
        fontSize: body.fontSize,
        fontFamily: familyFor(t.locale, '600'),
        fontWeight: '600',
        fontVariant: ['tabular-nums'],
      }}
    />
  );
}
