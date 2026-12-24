import { useId, useMemo, useState, type ReactNode } from 'react';
import { TextInput, View, type TextInputKeyPressEvent } from 'react-native';
import { mentionMatches, mentionQuery, mentionRuns } from '@almodeer/domain';
import { corner, corners } from '@almodeer/tokens';
import { edge } from '../kit/edge';
import { useLook } from '../kit/look';
import { Target } from '../kit/Target';
import { Words } from '../kit/Words';
import { domProps, isWeb, web } from '../ui/web';
import { FaceOf } from './parts';
import { useTaskPage } from './useTask';
import { sideOf } from './view';

/**
 * Somewhere to write that offers the people on the project when "@" starts a word: the arrows move through them, Enter
 * or Tab puts the name in, Escape closes the list. Enter sends; with Shift it starts a new line.
 */
export function MentionInput({ label, value, onChange, onSend, end, focused = false }: { label: string; value: string; onChange: (value: string) => void; onSend: () => void; /** At its end: a paperclip, an arrow. */ end?: ReactNode; focused?: boolean }) {
  const { c, letters, rtl, lift, focusRing, keyboard } = useLook();
  const { w, snapshot } = useTaskPage();
  const [on, setOn] = useState(false);
  const [caret, setCaret] = useState(value.length);
  // Where the caret goes after a name is put in, for the one render that places it there.
  const [placed, setPlaced] = useState<{ start: number; end: number } | undefined>(undefined);
  const [active, setActive] = useState(0);
  // The "@" whose list was closed, by a pick or by Escape; it stays closed until that "@" is gone.
  const [closedAt, setClosedAt] = useState<number | null>(null);
  const list = useId();
  const query = mentionQuery(value, caret);
  const matches = useMemo(() => (query ? mentionMatches(snapshot.people, query.query) : []), [query, snapshot.people]);
  const open = on && !!query && matches.length > 0 && closedAt !== query.start;
  const naming = open || mentionRuns(value, snapshot.people).some((run) => run.personId);
  const at = Math.min(active, Math.max(0, matches.length - 1));

  const pick = (person: { name: string }) => {
    if (!query) return;
    // What was typed after "@" is replaced; the text after the caret is kept once.
    const after = value.slice(query.start + 1 + query.query.length).replace(/^ /, '');
    const caretAt = query.start + person.name.length + 2;
    onChange(`${value.slice(0, query.start)}@${person.name} ${after}`);
    setCaret(caretAt);
    setPlaced({ start: caretAt, end: caretAt });
    setClosedAt(query.start);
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
      setActive((at + (key === 'ArrowDown' ? 1 : matches.length - 1)) % matches.length);
    } else if (open && (key === 'Enter' || key === 'Tab')) {
      stop();
      pick(matches[at]!);
    } else if (open && key === 'Escape') {
      stop();
      setClosedAt(query!.start);
    } else if (isWeb && key === 'Enter' && !shiftKey && !isComposing) {
      stop();
      onSend();
    }
  };

  const names = open ? (
    <View
      {...domProps({ id: list, role: 'listbox' })}
      aria-label={w.said.names}
      style={{ position: 'absolute', bottom: '100%', marginBottom: 6, start: 0, end: 0, borderRadius: corners.field, backgroundColor: c.raised, overflow: 'hidden', boxShadow: `${edge(c.control).boxShadow as string}, ${lift}`, zIndex: 5 }}
    >
      {matches.map((p, i) => (
        <Target
          key={p.id}
          {...domProps({ id: `${list}-${i}`, 'aria-selected': i === at })}
          role="option"
          tabIndex={-1}
          to={{ onPress: () => pick(p) }}
          // The press keeps the keyboard in the field.
          {...(isWeb ? ({ onMouseDown: (e: { preventDefault: () => void }) => e.preventDefault() } as object) : null)}
          style={({ hovered }) => ({ flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 48, paddingHorizontal: 12, backgroundColor: i === at || hovered ? c.hover : undefined })}
        >
          <FaceOf name={p.name} side={sideOf(p, snapshot.myPersonId)} />
          <View style={{ flex: 1, minWidth: 0 }}>
            <Words as="note" weight="600" record>
              {p.name}
            </Words>
            {p.roleTitle ? (
              <Words as="small" tone="mute" record={1}>
                {p.roleTitle}
              </Words>
            ) : null}
          </View>
        </Target>
      ))}
    </View>
  ) : null;

  return (
    <View style={{ zIndex: open ? 5 : undefined }}>
      {names}
      <View
        style={[
          { flexDirection: 'row', alignItems: 'flex-end', minHeight: 52, paddingVertical: 4, paddingStart: 14, paddingEnd: end ? 4 : 14, borderRadius: corners.field, ...corner, backgroundColor: c.field },
          on ? edge(keyboard ? c.focus : c.ink, focusRing) : edge(c.control),
        ]}
      >
        <TextInput
          value={value}
          onChangeText={(text) => {
            onChange(text);
            if (closedAt !== null && text[closedAt] !== '@') setClosedAt(null);
          }}
          selection={placed}
          onSelectionChange={(e) => {
            setCaret(e.nativeEvent.selection.end);
            setPlaced(undefined);
          }}
          onFocus={() => setOn(true)}
          onBlur={() => setOn(false)}
          onKeyPress={press}
          autoFocus={focused}
          multiline
          submitBehavior="submit"
          enterKeyHint="send"
          onSubmitEditing={isWeb ? undefined : onSend}
          placeholder={label}
          placeholderTextColor={c.mute}
          selectionColor={c.focus}
          maxLength={5000}
          aria-label={label}
          role="combobox"
          aria-expanded={open}
          {...domProps({ 'aria-controls': open ? list : undefined, 'aria-activedescendant': open ? `${list}-${at}` : undefined, 'aria-autocomplete': 'list' })}
          {...(isWeb ? ({ rows: 1 } as object) : null)}
          style={[
            letters('body'),
            { flex: 1, minWidth: 0, maxHeight: letters('body').lineHeight * 6, paddingVertical: 10, paddingHorizontal: 0, color: c.ink, textAlign: rtl ? 'right' : 'left', textAlignVertical: 'center' },
            web({ outlineStyle: 'none', resize: 'none', fieldSizing: 'content' }),
          ]}
        />
        {end}
      </View>
      {naming ? (
        <Words as="small" tone="mute" style={{ marginTop: 6 }}>
          {w.said.namesNote}
        </Words>
      ) : null}
    </View>
  );
}
