import { Text } from 'react-native';
import { isolate, keepTogether, textDirection, type Locale } from '@almodeer/i18n';
import { domProps, isWeb } from '../../ui/web';
import { useLook } from '../look';
import { Words } from '../Words';
import { matched } from './match';

/** A long passage is cut round what was searched, where a name stands whole. */
const PASSAGE = 120;
const LINE = { en: 1.5, ar: 1.7 } as const;
const QUOTES = { en: ['“', '”'], ar: ['«', '»'] } as const;

/** Something found, in its own language, with what was searched in it dark and the rest quiet. */
export function Marked({ text, words, quote }: { text: string; words: string; quote?: Locale }) {
  const { c, dir, letters, rtl } = useLook();
  const at = matched(text, words, quote ? PASSAGE : Infinity);
  const direction = quote ? (quote === 'ar' ? 'rtl' : 'ltr') : textDirection(text, dir);
  const script = direction === 'rtl' ? 'ar' : 'en';
  const face = (weight: '400' | '500' | '600') => letters('body', { weight, script }).fontFamily;
  const lineHeight = letters('body').fontSize * LINE[script];
  const [open, close] = quote ? QUOTES[quote] : ['', ''];
  const line = at ? (
    <>
      {open}
      {keepTogether(at.before)}
      <Text style={{ fontFamily: face('600'), color: c.ink }}>{keepTogether(at.key)}</Text>
      {keepTogether(at.after)}
      {close}
    </>
  ) : (
    keepTogether(`${open}${text}${close}`)
  );
  return (
    <Words weight={at ? '400' : '500'} tone={at ? 'mute' : 'ink'} style={{ lineHeight, writingDirection: direction, textAlign: rtl ? 'right' : 'left' }}>
      {/* The apps have no element with a direction of its own, so there the marks hold it together. */}
      <Text {...domProps({ dir: direction, lang: script })} style={{ fontFamily: face(at ? '400' : '500') }}>
        {isWeb || at ? line : isolate(String(line))}
      </Text>
    </Words>
  );
}

/** What is said of something found: only what was searched in it is dark. */
export function MarkedNote({ text, words }: { text: string; words: string }) {
  const at = matched(text, words, Infinity);
  if (!at) return text;
  return (
    <>
      {at.before}
      <Words weight="600" tone="ink">{at.key}</Words>
      {at.after}
    </>
  );
}
