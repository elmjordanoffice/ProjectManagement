import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from 'react';
import { Text, View, type TextStyle, type ViewStyle } from 'react-native';
import { isolate, keepTogether, partsWords } from '@almodeer/i18n';
import { domProps, isWeb, web } from '../../ui/web';
import type { Source } from '../hand';
import { useLook } from '../look';
import { begins } from '../side';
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

/** A source that is pressed: what is pressed, whether its card is open, and the card, held where the press was. */
function useCardOf(source: Source) {
  const card = useContext(Cards);
  if (!card) throw new Error('A source outside Sources');
  const [open, setOpen] = useState(false);
  const node = useRef<TargetNode>(null);
  const close = useCallback(() => setOpen(false), []);
  return { node, open, turn: () => setOpen(!open), opened: open ? <AnchorProvider value={node}>{card({ source, onClose: close })}</AnchorProvider> : null };
}

/** How words are set that open their source. */
export function useSourceLine(): TextStyle {
  const { c } = useLook();
  return isWeb ? { borderBottomWidth: 1.5, borderStyle: 'dotted', borderColor: c.control } : { textDecorationLine: 'underline', textDecorationStyle: 'dotted', textDecorationColor: c.control };
}

/** The room round a source's words that answers too, 44 high for a finger. It lies under them: over them is the line before, and a press on that line's own source would open this one. */
const ROOM = { finger: { top: 4, bottom: 21 }, pointer: { top: 2, bottom: 4 } } as const;

/** A browser takes no `hitSlop`, so the room round the words is laid out. */
const Room = ({ top, bottom }: { top: number; bottom: number }) => <View style={{ position: 'absolute', top: -top, bottom: -bottom, start: -4, end: -4 }} />;

/** The most letters that stay in one piece in a line: a place such as "Clause 3.1" or "Annex B, clause 12.4". A document's whole name, or a longer way, may be longer than its line and breaks between its words. */
const PLACE = 24;

/** Where the words just before it stand, a press away from the document's own. It stands inside a sentence. */
export function SourceLink({ source, after, short, named }: SourceLinkProps & {
  /** What it shows in a margin, where its place says the rest: "4.3". */
  short?: string | undefined;
  /** The words by which a sentence names it itself: "3.2" of "Clauses 3.2 and 3.4". They are what is pressed, and it isn't named again. */
  named?: string | undefined;
}) {
  const { node, open, turn, opened } = useCardOf(source);
  const { touch } = useLook();
  const line = useSourceLine();
  const { top, bottom } = ROOM[touch ? 'finger' : 'pointer'];
  const shown = named ?? short ?? source.label;
  const link = (
    <Target
      ref={node}
      to={{ onPress: turn }}
      aria-expanded={open}
      hitSlop={{ top, bottom }}
      {...domProps({ 'aria-haspopup': 'dialog', ...(shown === source.label ? {} : { 'aria-label': source.label }) })}
      // Above the row it may stand in, which is pressed as a whole.
      style={{ borderRadius: 6, zIndex: 2 }}
    >
      {({ hovered }) => (
        <>
          <Room top={top} bottom={bottom} />
          <Words as={named ? 'body' : 'small'} tone={hovered || named ? 'ink' : 'mute'} piece={shown.length <= PLACE} style={line}>
            {shown}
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
      {opened}
    </>
  );
}

/** The same press over words of a drawing, which are set by it (`useSourceLine`) and can't be pressed themselves. It takes the place it is given. */
export function SourceSpot({ source, said, style }: { source: Source; /** What the drawing shows there, then its source. */ said: string; style: ViewStyle }) {
  const { node, open, turn, opened } = useCardOf(source);
  return (
    <>
      <Target ref={node} to={{ onPress: turn }} aria-label={said} aria-expanded={open} {...domProps({ 'aria-haspopup': 'dialog' })} style={[{ borderRadius: 6 }, style]}>
        {null}
      </Target>
      {opened}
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
export function Quote({ of, source, way }: QuoteProps) {
  const { rtl } = useLook();
  // Where the page reads the other way the source has a line of its own, so it is never taken for the document's words.
  const inside = (of.language === 'ar') === rtl;
  const after =
    source || way ? (
      <>
        {source ? <SourceLink source={source} /> : null}
        {/* Spaces and no margin, so on a line of its own it starts where the line does. */}
        {source && way ? '    ' : null}
        {way ? <QuietWay {...way} /> : null}
      </>
    ) : null;
  return (
    <View style={{ alignSelf: 'stretch' }}>
      <Said of={of} marked after={inside ? after : null} />
      {after && !inside ? <Words>{after}</Words> : null}
    </View>
  );
}

/** A way that is as quiet as the source it follows, inside a line of words. */
export function QuietWay({ words, said, onPress, waiting = false }: NonNullable<QuoteProps['way']>) {
  const { c, touch } = useLook();
  const { top, bottom } = ROOM[touch ? 'finger' : 'pointer'];
  return (
    <Target to={{ onPress: waiting ? () => undefined : onPress }} aria-label={said} aria-busy={waiting || undefined} hitSlop={{ top, bottom }} style={{ borderRadius: 6, zIndex: 2 }}>
      {({ hovered }) => (
        <>
          <Room top={top} bottom={bottom} />
          <Words as="small" tone={hovered ? 'ink' : 'mute'} piece={words.length <= PLACE} style={isWeb ? { borderBottomWidth: 1, borderColor: c.control } : { textDecorationLine: 'underline', textDecorationColor: c.control }}>
            {words}
          </Words>
        </>
      )}
    </Target>
  );
}

/** A document speaks its own language whatever the reader's: its letters, its direction and its marks. It still starts at the reading side, and holds together what a sheet of it does. */
function Said({ of, marked = false, after }: { of: Quoted; marked?: boolean; after?: ReactNode }) {
  const { c, rtl, letters } = useLook();
  const { language } = of;
  const own = language === 'ar' ? 'rtl' : 'ltr';
  const [opening, closing] = marked ? (language === 'ar' ? ['«', '»'] : ['“', '”']) : ['', ''];
  return (
    <Text
      {...domProps({ lang: language, dir: own })}
      style={[letters('body', { script: language }), { color: marked ? c.mute : c.ink, textAlign: begins(rtl), writingDirection: own }]}
    >
      {opening}
      {keepTogether(of.before)}
      <Text
        style={[
          { fontFamily: letters('body', { script: language, weight: '600' }).fontFamily, color: c.ink },
          marked ? null : { textDecorationLine: 'underline', textDecorationColor: c.ink },
          marked ? null : web({ textDecorationThickness: '2px', textUnderlineOffset: '4px' }),
        ]}
      >
        {keepTogether(of.key)}
      </Text>
      {keepTogether(of.after)}
      {closing}
      {after ? ' ' : null}
      {after}
    </Text>
  );
}
