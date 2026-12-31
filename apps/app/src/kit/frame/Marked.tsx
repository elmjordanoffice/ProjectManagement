import { Fragment } from 'react';
import { Text } from 'react-native';
import { isolate, keepTogether, lineDirection, type Locale } from '@almodeer/i18n';
import { domProps, isWeb } from '../../ui/web';
import { useLook } from '../look';
import { begins } from '../side';
import { Words } from '../Words';
import { parted } from './match';

/** A long passage is cut round what was searched, where a name stands whole. */
const PASSAGE = 120;
const LINE = { en: 1.5, ar: 1.7 } as const;
const QUOTES = { en: ['“', '”'], ar: ['«', '»'] } as const;

/**
 * Something found, in its own language, with what was searched in it dark and the rest quiet. A name found by something
 * else, its number or its owner, is dark all through; a document's words never are.
 */
export function Marked({ text, words, quote }: { text: string; words: string; quote?: Locale }) {
  const { c, dir, letters, rtl } = useLook();
  const pieces = parted(text, words, quote ? PASSAGE : Infinity);
  const quiet = !!quote || pieces.some((piece) => piece.on);
  const direction = quote ? (quote === 'ar' ? 'rtl' : 'ltr') : lineDirection(text, dir);
  const script = direction === 'rtl' ? 'ar' : 'en';
  const face = (weight: '400' | '500' | '600') => letters('body', { weight, script }).fontFamily;
  const lineHeight = letters('body').fontSize * LINE[script];
  const [open, close] = quote ? QUOTES[quote] : ['', ''];
  return (
    <Words weight={quiet ? '400' : '500'} tone={quiet ? 'mute' : 'ink'} style={{ lineHeight, writingDirection: direction, textAlign: begins(rtl) }}>
      {/* The apps have no element with a direction of its own, so there the marks hold it together. */}
      <Text {...domProps({ dir: direction, lang: script })} style={{ fontFamily: face(quiet ? '400' : '500') }}>
        {isWeb || quiet ? (
          <>
            {open}
            {pieces.map((piece, i) =>
              piece.on ? (
                <Text key={i} style={{ fontFamily: face('600'), color: c.ink }}>
                  {keepTogether(piece.words)}
                </Text>
              ) : (
                <Fragment key={i}>{keepTogether(piece.words)}</Fragment>
              ),
            )}
            {close}
          </>
        ) : (
          isolate(keepTogether(text))
        )}
      </Text>
    </Words>
  );
}

/** What is said of something found: only what was searched in it is dark. */
export function MarkedNote({ text, words }: { text: string; words: string }) {
  return parted(text, words).map((piece, i) =>
    piece.on ? (
      <Words key={i} weight="600" tone="ink">
        {piece.words}
      </Words>
    ) : (
      <Fragment key={i}>{piece.words}</Fragment>
    ),
  );
}
