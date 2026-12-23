/** The first email to the client as they get it: what it is about, and its text. */
import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { View } from 'react-native';
import { LIMITS } from '@almodeer/domain';
import { kickoffPageWords } from '@almodeer/i18n';
import { Noted, Part, useLook, Words, type LineNote } from '../../kit';
import { useSheet } from '../../kit/Paper';
import { OnInk, Typed } from '../../kit/sheet';
import { isWeb } from '../../ui/web';
import { unbroken } from '../handed';
import { letterOf } from '../kickoffContent';
import type { KickoffDesk } from '../useKickoffPaper';
import { Pencil } from './Pencil';

/** How far down the text each of these words stands, for a note beside a long one to be level with them. Only a browser says. */
function useLevels(marked: readonly string[], text: string) {
  const node = useRef<ComponentRef<typeof View>>(null);
  const [levels, setLevels] = useState<Record<string, number>>({});
  const [width, setWidth] = useState(0);
  const all = marked.join('\n');
  useEffect(() => {
    if (!isWeb || !node.current) return;
    const root = node.current as unknown as HTMLElement;
    const { top } = root.getBoundingClientRect();
    const found = [...root.querySelectorAll<HTMLElement>('[data-ink]')].map((el) => {
      const at = el.getBoundingClientRect();
      return [el.dataset.ink!, Math.round(at.top - top + at.height / 2)] as const;
    });
    // While someone types in it the words aren't on their line of ink, and the note stays where it was.
    if (found.length) setLevels(Object.fromEntries(found));
  }, [all, text, width]);
  return { node, levels, onWidth: setWidth };
}

export function Letter({ desk, inPlace, onOpen, marked, notes }: { desk: KickoffDesk; inPlace: boolean; onOpen: (() => void) | undefined; marked: readonly string[]; notes: readonly LineNote[] }) {
  const { c, letters, locale } = useLook();
  const { reader } = useSheet();
  const [near, setNear] = useState(false);
  const w = kickoffPageWords(locale).email;
  const { subject, body } = letterOf(desk.kept);
  const { node, levels, onWidth } = useLevels(marked, body);
  const put = (section: 'subject' | 'body') => (text: string) => {
    const value = desk.kept[section];
    if (value?.block === 'text') desk.write(section, { ...value, text });
  };
  // An email's paragraphs stand a little further apart than its lines, as they do where it is read.
  const text = { lineHeight: Math.round(letters('body').lineHeight * 1.04) };
  return (
    <View onPointerEnter={() => setNear(true)} onPointerLeave={() => setNear(false)} onFocus={() => setNear(true)} onBlur={() => setNear(false)}>
      <Part first>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <Words as="small" weight="500" tone="mute">
            {w.subject}
          </Words>
          {onOpen ? <Pencil label={kickoffPageWords(reader).edit.email} line="small" shown={!inPlace || near} onPress={onOpen} landing="pencil:email" /> : null}
        </View>
        <View role="heading" aria-level={2} style={{ marginTop: 4, paddingBottom: 22, borderBottomWidth: 1, borderColor: c.hair }}>
          {inPlace ? (
            <Typed as="name" weight="600" label={w.subject} value={subject} onChange={put('subject')} placeholder={w.subject} most={LIMITS.cell} landing="email:subject" marked={marked} onEnter={() => undefined} />
          ) : (
            <Words as="name" balance={false}>
              <OnInk words={unbroken(subject)} of={marked} />
            </Words>
          )}
        </View>
      </Part>
      <Part>
        <Noted ref={node} notes={notes.map((n) => ({ at: levels[n.key], ...n }))}>
          <View aria-hidden onLayout={(e) => onWidth(e.nativeEvent.layout.width)} />
          {inPlace ? (
            <Typed label={w.text} value={body} onChange={put('body')} placeholder={w.text} style={text} most={LIMITS.text} landing="email:body" marked={marked} />
          ) : (
            <Words balance={false} style={text}>
              <OnInk words={unbroken(body)} of={marked} />
            </Words>
          )}
        </Noted>
      </Part>
    </View>
  );
}
