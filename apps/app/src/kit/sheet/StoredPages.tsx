import { useEffect, useState } from 'react';
import { Image, View, type ViewStyle } from 'react-native';
import { filePageWords, formatNumber, pluralise, type Locale } from '@almodeer/i18n';
import { domProps, isWeb } from '../../ui/web';
import { Ground } from '../Ground';
import { useLook } from '../look';
import { useSheet } from '../Paper';
import { Act } from '../parts/Buttons';
import { useLanding } from '../parts/landing';
import { Picture } from '../Picture';
import { TALL } from './Cover';

export interface StoredPage {
  uri: string;
  /** What it is, for someone who can't see it. */
  said: string;
}

/** How much of a page a phone opens with, the widest its writing is made, and what is left of its margins. */
const NEAR = { height: 288, most: 1.7, margin: 20, over: 24 };

/** One stored picture. White paper is softened a little on a dark page, on the box around it: the picture itself would take the softening twice. */
function Drawn({ page, style, stretch = false }: { page: StoredPage; style: ViewStyle; stretch?: boolean }) {
  const { appearance } = useLook();
  return (
    <View style={[style, appearance === 'dark' ? { filter: 'brightness(0.9)' } : null]}>
      <Picture said={page.said} source={{ uri: page.uri }} accessibilityIgnoresInvertColors resizeMode={stretch ? 'stretch' : 'contain'} style={{ width: '100%', height: '100%' }} />
    </View>
  );
}

/** How wide a stored picture is for its height. A page until the picture has come. */
function useShape(uri: string): number {
  const [shape, setShape] = useState(1 / TALL);
  useEffect(() => {
    let gone = false;
    Image.getSize(
      uri,
      (width, height) => {
        if (!gone && height > 0) setShape(width / height);
      },
      () => {},
    );
    return () => {
      gone = true;
    };
  }, [uri]);
  return shape;
}

/** Where the writing stands on a page, as parts of its width and its height. */
interface Writing {
  start: number;
  end: number;
  top: number;
}

/** Finds it on a small copy, whose paper is the shade that most of it has. */
async function writingOn(uri: string): Promise<Writing | null> {
  const small = await createImageBitmap(await (await fetch(uri)).blob(), { resizeWidth: 180, resizeQuality: 'medium' });
  const { width, height } = small;
  const canvas = Object.assign(document.createElement('canvas'), { width, height });
  const pen = canvas.getContext('2d', { willReadFrequently: true });
  if (!pen) return null;
  pen.drawImage(small, 0, 0);
  const { data } = pen.getImageData(0, 0, width, height);
  const shade = (i: number) => (data[i * 4]! * 3 + data[i * 4 + 1]! * 6 + data[i * 4 + 2]!) / 10;
  const shades = new Array<number>(16).fill(0);
  for (let i = 0; i < width * height; i++) shades[Math.min(15, shade(i) >> 4)]!++;
  const paper = shades.indexOf(Math.max(...shades)) * 16;
  const across = new Array<number>(width).fill(0);
  const down = new Array<number>(height).fill(0);
  for (let i = 0; i < width * height; i++) {
    if (Math.abs(shade(i) - paper) < 40) continue;
    across[i % width]!++;
    down[Math.floor(i / width)]!++;
  }
  // One speck of a scan is not writing.
  const start = across.findIndex((n) => n > 1);
  const end = across.findLastIndex((n) => n > 1);
  const top = down.findIndex((n) => n > 1);
  return start < 0 || end <= start ? null : { start: start / width, end: (end + 1) / width, top: Math.max(0, top) / height };
}

function useWriting(uri: string | null): Writing | null {
  const [found, setFound] = useState<Writing | null>(null);
  useEffect(() => {
    if (!uri || !isWeb) return;
    let gone = false;
    writingOn(uri).then(
      (at) => {
        if (!gone) setFound(at);
      },
      () => {},
    );
    return () => {
      gone = true;
    };
  }, [uri]);
  return found;
}

function Page({ page, width, first }: { page: StoredPage; width: number; first: boolean }) {
  const { c, layout, lift } = useLook();
  const shape = useShape(page.uri);
  const phone = layout === 'phone';
  return (
    <Ground of="raised" role="listitem" style={[{ overflow: 'hidden' }, phone ? { marginTop: first ? 0 : 8, borderTopWidth: first ? 0 : 1, borderColor: c.hair } : { marginTop: first ? 0 : 20, borderRadius: 4, boxShadow: lift }]}>
      <Drawn page={page} style={{ width, height: width / shape }} />
    </Ground>
  );
}

/**
 * A file as it was stored: every page under the one before, with the margins it came with. A phone opens with the head of
 * the first one, as wide as what is written on it, so that its words can be read and what is known of the file is in sight.
 */
export function StoredPages({ pages, language }: { pages: readonly StoredPage[]; /** Which side the writing starts at. */ language: Locale }) {
  const { layout, locale } = useLook();
  const { words: width } = useSheet();
  const w = filePageWords(locale);
  const land = useLanding();
  const [whole, setWhole] = useState(false);
  const first = pages[0]!;
  const shape = useShape(first.uri);
  const phone = layout === 'phone';
  const long = phone && (pages.length > 1 || width / shape > NEAR.height + 60);
  const near = long && !whole;
  const at = useWriting(near ? first.uri : null);
  const turn = () => {
    setWhole(!whole);
    land('whole');
  };
  const way = long ? (
    <Ground of="raised" style={{ paddingHorizontal: NEAR.margin, flexDirection: 'row', justifyContent: 'flex-end' }}>
      <Act small onPress={turn} landing="whole">
        {near ? (pages.length > 1 ? pluralise(locale, w.all, pages.length, { count: formatNumber(locale, pages.length) }) : w.whole) : w.less}
      </Act>
    </Ground>
  ) : null;
  if (!near) {
    return (
      <>
        <View role="list">
          {pages.map((p, i) => (
            <Page key={p.uri} page={p} width={width} first={i === 0} />
          ))}
        </View>
        {way}
      </>
    );
  }
  const by = at ? Math.max(1, Math.min(NEAR.most, (width - NEAR.margin * 2) / ((at.end - at.start) * width))) : 1;
  const wide = width * by;
  // Writing that is narrower than the phone stands at the side that its language starts from.
  const off = !at || by === 1 ? 0 : language === 'ar' ? width - NEAR.margin - at.end * wide : NEAR.margin - at.start * wide;
  const up = at ? Math.min(0, NEAR.over - (at.top * wide) / shape) : 0;
  return (
    <>
      {/* Its place is measured from the left of the picture, on an Arabic page too: there `start` is the right, unless the box says its own direction. */}
      <Ground of="raised" {...domProps({ dir: 'ltr' })} style={{ height: NEAR.height, overflow: 'hidden', direction: 'ltr' }}>
        <Drawn page={first} stretch style={{ position: 'absolute', start: Math.min(0, Math.max(width - wide, off)), top: up, width: wide, height: wide / shape }} />
      </Ground>
      {way}
    </>
  );
}
