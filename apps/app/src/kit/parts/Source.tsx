import { createContext, useCallback, useContext, useRef, useState } from 'react';
import { Text, View } from 'react-native';
import { isolate, partsWords } from '@almodeer/i18n';
import { domProps, web } from '../../ui/web';
import { useLook } from '../look';
import { Target, type TargetNode } from '../Target';
import { Words } from '../Words';
import { Acts, WayOut } from './Buttons';
import type { SourceCardProps, SourceLinkProps, SourcesProps } from './contract';
import { AnchorProvider, Floating, useAnchor } from './Floating';

const Cards = createContext<SourcesProps['card'] | null>(null);

/** Gives every source under it the card that a press opens. A page has one. */
export function Sources({ card, children }: SourcesProps) {
  return <Cards.Provider value={card}>{children}</Cards.Provider>;
}

/** Where the words just before it stand, a press away from the document's own. It stands inside a sentence. */
export function SourceLink({ source, after }: SourceLinkProps) {
  const { c } = useLook();
  const card = useContext(Cards);
  if (!card) throw new Error('SourceLink outside Sources');
  const [open, setOpen] = useState(false);
  const node = useRef<TargetNode>(null);
  const close = useCallback(() => setOpen(false), []);
  const link = (
    <Target
      ref={node}
      to={{ onPress: () => setOpen(!open) }}
      aria-expanded={open}
      hitSlop={{ top: 13, bottom: 13 }}
      {...domProps({ 'aria-haspopup': 'dialog' })}
      // Above the row it may stand in, which is pressed as a whole.
      style={{ borderRadius: 6, zIndex: 2 }}
    >
      {({ hovered }) => (
        <>
          {/* A browser takes no `hitSlop`, so the room round the words is laid out. */}
          <View style={{ position: 'absolute', top: -13, bottom: -13, start: -4, end: -4 }} />
          <Words as="small" tone={hovered ? 'ink' : 'mute'} piece style={[{ textDecorationLine: 'underline', textDecorationStyle: 'dotted', textDecorationColor: c.control }, web({ textDecorationThickness: '1.5px', textUnderlineOffset: '4px' })]}>
            {source.label}
          </Words>
        </>
      )}
    </Target>
  );
  return (
    <>
      {after ? (
        <View style={{ flexDirection: 'row', alignItems: 'baseline' }}>
          {link}
          <Words>{after}</Words>
        </View>
      ) : (
        link
      )}
      {open ? <AnchorProvider value={node}>{card({ source, onClose: close })}</AnchorProvider> : null}
    </>
  );
}

/** The document's own words, beside the source that was pressed: the sentence in its own language, with the part that proves the fact marked. */
export function SourceCard({ source, place, quote, note, ways, loading = false, onClose }: SourceCardProps) {
  const { locale } = useLook();
  const anchor = useAnchor();
  return (
    <Floating anchor={anchor} onClose={onClose} role="dialog" label={source.label} width={{ max: 360 }} pad={{ paddingVertical: 18, paddingHorizontal: 20 }} onOpen={(within) => within.focus({ preventScroll: true })}>
      <Words as="small" tone="mute">{`${source.label} · ${isolate(place)}`}</Words>
      {loading ? (
        <Words tone="mute" style={{ marginTop: 8 }}>
          {partsWords(locale).loading}
        </Words>
      ) : null}
      {quote ? <Quote of={quote} /> : null}
      {note ? (
        <Words as="note" tone="mute" style={{ marginTop: 8 }}>
          {note}
        </Words>
      ) : null}
      {ways.length ? (
        <Acts>
          {ways.map((way) => (
            <WayOut key={way.words} way={way} small />
          ))}
        </Acts>
      ) : null}
    </Floating>
  );
}

/** A document speaks its own language whatever the reader's: its letters, its direction and its marks. It still starts at the reading side. */
function Quote({ of }: { of: NonNullable<SourceCardProps['quote']> }) {
  const { c, rtl, letters } = useLook();
  const { before, key: proof, after, language } = of;
  const own = language === 'ar' ? 'rtl' : 'ltr';
  return (
    <Text
      {...domProps({ lang: language, dir: own })}
      style={[letters('body', { script: language }), { marginTop: 8, color: c.ink, textAlign: rtl ? 'right' : 'left', writingDirection: own }]}
    >
      {before}
      <Text style={[{ fontFamily: letters('body', { script: language, weight: '600' }).fontFamily, textDecorationLine: 'underline', textDecorationColor: c.ink }, web({ textDecorationThickness: '2px', textUnderlineOffset: '4px' })]}>{proof}</Text>
      {after}
    </Text>
  );
}
