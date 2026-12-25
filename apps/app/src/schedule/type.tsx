/**
 * Words in hundreds of rows. `Words` measures itself on the page to cut a name and to even its lines; here a row's room
 * is known before it is drawn, so its words are measured once, aside, and set plainly.
 */
import { memo, useMemo } from 'react';
import { Platform, Text, type TextStyle } from 'react-native';
import { estimateTextWidth } from '@almodeer/charts';
import { isolate, keepTogether, scriptRuns, textDirection, type Locale, type SayPart } from '@almodeer/i18n';
import type { StyleWeight } from '@almodeer/tokens';
import { longestThatFits } from '../kit/cut';
import { useLettersCame } from '../kit/lettersCame';
import { useLook, type Look } from '../kit/look';
import { domProps, isWeb, web } from '../ui/web';

type Face = Pick<TextStyle, 'fontFamily' | 'fontSize' | 'letterSpacing'>;

export interface Faces {
  locale: Locale;
  dir: 'ltr' | 'rtl';
  of: (style: 'body' | 'note' | 'small', weight: StyleWeight, script: Locale) => Face & { lineHeight: number };
  /** How wide words come out in a style. */
  wide: (text: string, style: 'body' | 'note' | 'small', weight: StyleWeight) => number;
}

let pen: CanvasRenderingContext2D | null = null;
const known = new Map<string, number>();

/**
 * A browser says how wide words are in a face; the apps reckon it, a little wide. `came` is how many times letters have come
 * in: a face that wasn't here yet was measured as another.
 */
function measured(text: string, face: Face, came: number): number {
  if (Platform.OS !== 'web' || typeof document === 'undefined') return estimateTextWidth(text, face.fontSize as number);
  const font = `${face.fontSize as number}px ${face.fontFamily}`;
  const key = `${came}|${font}|${text}`;
  const before = known.get(key);
  if (before !== undefined) return before;
  pen ??= document.createElement('canvas').getContext('2d');
  if (!pen) return estimateTextWidth(text, face.fontSize as number);
  pen.font = font;
  const width = pen.measureText(text).width + text.length * ((face.letterSpacing as number) ?? 0);
  if (known.size > 20_000) known.clear();
  known.set(key, width);
  return width;
}

export function facesOf(look: Pick<Look, 'locale' | 'dir' | 'letters'>, came = 0): Faces {
  const kept = new Map<string, Face & { lineHeight: number }>();
  const of: Faces['of'] = (style, weight, script) => {
    const key = `${style}${weight}${script}`;
    const had = kept.get(key);
    if (had) return had;
    const face = look.letters(style, { weight, script });
    kept.set(key, face);
    return face;
  };
  return {
    locale: look.locale,
    dir: look.dir,
    of,
    wide: (text, style, weight) => scriptRuns(look.locale, keepTogether(text)).reduce((sum, run) => sum + measured(run.text, of(style, weight, run.script), came), 0),
  };
}

export function useFaces(): Faces {
  const look = useLook();
  const came = useLettersCame();
  return useMemo(() => facesOf(look, came), [look, came]);
}

/** Each run of words in its own letters. */
export function runs(faces: Faces, text: string, style: 'note' | 'small', weight: StyleWeight) {
  return scriptRuns(faces.locale, keepTogether(text)).map((run, i) =>
    run.apart ? (
      <Text key={i} {...domProps({ dir: run.script === 'ar' ? 'rtl' : 'ltr', lang: run.script })} style={{ fontFamily: faces.of(style, weight, run.script).fontFamily }}>
        {isWeb ? run.text : isolate(run.text)}
      </Text>
    ) : (
      run.text
    ),
  );
}

/** What a row says at its marks' end: its parts in their own ink. */
export const Say = memo(function Say({ parts, faces, colours, end = false, two = false }: { parts: readonly SayPart[]; faces: Faces; colours: Record<SayPart['tone'], string>; end?: boolean; two?: boolean }) {
  const face = faces.of('small', '500', faces.locale);
  return (
    <Text numberOfLines={isWeb ? undefined : two ? 2 : 1} style={[face, { writingDirection: faces.dir, textAlign: end === (faces.dir === 'rtl') ? 'left' : 'right' }, web({ whiteSpace: two ? 'normal' : 'nowrap' })]}>
      {parts.map((part, i) => (
        <Text key={i} style={{ color: colours[part.tone], fontFamily: faces.of('small', part.weight ?? '400', faces.locale).fontFamily }}>
          {runs(faces, part.words, 'small', part.weight ?? '400')}
        </Text>
      ))}
    </Text>
  );
});

/** What stays whole on its line: a state or a date, not another task's name. */
const SHORT = 26;

/** A line of words in their own inks, light enough for hundreds of rows. */
export function Parts({ of, faces, as = 'note' }: { of: readonly SayPart[]; faces: Faces; as?: 'note' | 'small' }) {
  const { c } = useLook();
  return (
    <Text style={[faces.of(as, '400', faces.locale), { textAlign: faces.dir === 'rtl' ? 'right' : 'left' }]}>
      {of.map((part, i) => {
        const whole = part.words.length < SHORT && !(i && part.tone === 'mute');
        // The comma it begins with belongs to what stands before it: a line may end with it, and never starts with it.
        const comma = whole ? (/^[,،]\s+/.exec(part.words)?.[0] ?? '') : '';
        const words = runs(faces, part.words.slice(comma.length), as, part.weight ?? '400');
        const held = web({ whiteSpace: whole ? 'nowrap' : undefined });
        return (
          <Text key={i} style={[{ color: c[part.tone], fontFamily: faces.of(as, part.weight ?? '400', faces.locale).fontFamily }, comma ? null : held]}>
            {comma}
            {comma ? <Text style={held}>{words}</Text> : words}
          </Text>
        );
      })}
    </Text>
  );
}

/** A name somebody typed, in its own language, on as many lines as it takes. */
export function Name({ faces, name, weight, hovered }: { faces: Faces; name: string; weight: '500' | '600'; hovered: boolean }) {
  const { c } = useLook();
  const { script } = nameIn(faces, name, 'note', weight, Infinity, 1);
  return (
    <Text
      {...domProps({ dir: script === 'ar' ? 'rtl' : 'ltr', lang: script })}
      style={[{ ...faces.of('note', weight, script), color: c.ink, textDecorationLine: hovered ? 'underline' : 'none', textAlign: faces.dir === 'rtl' ? 'right' : 'left', flexShrink: 1 }, web({ textDecorationThickness: '1.5px', textUnderlineOffset: '4px', overflowWrap: 'anywhere', textWrap: 'balance' })]}
    >
      {name}
    </Text>
  );
}

/** The lines words take in a width, breaking at their ends. */
export function linesIn(text: string, width: number, wide: (text: string) => number): number {
  let lines = 1;
  let at = 0;
  const space = wide(' ');
  for (const word of text.split(' ')) {
    const w = wide(word);
    if (at > 0 && at + space + w > width) {
      lines++;
      at = w;
    } else at += (at > 0 ? space : 0) + w;
  }
  return lines;
}

/** How high words come out in a width, before they are drawn. */
export const heightIn = (faces: Faces, text: string, style: 'note' | 'small', weight: StyleWeight, room: number): number => linesIn(text, room, (words) => faces.wide(words, style, weight)) * faces.of(style, weight, faces.locale).lineHeight;

/** A name in its own language and direction, starting at the reading side, and cut at a word's end where its lines can't hold it. */
export function nameIn(faces: Faces, name: string, style: 'note' | 'small', weight: StyleWeight, room: number, lines: number): { shown: string; cut: boolean; script: Locale } {
  const dir = textDirection(name, faces.dir);
  const script: Locale = dir === faces.dir ? faces.locale : faces.locale === 'ar' ? 'en' : 'ar';
  const wide = (text: string) => faces.wide(text, style, weight);
  const fits = (text: string) => (lines === 1 ? wide(text) <= room : linesIn(text, room, wide) <= lines);
  return fits(name) || !isWeb ? { shown: name, cut: false, script } : { shown: longestThatFits(name.split(' '), fits), cut: true, script };
}
