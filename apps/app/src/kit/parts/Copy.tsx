import { useEffect, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { TextInput, View } from 'react-native';
import { copyWords, textDirection } from '@almodeer/i18n';
import { corners } from '@almodeer/tokens';
import { copied } from '../../lib/copied';
import { domProps, isWeb, web } from '../../ui/web';
import { edge } from '../edge';
import { useLook } from '../look';
import { Words } from '../Words';
import type { ByHandProps, Copying } from './contract';
import { useTell } from './tell';

/** The lines of it that show; the rest is scrolled to. */
const LINES = 4;

/** Words the browser wouldn't copy: here they are, chosen, so that the keys or a finger held on them copies them all. */
export function ByHand({ words, says, link = false }: ByHandProps) {
  const { c, dir, rtl, focusRing, letters, locale } = useLook();
  const field = useRef<ComponentRef<typeof TextInput>>(null);
  const [on, setOn] = useState(false);
  const label = says ?? copyWords(locale).byHand[link ? 'link' : 'words'];
  const text = letters('note');
  const way = textDirection(words, dir);
  useEffect(() => {
    // The keyboard is on it, so its label is read, and Copy works at once.
    field.current?.focus();
    if (isWeb) (field.current as unknown as HTMLTextAreaElement | null)?.select();
  }, []);
  return (
    <View style={{ alignSelf: 'stretch', gap: 6 }}>
      <View aria-hidden>
        <Words as="note" weight="600">
          {label}
        </Words>
      </View>
      <View style={[{ borderRadius: corners.field, backgroundColor: c.field }, on ? edge(c.focus, focusRing) : edge(c.control)]}>
        <TextInput
          ref={field}
          readOnly
          multiline
          selectTextOnFocus
          value={words}
          aria-label={label}
          rows={words.length > 40 || words.includes('\n') ? 2 : 1}
          selectionColor={c.focus}
          onFocus={() => setOn(true)}
          onBlur={() => setOn(false)}
          {...domProps({ dir: way })}
          style={[
            text,
            { color: c.ink, paddingHorizontal: 14, paddingVertical: 12, minHeight: 48, maxHeight: text.lineHeight * LINES + 24, textAlign: rtl ? 'right' : 'left', writingDirection: way },
            web({ outlineStyle: 'none', resize: 'none', fieldSizing: 'content', overflowWrap: 'anywhere' }),
          ]}
        />
      </View>
    </View>
  );
}

/** Copies from a press. What couldn't be copied stands in `byHand`, for the page to show beside the button. */
export function useCopy(link = false): Copying {
  const tell = useTell();
  const [left, setLeft] = useState<string | null>(null);
  const byHand: ReactNode = left === null ? null : <ByHand words={left} link={link} />;
  return {
    byHand,
    copy: async (words, said) => {
      // Nothing is waited for before this: a browser copies only in the press itself.
      const done = copied(words);
      setLeft(null);
      const ok = await done;
      if (ok) {
        if (said) tell(said);
      } else setLeft(await words);
      return ok;
    },
  };
}
