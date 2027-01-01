import type { ReactNode } from 'react';
import { Image, Text, View, type TextStyle } from 'react-native';
import type { Locale } from '@almodeer/i18n';
import { corner, roles } from '@almodeer/tokens';
import { domProps, web } from '../../ui/web';
import { edge } from '../edge';
import { useLook } from '../look';
import { begins } from '../side';
import { Words } from '../Words';

/** How tall a page is for its width, and how wide one is where its letters have their own size: it is drawn there and made small. */
export const TALL = Math.SQRT2;
const WIDE = 420;
const INSIDE = 40;
/** The head of a page that our organisation wrote, and the air under it. */
const HEAD = 17 + 34;
/** The part of a page that a small cover shows: from its title down, on a sixth of its height. */
const PEEK = { x: 24, y: 40, width: 226, height: 158 };
/** From the edge of a small cover to its title. */
const PEEK_TOP = 17;
/**
 * The words of a small cover are set for its own width, and a line that has no room under the ones before it isn't there:
 * it goes to a second column, past the edge. None is cut through its letters.
 */
const PEEKED = { width: PEEK.width - (INSIDE - PEEK.x) * 2, height: PEEK.height - PEEK_TOP, flexWrap: 'wrap', alignContent: 'flex-start', overflow: 'hidden' } as const;
/** A stored picture of a first page is its top, four wide and three high. */
const STORED = 3 / 4;

export interface CoverLine {
  as: 'title' | 'note' | 'lead' | 'heading' | 'text' | 'large';
  text: string;
}

export interface CoverOf {
  language: Locale;
  /** Who wrote it and what it is, over its title. */
  head?: { from: string; kind: string } | null;
  lines: readonly CoverLine[];
}

export interface CoverProps {
  /** What stands on its first page. */
  of: CoverOf;
  /** The address of its first page as it was stored, which goes before the words. */
  picture?: string | null | undefined;
  /** The picture isn't of a page: it fills the cover. */
  photo?: boolean;
  width: number;
  /** Its title alone, larger, so that a small cover can be read. */
  peek?: boolean;
}

/** How high a cover is for its width. */
export const coverHeight = (width: number, peek = false): number => (peek ? (width * PEEK.height) / PEEK.width : width * TALL);

/** How many pages of about `want` stand on a line, and how wide each is, so that the first and the last touch the margins. */
export function fit(total: number, want: number, gap: number): { n: number; width: number } {
  const n = Math.max(1, Math.floor((total + gap) / (want + gap)));
  return { n, width: (total - (n - 1) * gap) / n };
}

const SET: Record<CoverLine['as'], { size: number; line: number; bold: boolean; over: number; under: number }> = {
  title: { size: 19, line: 25, bold: true, over: 0, under: 12 },
  note: { size: 11.5, line: 17, bold: false, over: 0, under: 7 },
  lead: { size: 15, line: 21, bold: true, over: 14, under: 12 },
  heading: { size: 12.5, line: 18, bold: true, over: 12, under: 2 },
  text: { size: 11.5, line: 17, bold: false, over: 0, under: 7 },
  large: { size: 30, line: 38, bold: true, over: 26, under: 14 },
};

/** A page shows a part of itself: what goes on past its edge is cut on purpose. */
const CUT = web({ clipPath: 'inset(0 round 4px)' });

/**
 * A file shown as its own first page, never a grey tile with an icon: its picture as it was stored, or its first words, set
 * as they stand in it and made small. It is a picture. Its name stands beside it, and that alone is heard.
 */
export function Cover({ of, picture, photo = false, width, peek = false }: CoverProps) {
  const { appearance, lift, letters } = useLook();
  const { language, head, lines } = of;
  const rtl = language === 'ar';
  const height = coverHeight(width, peek);
  // A page is white in the dark as well, a shade softer.
  const { raised, ink, mute } = roles.light;
  const k = width / (peek ? PEEK.width : WIDE);
  const top = peek ? Math.max(0, INSIDE + (head ? HEAD : 0) - PEEK_TOP) : 0;
  const start = peek ? (rtl ? WIDE - PEEK.x - PEEK.width : PEEK.x) : 0;
  const style = (as: CoverLine['as'], colour = ink): TextStyle => {
    const s = SET[as];
    return {
      fontFamily: letters('body', { weight: s.bold ? '600' : '400', script: language }).fontFamily,
      fontSize: s.size,
      lineHeight: s.line * (rtl ? 1.15 : 1),
      letterSpacing: as === 'large' && !rtl ? -0.9 : 0,
      color: colour,
      marginTop: s.over,
      marginBottom: s.under,
      writingDirection: rtl ? 'rtl' : 'ltr',
      textAlign: begins(rtl),
    };
  };
  return (
    // A page's own corner is at its left, whichever way the reader's language runs.
    <View aria-hidden {...domProps({ dir: 'ltr' })} style={[{ width, height, borderRadius: 4, direction: 'ltr' }, corner, peek ? null : { boxShadow: appearance === 'dark' ? '0px 0px 0px 1px rgba(255,255,255,0.14)' : lift }]}>
      <View style={[{ position: 'absolute', inset: 0, borderRadius: 4, overflow: 'hidden', backgroundColor: raised }, CUT, appearance === 'dark' ? { filter: 'brightness(0.9)' } : null]}>
        {picture ? (
          <Image
            source={{ uri: picture }}
            accessibilityIgnoresInvertColors
            resizeMode="cover"
            style={photo ? { width, height } : peek ? { position: 'absolute', top: -PEEK.y * k, start: -PEEK.x * k, width: WIDE * k, height: WIDE * STORED * k } : { width, height: width * STORED }}
          />
        ) : (
          <View style={{ position: 'absolute', top: 0, start: 0, width: WIDE, padding: INSIDE, transformOrigin: '0 0', transform: [{ translateX: -start * k }, { translateY: -top * k }, { scale: k }], direction: rtl ? 'rtl' : 'ltr' }}>
            {head ? (
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 20, marginBottom: 34 }}>
                <Text allowFontScaling={false} numberOfLines={1} style={[style('heading'), { fontSize: 11.5, lineHeight: 17, marginTop: 0, marginBottom: 0, flexShrink: 1 }]}>
                  {head.from}
                </Text>
                <Text allowFontScaling={false} style={[style('text', mute), { marginBottom: 0 }]}>
                  {head.kind}
                </Text>
              </View>
            ) : null}
            <View style={peek ? PEEKED : null}>
              {lines.map(({ as, text }, i) => (
                <Text key={i} allowFontScaling={false} numberOfLines={peek ? (as === 'text' ? 2 : 3) : undefined} style={[style(as), i ? null : { marginTop: 0 }, peek ? { width: '100%' } : null]}>
                  {text}
                </Text>
              ))}
            </View>
          </View>
        )}
      </View>
      {/* A cover that shows a part of its page stands flat, with a line round it. */}
      {peek ? <View style={[{ position: 'absolute', inset: 0, borderRadius: 4 }, edge(appearance === 'dark' ? 'rgba(255,255,255,0.2)' : roles.light.hair, 1)]} /> : null}
    </View>
  );
}

/** The page that a record names and nobody has sent. Too small a one holds no words. */
export function NoCover({ width, peek = false, strong = false, heard = false, children }: { width: number; peek?: boolean; /** A pointer is over what it is a part of. */ strong?: boolean; /** Its words are the file's name, which nothing beside it says. */ heard?: boolean; children?: ReactNode }) {
  const { c } = useLook();
  return (
    <View aria-hidden={heard ? undefined : true} style={[{ width, height: coverHeight(width, peek), borderRadius: 4, borderWidth: 1.5, borderStyle: 'dashed', borderColor: strong ? c.ink : c.control, alignItems: 'center', justifyContent: 'center', padding: width < 80 ? 0 : 10 }, corner]}>
      {width < 80 ? null : typeof children === 'string' ? (
        <Words as="note" weight="600" align="center" balance>
          {children}
        </Words>
      ) : (
        children
      )}
    </View>
  );
}
