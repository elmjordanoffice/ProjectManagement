import { useRef, useState, type ComponentRef } from 'react';
import { TextInput, View } from 'react-native';
import { corners } from '@almodeer/tokens';
import { formatNumber, interpolate, paperWords } from '@almodeer/i18n';
import { Icon } from '../../ui/Icon';
import { CaretDownIcon, CaretUpIcon, MagnifyingGlassIcon, XIcon } from '../../ui/icons';
import { domProps, web } from '../../ui/web';
import { edge } from '../edge';
import { useLook } from '../look';
import { Target } from '../Target';
import { Words } from '../Words';

export interface FindFieldProps {
  /** "Find in the contract". */
  label: string;
  value: string;
  onChange: (words: string) => void;
  /** How many places the words stand in, and which of them the reader is at, from 1. */
  found: number;
  at: number;
  onMove: (by: 1 | -1) => void;
  onClear: () => void;
  /** Where it only came for this: it goes again. */
  onClose?: (() => void) | undefined;
  focused?: boolean;
}

/** Finds words in the paper that is open. It marks every place and leaves the rest of the paper where it is. */
export function FindField({ label, value, onChange, found, at, onMove, onClear, onClose, focused = false }: FindFieldProps) {
  const { c, dir, rtl, letters, locale, focusRing, layout, scale, touch } = useLook();
  const w = paperWords(locale).find;
  const [on, setOn] = useState(false);
  const input = useRef<ComponentRef<typeof TextInput>>(null);
  const phone = layout === 'phone';
  const looking = value.trim() !== '';
  const small = (icon: typeof CaretUpIcon, said: string, onPress: () => void, off = false) => (
    <Target to={{ onPress }} off={off} aria-label={said} style={({ hovered }) => ({ width: phone ? 44 : 32, height: phone || touch ? 44 : 36, alignItems: 'center', justifyContent: 'center', borderRadius: corners.field, backgroundColor: hovered && !off ? c.hover : undefined })}>
      <Icon icon={icon} weight="bold" size={14} color={off ? c.planned : c.ink} />
    </Target>
  );
  return (
    <View
      {...domProps({ role: 'search' })}
      style={[
        { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: phone ? 0 : 2, paddingStart: 14, paddingEnd: !looking && !onClose ? 14 : phone ? 0 : 6, borderRadius: corners.field, backgroundColor: c.field },
        phone ? { alignSelf: 'stretch' } : { width: layout === 'tablet' ? 190 : 260 * Math.min(scale, 1.2), flexShrink: 1 },
        on ? edge(c.focus, focusRing) : edge(c.control),
      ]}
    >
      <Icon icon={MagnifyingGlassIcon} size={18} color={c.ink} />
      <TextInput
        ref={input}
        value={value}
        autoFocus={focused}
        onChangeText={onChange}
        onSubmitEditing={() => found && onMove(1)}
        submitBehavior="submit"
        onKeyPress={(e) => {
          if (e.nativeEvent.key !== 'Escape') return;
          if (looking) onClear();
          else onClose?.();
        }}
        onFocus={() => setOn(true)}
        onBlur={() => setOn(false)}
        placeholder={layout === 'tablet' || scale > 1.4 ? w.short : label}
        placeholderTextColor={c.mute}
        selectionColor={c.focus}
        inputMode="search"
        aria-label={label}
        {...domProps({ dir: 'auto' })}
        style={[letters('body'), { flex: 1, minWidth: 0, marginStart: 8, minHeight: 44, paddingVertical: 0, color: c.ink, textAlign: rtl ? 'right' : 'left', writingDirection: dir }, web({ outlineStyle: 'none' })]}
      />
      {looking ? (
        <>
          <View aria-live="polite">
            <Words as="note" tone="mute" piece figures>
              {found ? interpolate(w.of, { at: formatNumber(locale, at), count: formatNumber(locale, found) }) : w.none}
            </Words>
          </View>
          {small(CaretUpIcon, w.before, () => onMove(-1), !found)}
          {small(CaretDownIcon, w.next, () => onMove(1), !found)}
        </>
      ) : null}
      {onClose ? small(XIcon, w.close, onClose) : null}
    </View>
  );
}
