import { useState, type ComponentRef, type RefObject } from 'react';
import { TextInput, View } from 'react-native';
import { corners } from '@almodeer/tokens';
import { Icon } from '../../ui/Icon';
import { MagnifyingGlassIcon, XIcon } from '../../ui/icons';
import { domProps, web } from '../../ui/web';
import { edge } from '../edge';
import { useLook } from '../look';
import { Target } from '../Target';

export interface FindBoxProps {
  ref: RefObject<ComponentRef<typeof TextInput> | null>;
  words: {
    /** What a screen reader hears of it. */
    label: string;
    hint: string;
    /** The hint where the letters are large. */
    short: string;
    clear: string;
  };
  value: string;
  onChange: (words: string) => void;
  /** The keyboard, or a press elsewhere, has left the field. */
  onLeave: () => void;
}

/** Finds something on a page as its words are typed. */
export function FindBox({ ref: input, words: w, value, onChange, onLeave }: FindBoxProps) {
  const { c, dir, rtl, focusRing, layout, letters, scale } = useLook();
  const [on, setOn] = useState(false);
  const phone = layout === 'phone';
  return (
    <View
      {...domProps({ role: 'search' })}
      style={[{ flex: 1, minWidth: 220, maxWidth: phone || scale >= 1.5 ? undefined : 420, minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 10, paddingStart: 14, paddingEnd: value ? 2 : 14, borderRadius: corners.field, backgroundColor: c.raised }, on ? edge(c.focus, focusRing) : edge(c.control)]}
    >
      <Icon icon={MagnifyingGlassIcon} size={18} color={c.ink} />
      <TextInput
        ref={input}
        value={value}
        onChangeText={onChange}
        inputMode="search"
        enterKeyHint="search"
        autoCorrect={false}
        aria-label={w.label}
        placeholder={scale >= 1.4 ? w.short : w.hint}
        placeholderTextColor={c.mute}
        onFocus={() => setOn(true)}
        onBlur={() => {
          setOn(false);
          onLeave();
        }}
        onKeyPress={(e) => e.nativeEvent.key === 'Escape' && onChange('')}
        {...domProps({ dir: value ? 'auto' : dir })}
        style={[letters('body'), { flex: 1, minWidth: 0, color: c.ink, paddingVertical: 10, textAlign: rtl ? 'right' : 'left' }, web({ outlineStyle: 'none' })]}
      />
      {value ? (
        <Target to={{ onPress: () => (onChange(''), input.current?.focus()) }} aria-label={w.clear} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: corners.field }}>
          <Icon icon={XIcon} weight="bold" size={14} color={c.ink} />
        </Target>
      ) : null}
    </View>
  );
}
