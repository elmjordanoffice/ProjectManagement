import { useRef, useState, type ComponentRef } from 'react';
import { TextInput, View } from 'react-native';
import { corner, corners } from '@almodeer/tokens';
import { Icon } from '../../ui/Icon';
import { ArrowUpIcon } from '../../ui/icons';
import { isWeb, web } from '../../ui/web';
import { edge } from '../edge';
import { useLook } from '../look';
import { Target } from '../Target';
import { useAskedField } from './asking';

/** One field for a question. Its arrow is quiet until something is written. */
export function AskField({ label, ask, onAsk }: { label: string; ask: string; onAsk: (question: string) => void }) {
  const { c, letters, rtl, focusRing, keyboard } = useLook();
  const [words, setWords] = useState('');
  const [on, setOn] = useState(false);
  const field = useRef<ComponentRef<typeof TextInput>>(null);
  useAskedField(field);
  const ready = words.trim().length > 0;
  const send = () => {
    if (!ready) return;
    onAsk(words.trim());
    setWords('');
  };
  return (
    <View
      style={[
        { flexDirection: 'row', alignItems: 'flex-end', minHeight: 52, paddingVertical: 4, paddingStart: 14, paddingEnd: 4, borderRadius: corners.field, ...corner, backgroundColor: c.field },
        on ? edge(keyboard ? c.focus : c.ink, focusRing) : edge(c.control),
      ]}
    >
      <TextInput
        ref={field}
        value={words}
        onChangeText={setWords}
        onFocus={() => setOn(true)}
        onBlur={() => setOn(false)}
        multiline
        submitBehavior="submit"
        onSubmitEditing={send}
        aria-label={label}
        placeholder={label}
        placeholderTextColor={c.mute}
        maxLength={500}
        onKeyPress={(e) => {
          const { key, shiftKey, isComposing } = e.nativeEvent as unknown as { key: string; shiftKey?: boolean; isComposing?: boolean };
          // Enter asks; with Shift it starts a new line. The apps have `submitBehavior` for it.
          if (!isWeb || key !== 'Enter' || shiftKey || isComposing) return;
          (e as unknown as { preventDefault: () => void }).preventDefault();
          send();
        }}
        {...(isWeb ? ({ rows: 1 } as object) : null)}
        style={[
          letters('body'),
          { flex: 1, minWidth: 0, maxHeight: letters('body').lineHeight * 6, paddingVertical: 10, paddingHorizontal: 0, color: c.ink, textAlign: rtl ? 'right' : 'left', textAlignVertical: 'center' },
          web({ outlineStyle: 'none', resize: 'none', fieldSizing: 'content' }),
        ]}
      />
      <Target to={{ onPress: send }} off={!ready} aria-label={ask} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: corners.field - 4, backgroundColor: ready ? c.accent : c.fill }}>
        <Icon icon={ArrowUpIcon} weight="bold" size={18} color={ready ? c.onAccent : c.mute} />
      </Target>
    </View>
  );
}
