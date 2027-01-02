import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { Text, TextInput, View } from 'react-native';
import { partsWords, type Locale } from '@almodeer/i18n';
import { corners } from '@almodeer/tokens';
import { Face } from '../../drawings/marks';
import { DeputyStone } from '../../ui/DeputyStone';
import { domProps, isWeb, web } from '../../ui/web';
import { edge } from '../edge';
import { useAskDeputy } from '../frame/asking';
import { useLook } from '../look';
import { Words } from '../Words';
import { Act, Acts, Go } from './Buttons';
import type { MessagePanelProps } from './contract';
import { useCopy } from './Copy';
import { Panel } from './Panel';
import { useTell } from './tell';

/** A second press this soon was meant for what stood there before. */
const TWICE = 600;

/**
 * A drafted message: to whom, and every word of it open to change, in the contract's language. The person sends it from
 * their own email and then says so here; the ways to open it again and to copy it stay, for the window that was closed
 * by mistake.
 */
export function MessagePanel({ open, onClose, back, to, address, subject, body, language, onChange, mailed = false, onMail, onSent, children }: MessagePanelProps) {
  const { locale } = useLook();
  const deputy = useAskDeputy();
  const w = partsWords(locale).message;
  const tell = useTell();
  const { copy, byHand } = useCopy();
  const since = useRef(0);
  const mail = () => {
    since.current = Date.now();
    if (onSent) tell(w.noteSent);
    onMail();
  };
  const sent = () => {
    if (Date.now() - since.current > TWICE) onSent?.();
  };
  return (
    <Panel
      open={open}
      onClose={onClose}
      title={w.title}
      // Deputy's mark is on what it drafted, and only for whoever has a Deputy.
      {...(back ? { back } : onSent && deputy ? { mark: <DeputyStone size={22} /> } : null)}
      foot={
        <>
          {byHand}
          <Acts>
            <Go onPress={mailed ? sent : mail}>{mailed ? w.sent : w.open}</Go>
            {mailed ? <Act onPress={mail}>{w.again}</Act> : null}
            <Act onPress={() => void copy(`${subject}\n\n${body}`, w.copied)}>{w.copy}</Act>
          </Acts>
          <Words as="small" tone="mute">
            {mailed ? w.noteSent : w.note}
          </Words>
        </>
      }
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 14 }}>
        <Face initials={to.initials} side={to.side} photo={to.photo} size="small" />
        <View style={{ flex: 1, minWidth: 0 }}>
          <Words as="note" tone="mute">
            {w.to}
          </Words>
          <Words as="note" weight="600" record="whole">
            {to.name}
          </Words>
          {address ? (
            <Words as="note" tone="mute" record="whole">
              {address}
            </Words>
          ) : null}
        </View>
        {address ? (
          <Act small onPress={() => void copy(address, w.addressCopied)}>
            {w.address}
          </Act>
        ) : null}
      </View>
      <Letter subject={subject} body={body} language={language} onChange={onChange} labels={{ subject: w.subject, body: w.body }} />
      {children ? <View style={{ marginTop: 18, gap: 20 }}>{children}</View> : null}
    </Panel>
  );
}

/** The message as it will be read: its subject, then its words, on one sheet. */
function Letter({ subject, body, language, onChange, labels }: Pick<MessagePanelProps, 'subject' | 'body' | 'language' | 'onChange'> & { labels: { subject: string; body: string } }) {
  const { c, focusRing } = useLook();
  const [on, setOn] = useState(0);
  const watch = { onFocus: () => setOn((n) => n + 1), onBlur: () => setOn((n) => Math.max(0, n - 1)) };
  return (
    <View style={[{ gap: 12, padding: 18, borderRadius: corners.choice, backgroundColor: c.paper }, on ? edge(c.focus, focusRing) : edge(c.control)]}>
      <Written label={labels.subject} value={subject} strong language={language} onChangeText={(words) => onChange({ subject: words.replaceAll('\n', ' '), body })} {...watch} />
      <Written label={labels.body} value={body} language={language} onChangeText={(words) => onChange({ subject, body: words })} {...watch} />
    </View>
  );
}

/** Words that are written in place, as tall as they are. A browser's field doesn't grow, so there the same words stand under it and make its room. */
function Written({ label, value, language, strong = false, ...input }: { label: string; value: string; language: Locale; strong?: boolean; onChangeText: (words: string) => void; onFocus: () => void; onBlur: () => void }) {
  const { c, letters } = useLook();
  const dir = language === 'ar' ? 'rtl' : 'ltr';
  const text = { ...letters('body', { weight: strong ? '600' : '400', script: language }), color: c.ink, writingDirection: dir, textAlign: language === 'ar' ? 'right' : 'left', padding: 0 } as const;
  const field = useRef<ComponentRef<typeof TextInput>>(null);
  useEffect(() => {
    // A browser scrolls a field to the caret when it is too low for a moment; the panel scrolls, not the field.
    const at = isWeb ? (field.current as unknown as HTMLElement | null) : null;
    if (at) at.scrollTop = 0;
  }, [value]);
  return (
    <View>
      {isWeb ? (
        <Text aria-hidden style={[text, web({ visibility: 'hidden', whiteSpace: 'pre-wrap', overflowWrap: 'break-word' })]}>
          {/* A last line with nothing on it yet has its height too. */}
          {`${value}\u200b`}
        </Text>
      ) : null}
      <TextInput
        ref={field}
        multiline
        scrollEnabled={false}
        submitBehavior="newline"
        value={value}
        aria-label={label}
        selectionColor={c.focus}
        {...input}
        {...domProps({ dir, lang: language })}
        style={[text, web({ position: 'absolute', inset: 0, outlineStyle: 'none', resize: 'none', overflow: 'hidden', overflowWrap: 'break-word' })]}
      />
    </View>
  );
}
