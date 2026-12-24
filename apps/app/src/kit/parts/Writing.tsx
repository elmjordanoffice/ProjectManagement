import { useId, useImperativeHandle, useRef, useState, type ComponentRef, type ReactNode, type Ref } from 'react';
import { TextInput, View, type TextInputKeyPressEvent } from 'react-native';
import { textDirection } from '@almodeer/i18n';
import { corner, corners } from '@almodeer/tokens';
import { domProps, isWeb, web } from '../../ui/web';
import { edge } from '../edge';
import { useLook } from '../look';
import { Target } from '../Target';
import { Words } from '../Words';

/** Something a word can be finished with: a person after "@", a record after "#". */
export interface Offer {
  id: string;
  words: string;
  note?: string | null;
  /** Before its words: a face, a stone. */
  mark?: ReactNode;
}

export interface WritingProps {
  label: string;
  /** The label stands over it already, so it isn't said again where the words go. */
  labelled?: boolean;
  value: string;
  onChange: (value: string) => void;
  /** Where the next letter goes, each time that moves: what the page offers depends on the word there. */
  onCaret: (caret: number) => void;
  /** Left out, Enter starts a new line: a panel's own button saves it. */
  onSend?: () => void;
  /** At its end: a paperclip, an arrow. */
  end?: ReactNode;
  focused?: boolean;
  /** What the word at the caret can be finished with. `at` is where that word starts, by which a list that was closed stays closed. */
  offers?: { at: number; label: string; of: readonly Offer[] } | null;
  /** Puts one in the words' place: what they are then, and where the caret goes. */
  onPick?: (id: string) => { value: string; caret: number };
  /** Escape, with nothing offered. True where it did something. */
  onEscape?: () => boolean;
  /** Under it: a line about what is written. */
  note?: ReactNode;
  ref?: Ref<{ focus: () => void }>;
}

/**
 * Somewhere to write to somebody. Enter sends, where it can; with Shift it starts a new line. Where the word at the caret can be
 * finished for the writer the ways stand over it: the arrows move through them, Enter or Tab takes one, Escape closes them.
 */
export function Writing({ label, labelled = false, value, onChange, onCaret, onSend, end, focused = false, offers, onPick, onEscape, note, ref }: WritingProps) {
  const { c, dir, letters, rtl, lift, focusRing, keyboard } = useLook();
  const [on, setOn] = useState(false);
  // Where the caret goes after something is put in, for the one render that places it there.
  const [placed, setPlaced] = useState<{ start: number; end: number } | undefined>(undefined);
  const [active, setActive] = useState(0);
  // The word whose list was closed, by a pick or by Escape; it stays closed until that word is gone.
  const [closedAt, setClosedAt] = useState<number | null>(null);
  const input = useRef<ComponentRef<typeof TextInput>>(null);
  useImperativeHandle(ref, () => ({ focus: () => input.current?.focus() }), []);
  const list = useId();
  const of = offers?.of ?? [];
  const open = on && !!offers && of.length > 0 && closedAt !== offers.at;
  const at = Math.min(active, Math.max(0, of.length - 1));

  const pick = (id: string) => {
    if (!offers || !onPick) return;
    const next = onPick(id);
    onChange(next.value);
    onCaret(next.caret);
    setPlaced({ start: next.caret, end: next.caret });
    setClosedAt(offers.at);
    setActive(0);
  };

  const press = (e: TextInputKeyPressEvent) => {
    const { key, shiftKey, isComposing } = e.nativeEvent as unknown as { key: string; shiftKey?: boolean; isComposing?: boolean };
    const stop = () => {
      const event = e as unknown as { preventDefault?: () => void; stopPropagation?: () => void };
      event.preventDefault?.();
      event.stopPropagation?.();
    };
    if (open && (key === 'ArrowDown' || key === 'ArrowUp')) {
      stop();
      setActive((at + (key === 'ArrowDown' ? 1 : of.length - 1)) % of.length);
    } else if (open && (key === 'Enter' || key === 'Tab')) {
      stop();
      pick(of[at]!.id);
    } else if (open && key === 'Escape') {
      stop();
      setClosedAt(offers!.at);
    } else if (key === 'Escape' && onEscape?.()) {
      stop();
    } else if (isWeb && onSend && key === 'Enter' && !shiftKey && !isComposing) {
      stop();
      onSend();
    }
  };

  const ltr = value === '' ? !rtl : textDirection(value, dir) === 'ltr';
  return (
    <View style={{ zIndex: open ? 5 : undefined }}>
      {open ? (
        <View
          {...domProps({ id: list, role: 'listbox' })}
          aria-label={offers!.label}
          style={{ position: 'absolute', bottom: '100%', marginBottom: 6, start: 0, end: 0, borderRadius: corners.field, backgroundColor: c.raised, overflow: 'hidden', boxShadow: `${edge(c.control).boxShadow as string}, ${lift}`, zIndex: 5 }}
        >
          {of.map((o, i) => (
            <Target
              key={o.id}
              {...domProps({ id: `${list}-${i}`, 'aria-selected': i === at })}
              role="option"
              tabIndex={-1}
              to={{ onPress: () => pick(o.id) }}
              // The press keeps the keyboard in the field.
              {...(isWeb ? ({ onMouseDown: (e: { preventDefault: () => void }) => e.preventDefault() } as object) : null)}
              style={({ hovered }) => ({ flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 48, paddingHorizontal: 12, backgroundColor: i === at || hovered ? c.hover : undefined })}
            >
              {o.mark}
              <View style={{ flex: 1, minWidth: 0 }}>
                <Words as="note" weight="600" record>
                  {o.words}
                </Words>
                {o.note ? (
                  <Words as="small" tone="mute" record={1}>
                    {o.note}
                  </Words>
                ) : null}
              </View>
            </Target>
          ))}
        </View>
      ) : null}
      <View
        style={[
          { flexDirection: 'row', alignItems: 'flex-end', minHeight: 52, paddingVertical: 4, paddingStart: 14, paddingEnd: end ? 4 : 14, borderRadius: corners.field, ...corner, backgroundColor: c.field },
          on ? edge(keyboard ? c.focus : c.ink, focusRing) : edge(c.control),
        ]}
      >
        <TextInput
          ref={input}
          value={value}
          onChangeText={(text) => {
            onChange(text);
            if (closedAt !== null && text[closedAt] !== value[closedAt]) setClosedAt(null);
          }}
          selection={placed}
          onSelectionChange={(e) => {
            onCaret(e.nativeEvent.selection.end);
            setPlaced(undefined);
          }}
          onFocus={() => setOn(true)}
          onBlur={() => setOn(false)}
          onKeyPress={press}
          autoFocus={focused}
          multiline
          submitBehavior={onSend ? 'submit' : 'newline'}
          enterKeyHint={onSend ? 'send' : 'enter'}
          onSubmitEditing={isWeb ? undefined : onSend}
          placeholder={labelled ? undefined : label}
          placeholderTextColor={c.mute}
          selectionColor={c.focus}
          aria-label={label}
          role="combobox"
          aria-expanded={open}
          {...domProps({ 'aria-controls': open ? list : undefined, 'aria-activedescendant': open ? `${list}-${at}` : undefined, 'aria-autocomplete': 'list', dir: ltr ? 'ltr' : 'rtl' })}
          {...(isWeb ? ({ rows: 1 } as object) : null)}
          style={[
            letters('body'),
            { flex: 1, minWidth: 0, maxHeight: letters('body').lineHeight * 6, paddingVertical: 10, paddingHorizontal: 0, color: c.ink, textAlign: rtl ? 'right' : 'left', writingDirection: ltr ? 'ltr' : 'rtl', textAlignVertical: 'center' },
            web({ outlineStyle: 'none', resize: 'none', fieldSizing: 'content' }),
          ]}
        />
        {end}
      </View>
      {note}
    </View>
  );
}
