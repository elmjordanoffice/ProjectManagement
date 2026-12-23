import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from 'react';
import { Text, View } from 'react-native';
import { isolate, partsWords } from '@almodeer/i18n';
import { domProps, isWeb, web } from '../../ui/web';
import { useLook } from '../look';
import { Target, type TargetNode } from '../Target';
import { Words } from '../Words';
import { Acts, WayOut } from './Buttons';
import type { Quoted, QuoteProps, SourceCardProps, SourceLinkProps, SourcesProps } from './contract';
import { AnchorProvider, Floating, useAnchor } from './Floating';

const Cards = createContext<SourcesProps['card'] | null>(null);

/** Gives every source under it the card that a press opens. A page has one. */
export function Sources({ card, children }: SourcesProps) {
  return <Cards.Provider value={card}>{children}</Cards.Provider>;
}

/** Where the words just before it stand, a press away from the document's own. It stands inside a sentence. */
export function SourceLink({ source, after, short }: SourceLinkProps & { /** What it shows in a margin, where its place says the rest: "4.3". */ short?: string | undefined }) {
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
      {...domProps({ 'aria-haspopup': 'dialog', ...(short ? { 'aria-label': source.label } : {}) })}
      // Above the row it may stand in, which is pressed as a whole.
      style={{ borderRadius: 6, zIndex: 2 }}
    >
      {({ hovered }) => (
        <>
          {/* A browser takes no `hitSlop`, so the room round the words is laid out. */}
          <View style={{ position: 'absolute', top: -13, bottom: -13, start: -4, end: -4 }} />
          <Words as="small" tone={hovered ? 'ink' : 'mute'} piece style={isWeb ? { borderBottomWidth: 1.5, borderStyle: 'dotted', borderColor: c.control } : { textDecorationLine: 'underline', textDecorationStyle: 'dotted', textDecorationColor: c.control }}>
            {short ?? source.label}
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
      {quote ? (
        <View style={{ marginTop: 8 }}>
          <Said of={quote} />
        </View>
      ) : null}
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

/** The document's words on the page itself: quiet, in its marks, with the part that matters in ink and where they stand after them. */
export function Quote({ of, source }: QuoteProps) {
  const { rtl } = useLook();
  // Where the page reads the other way the source has a line of its own, so it is never taken for the document's words.
  const inside = (of.language === 'ar') === rtl;
  return (
    <View style={{ alignSelf: 'stretch' }}>
      <Said of={of} marked after={source && inside ? <SourceLink source={source} /> : null} />
      {source && !inside ? (
        <Words>
          <SourceLink source={source} />
        </Words>
      ) : null}
    </View>
  );
}

/** A document speaks its own language whatever the reader's: its letters, its direction and its marks. It still starts at the reading side. */
function Said({ of, marked = false, after }: { of: Quoted; marked?: boolean; after?: ReactNode }) {
  const { c, rtl, letters } = useLook();
  const { language } = of;
  const own = language === 'ar' ? 'rtl' : 'ltr';
  const [opening, closing] = marked ? (language === 'ar' ? ['«', '»'] : ['“', '”']) : ['', ''];
  return (
    <Text
      {...domProps({ lang: language, dir: own })}
      style={[letters('body', { script: language }), { color: marked ? c.mute : c.ink, textAlign: rtl ? 'right' : 'left', writingDirection: own }]}
    >
      {opening}
      {of.before}
      <Text
        style={[
          { fontFamily: letters('body', { script: language, weight: '600' }).fontFamily, color: c.ink },
          marked ? null : { textDecorationLine: 'underline', textDecorationColor: c.ink },
          marked ? null : web({ textDecorationThickness: '2px', textUnderlineOffset: '4px' }),
        ]}
      >
        {of.key}
      </Text>
      {of.after}
      {closing}
      {after ? ' ' : null}
      {after}
    </Text>
  );
}
