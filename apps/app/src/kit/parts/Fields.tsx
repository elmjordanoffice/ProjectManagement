import { useContext, useEffect, useId, useState, type ComponentRef } from 'react';
import { TextInput, View, type TextInputProps } from 'react-native';
import { isolate, partsWords, textDirection } from '@almodeer/i18n';
import { corners } from '@almodeer/tokens';
import { Icon } from '../../ui/Icon';
import { MagnifyingGlassIcon } from '../../ui/icons';
import { domProps, isWeb, web } from '../../ui/web';
import { pressIn } from '../../lib/fromPanel';
import { afterPress } from '../afterPress';
import { edge } from '../edge';
import { InPanel } from '../inPanel';
import { useLook } from '../look';
import { Words, type TextNode } from '../Words';
import { Second } from './Buttons';
import type { FieldProps, ReasonProps } from './contract';
import { usePlace } from './landing';
import { Warning } from './Warning';

const KINDS: Record<NonNullable<FieldProps['kind']>, TextInputProps> = {
  text: {},
  lines: { multiline: true },
  search: { inputMode: 'search', enterKeyHint: 'search', autoCorrect: false },
  number: { inputMode: 'decimal' },
  email: { inputMode: 'email', autoCapitalize: 'none', autoCorrect: false, autoComplete: 'email' },
  address: { inputMode: 'url', autoCapitalize: 'none', autoCorrect: false },
  password: { secureTextEntry: true, autoCapitalize: 'none', autoCorrect: false, autoComplete: 'current-password' },
};

/** Something to write in: its label over it, and under it help, or what is wrong and how to put it right. What was typed always stays. */
export function Field({ label, beside, value, onChange, onSubmit, kind = 'text', low = false, placeholder, end, unlabelled = false, focused = false, landing, onLeave, grows = false, typesOn = false, ...now }: FieldProps) {
  const { c, dir, rtl, focusRing, letters, scale } = useLook();
  const [on, setOn] = useState(false);
  // Left by a press on something below it, it keeps what stands under it until the press has landed there.
  const [stays, setStays] = useState<Pick<FieldProps, 'help' | 'error'> | null>(null);
  const { help, error } = stays ?? now;
  const input = usePlace<ComponentRef<typeof TextInput>>(landing);
  const panel = useContext(InPanel);
  const under = useId();
  const unit = typeof end === 'string' ? `${under}-unit` : null;
  // A figure and an address read from the left in both languages; other words by the language they are typed in.
  const ltr = kind === 'number' || kind === 'email' || kind === 'address' || kind === 'password' || (value !== '' && textDirection(value, dir) === 'ltr');
  const lines = kind === 'lines';
  const wraps = lines || grows;
  const text = letters('body');
  // Words that are already there are gone on with, as on a phone: a browser puts the caret before them. A figure is typed anew.
  const opens = !focused ? null : lines ? 'after' : kind === 'number' ? 'over' : null;
  useEffect(() => {
    if (!opens || !isWeb) return;
    const field = input.current as unknown as HTMLTextAreaElement | null;
    field?.setSelectionRange(opens === 'over' ? 0 : field.value.length, field.value.length);
  }, [opens]);
  return (
    <View style={{ alignSelf: 'stretch' }}>
      {unlabelled ? null : (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', columnGap: 8, marginBottom: 6 }}>
          {/* A press on the label goes to the field. A screen reader hears it as the field's own name. */}
          <View aria-hidden onStartShouldSetResponder={() => true} onResponderRelease={() => input.current?.focus()} style={{ maxWidth: '100%' }}>
            <Words as="note" weight="600">
              {label}
            </Words>
          </View>
          {beside}
        </View>
      )}
      <View
        style={[
          { flexDirection: 'row', alignItems: lines ? 'flex-start' : 'center', gap: 10, minHeight: 48, paddingHorizontal: 14, borderRadius: corners.field, backgroundColor: c.field },
          error && !on ? edge(c.late, 2) : on ? edge(c.focus, focusRing) : edge(c.control),
        ]}
      >
        {kind === 'search' ? <Icon icon={MagnifyingGlassIcon} size={20 * Math.min(scale, 1.6)} color={c.mute} /> : null}
        <TextInput
          ref={input}
          value={value}
          onChangeText={grows ? (words) => onChange(words.replace(/\s*\n\s*/g, ' ')) : onChange}
          onSubmitEditing={onSubmit && panel ? () => pressIn(panel, onSubmit) : onSubmit}
          submitBehavior={lines ? 'newline' : grows ? 'blurAndSubmit' : 'submit'}
          // By itself a browser takes the keyboard out of a field of one line a moment after Enter.
          blurOnSubmit={grows || (typesOn ? false : undefined)}
          multiline={grows}
          rows={grows ? 1 : undefined}
          enterKeyHint={!lines && onSubmit ? 'done' : undefined}
          autoFocus={focused}
          onFocus={() => setOn(true)}
          onBlur={() => {
            setOn(false);
            setStays({ help, error });
            afterPress(() => setStays(null));
            onLeave?.();
          }}
          placeholder={placeholder}
          placeholderTextColor={c.mute}
          selectionColor={c.focus}
          aria-label={label}
          accessibilityHint={[unit ? (end as string) : null, error ?? help].filter(Boolean).join('. ') || undefined}
          {...KINDS[kind]}
          numberOfLines={lines && low ? 1 : undefined}
          {...domProps({ 'aria-describedby': [unit, error || help ? under : null].filter(Boolean).join(' ') || undefined, 'aria-invalid': error ? true : undefined, dir: ltr ? 'ltr' : dir })}
          style={[
            text,
            { flex: 1, minWidth: 0, color: c.ink, paddingVertical: wraps ? 12 : 0, textAlign: rtl ? 'right' : 'left', writingDirection: ltr ? 'ltr' : dir, fontVariant: kind === 'number' ? ['tabular-nums'] : undefined },
            lines ? { minHeight: text.lineHeight * (low ? 1 : 3) + 24, textAlignVertical: 'top' } : { minHeight: 48 },
            web({ outlineStyle: 'none', resize: 'none', fieldSizing: wraps ? 'content' : undefined }),
          ]}
        />
        {unit ? (
          <Words tone="mute" id={unit}>
            {end}
          </Words>
        ) : (
          end
        )}
      </View>
      {error ? (
        <View role="alert" id={under} style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 6, marginTop: 6 }}>
          <Warning beside="small" size={16} />
          <Words as="small" tone="lateInk" style={{ flexShrink: 1 }}>
            {error}
          </Words>
        </View>
      ) : help ? (
        <Words as="small" tone="mute" id={under} style={{ marginTop: 6 }}>
          {help}
        </Words>
      ) : null}
    </View>
  );
}

/** What covers it, or why: one line to write in, under an answer that already holds without it. Once it is saved its words stand in its place. */
export function Reason({ kept, ...asking }: ReasonProps) {
  const place = useId();
  return kept ? <Kept label={asking.label} words={kept} place={place} /> : <Asking {...asking} place={place} />;
}

function Kept({ label, words, place }: { label: string; words: string; place: string }) {
  const node = usePlace<TextNode>(place);
  return (
    <Words landing ref={node}>
      <Words tone="mute">{`${label}: `}</Words>
      {isolate(words)}
    </Words>
  );
}

function Asking({ label, help, typed, onSave, saving = false, place }: Omit<ReasonProps, 'kept'> & { place: string }) {
  const { locale, scale, layout, letters } = useLook();
  const [own, setOwn] = useState('');
  const { written: words, write: setWords } = typed ?? { written: own, write: setOwn };
  // The keyboard may be in the field or on the button when the words are kept: either way it goes to them.
  const whole = usePlace<ComponentRef<typeof View>>(place, { leaves: true });
  const save = () => {
    if (words.trim() && !saving) onSave(words.trim());
  };
  const loose = layout === 'phone' || scale >= 1.6;
  return (
    <View ref={whole} style={loose ? { gap: 12 } : { flexDirection: 'row', alignItems: 'flex-start', gap: 12, maxWidth: 640 }}>
      <View style={loose ? null : { flex: 1, minWidth: 0 }}>
        <Field label={label} help={help} value={words} onChange={setWords} onSubmit={save} />
      </View>
      {/* Level with the field, whatever stands over it. */}
      <View style={loose ? null : { marginTop: letters('note').lineHeight + 8 }}>
        <Second onPress={save} waiting={saving}>
          {partsWords(locale).save}
        </Second>
      </View>
    </View>
  );
}
