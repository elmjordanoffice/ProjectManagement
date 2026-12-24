import { useEffect, useLayoutEffect, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { Platform, StyleSheet, Text, TextInput, View, type TextStyle } from 'react-native';
import { type StyleName, type StyleWeight } from '@almodeer/tokens';
import { domProps, web } from '../../ui/web';
import { afterPress } from '../afterPress';
import { useLook } from '../look';
import { usePlace } from '../parts/landing';
import { Words } from '../Words';

/** Some of the words to be marked as the line is gone to: a number to put right. */
export interface TypedAsk {
  words: string;
  /** Another each time it is asked for. */
  turn: number;
}

export interface TypedProps {
  /** The line, for someone who can't see where it stands: "Objectives, line 2". */
  label: string;
  value: string;
  onChange: (words: string) => void;
  /** Said where nothing is written yet. */
  placeholder?: string;
  as?: StyleName;
  weight?: StyleWeight;
  /** What this line is set in beside its style. */
  style?: Pick<TextStyle, 'fontSize' | 'lineHeight' | 'letterSpacing'>;
  most: number;
  /** The key that the keyboard finds it by. */
  landing: string;
  /** Enter ends a line of a list and starts the next with what stood after the letter it was pressed at. Where nothing is said it breaks the line. */
  onEnter?: (before: string, after: string) => void;
  /** Backspace in a line with nothing in it. */
  onEmptied?: () => void;
  onLeave?: () => void;
  ask?: TypedAsk | null;
  /** Some of its words that are still open: they stand on a line of ink until someone types here. */
  marked?: string | readonly string[] | null;
}

const isWeb = Platform.OS === 'web';

/** Words that a person or Deputy wrote, set as every other line is, with some of them on a line of ink: what is still to be settled in them. */
export function OnInk({ words, of }: { words: string; of?: string | readonly string[] | null | undefined }): ReactNode {
  const { c } = useLook();
  const [first, ...others] = (typeof of === 'string' ? [of] : (of ?? [])).filter((one) => one && words.includes(one)).sort((a, b) => words.indexOf(a) - words.indexOf(b));
  if (!first) return <Words>{words}</Words>;
  const from = words.indexOf(first);
  return (
    <>
      <Words>{words.slice(0, from)}</Words>
      {/* A browser finds the place of it by these. */}
      <Text {...(isWeb ? { dataSet: { ink: first } } : null)} style={[{ textDecorationLine: 'underline', textDecorationColor: c.ink }, web({ textDecorationThickness: '1.5px', textUnderlineOffset: '0.28em' })]}>
        <Words>{first}</Words>
      </Text>
      <OnInk words={words.slice(from + first.length)} of={others} />
    </>
  );
}

/**
 * Words of a sheet that are typed over where they stand. Until someone writes in them they are the sheet's own words, set as
 * its reader gets them; the place to write lies over them, as tall as they are, and grows with what is typed.
 */
export function Typed({ label, value, onChange, placeholder, as = 'body', weight = '400', style, most, landing, onEnter, onEmptied, onLeave, ask, marked }: TypedProps) {
  const { c, dir, letters, locale, focusRing, rtl } = useLook();
  const [on, setOn] = useState(false);
  // Left by a press on something under it, it is as tall as it was until the press has landed there.
  const [stays, setStays] = useState(false);
  const open = on || stays;
  const [over, setOver] = useState(false);
  const [at, setAt] = useState({ start: 0, end: 0 });
  const node = usePlace<ComponentRef<typeof View>>(landing);
  const set = [letters(as, { weight, script: locale }), { color: c.ink, textAlign: rtl ? ('right' as const) : ('left' as const), writingDirection: dir }, style];
  // What the press did may have changed the list by then, or taken this line out of it.
  const leave = useRef(onLeave);
  useLayoutEffect(() => {
    leave.current = onLeave;
    return () => void (leave.current = undefined);
  });
  // Only when it is asked for: what is typed after that is the person's.
  const asked = useRef(0);
  useEffect(() => {
    if (!ask || asked.current === ask.turn) return;
    asked.current = ask.turn;
    const input = node.current as unknown as (HTMLTextAreaElement & ComponentRef<typeof TextInput>) | null;
    const from = value.indexOf(ask.words);
    input?.focus();
    if (isWeb && from >= 0) input?.setSelectionRange(from, from + ask.words.length);
  }, [ask, node, value]);
  return (
    <View
      onPointerEnter={() => setOver(true)}
      onPointerLeave={() => setOver(false)}
      style={[{ borderRadius: 4 }, on ? { backgroundColor: c.raised, boxShadow: `0 0 0 4px ${c.raised}, 0 0 0 ${4 + focusRing}px ${c.focus}`, zIndex: 3 } : over ? { backgroundColor: c.hover, boxShadow: `0 0 0 4px ${c.hover}` } : null]}
    >
      {open ? (
        // The height of what is typed, letter for letter: a space at its end, a line just begun.
        <Text aria-hidden style={[set, { opacity: 0 }, web({ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' })]}>
          {`${value}\u200B`}
        </Text>
      ) : (
        <Words as={as} weight={weight} balance={false} hidden tone={value ? 'ink' : 'mute'} style={style}>
          {value ? <OnInk words={value} of={marked} /> : (placeholder ?? '\u200B')}
        </Words>
      )}
      <TextInput
        ref={node as never}
        value={value}
        multiline
        maxLength={most}
        onChangeText={(words) => onChange(onEnter ? words.replace(/\s*\n\s*/g, ' ') : words)}
        onFocus={() => setOn(true)}
        onBlur={() => {
          setOn(false);
          setStays(true);
          afterPress(() => {
            setStays(false);
            leave.current?.();
          });
        }}
        onSelectionChange={(e) => setAt(e.nativeEvent.selection)}
        onKeyPress={(e) => {
          const { key } = e.nativeEvent;
          if (key === 'Enter' && onEnter) {
            e.preventDefault();
            onEnter(value.slice(0, at.start).trimEnd(), value.slice(at.end).trimStart());
          } else if (key === 'Backspace' && !value && onEmptied) {
            e.preventDefault();
            onEmptied();
          }
        }}
        submitBehavior={onEnter ? 'submit' : 'newline'}
        placeholder={open ? placeholder : undefined}
        placeholderTextColor={c.mute}
        selectionColor={c.focus}
        aria-label={label}
        {...domProps({ dir, lang: locale })}
        style={[StyleSheet.absoluteFill, set, { padding: 0, opacity: open ? 1 : 0, textAlignVertical: 'top' }, web({ outlineStyle: 'none', resize: 'none', overflow: 'hidden', borderWidth: 0, backgroundColor: 'transparent', overflowWrap: 'anywhere' })]}
      />
    </View>
  );
}
