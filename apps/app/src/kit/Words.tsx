import { Children, createContext, createElement, Fragment, isValidElement, useCallback, useContext, useEffect, useLayoutEffect, useRef, useState, type ComponentRef, type ReactNode, type Ref, type RefObject } from 'react';
import { Platform, Text, type TextLayoutEvent, type TextProps } from 'react-native';
import { addressParts, isolate, keepTogether, lineDirection, scriptRuns, type Locale } from '@almodeer/i18n';
import { recordLines, typeStyles, type Role, type StyleName, type StyleWeight } from '@almodeer/tokens';
import { domProps, web } from '../ui/web';
import { cutAsTold, cutOnPage, hear, roomOf, UNTOLD, type Cut } from './cut';
import { useLettersCame } from './lettersCame';
import { useLook, type Look } from './look';
import { begins, ends } from './side';
import { ByArrows } from './Target';

const onWeb = Platform.OS === 'web';
export type TextNode = ComponentRef<typeof Text>;

/** The colours words come in. A red word is a date or a sum past its own; blue is only today. */
export type Tone = Extract<Role, 'ink' | 'mute' | 'lateInk' | 'riskInk' | 'today' | 'accentInk' | 'onAccent' | 'paper'>;

export interface WordsProps {
  children: ReactNode;
  /** The style. Words inside other words keep theirs. */
  as?: StyleName;
  weight?: StyleWeight;
  tone?: Tone;
  /** A heading, at its level on the page. */
  heading?: 1 | 2 | 3 | 4;
  /**
   * A name a person typed, on a line of its own: it keeps its own language's direction and letters, starts at the
   * reading side, and takes two lines (more with larger text) before it is cut at a word's end, the whole name still
   * read aloud. `longer` gives it one line more, in a narrow list. A number is the lines it may take where that is
   * settled by the room it has: one, on the flag of a date. `whole` is the same name on the page it belongs to, or where someone
   * has to decide on it: never cut. Only there may a part of it be set apart, as a person named in a comment is.
   */
  record?: boolean | 'longer' | 'whole' | number;
  /** Told whether the name is cut, for a way to the whole of it beside it. */
  onCut?: (cut: boolean) => void;
  /** A name in a row or on a button: the closer line the house style gives it. Closer still in a panel's list. */
  tight?: boolean | 'panel';
  /** Lines of like length, so no word is left alone. Headings and names always are. */
  balance?: boolean;
  /** Held on one line: a date with its count, a figure with its sign. */
  piece?: boolean;
  /** Figures that line up under each other. */
  figures?: boolean;
  align?: 'start' | 'center' | 'end';
  /** The most these words grow by with the reader's text size, where that is less than their style's: a name in a bar. */
  grows?: number;
  /** For the keyboard to be put on after a press; `ref` finds it. */
  landing?: boolean;
  ref?: Ref<TextNode>;
  id?: string;
  hidden?: boolean;
  /** The lines as one of the apps has set them. A page can ask where its words stand. */
  onTextLayout?: ((e: TextLayoutEvent) => void) | undefined;
  style?: TextProps['style'];
}

/** What words inside other words need to know of them. */
const InWords = createContext<{ as: StyleName; weight: StyleWeight } | null>(null);

/** What opens over the page from inside a sentence or a table's row isn't part of it: its words and its keys start anew. */
export function OwnWords({ children }: { children: ReactNode }) {
  return (
    <InWords.Provider value={null}>
      <ByArrows.Provider value={false}>{children}</ByArrows.Provider>
    </InWords.Provider>
  );
}

const TIGHT: Record<'row' | 'panel', Record<Locale, number>> = { row: { en: 22, ar: 27 }, panel: { en: 20, ar: 25 } };
/** The arm of a kaf reaches past the edge its line starts on, so a heading that begins with one starts that much further in. */
const KAF = 0.14;

const inOnePiece = (text: string) => text.replaceAll(' ', '\u00A0').replace(/-(?!\u2060)/g, '-\u2060');

/** The letters a name of a person's own is set in: those of its language, whichever the page is in. */
export const scriptOf = (name: string, { dir, locale }: Pick<ReturnType<typeof useLook>, 'dir' | 'locale'>): Locale => (lineDirection(name, dir) === dir ? locale : locale === 'ar' ? 'en' : 'ar');

/**
 * Every word of the new look goes through here. It sets them in their style, keeps a number with its unit and a date
 * in one piece, sets a name in the other language apart in its own letters, evens a heading's lines and cuts a
 * record's name at a word's end.
 */
export function Words(props: WordsProps) {
  const inside = useContext(InWords);
  return inside ? <Within {...props} inside={inside} /> : <Line {...props} />;
}

/** The words alone, whatever is set apart in them. */
const textOf = (children: ReactNode): string =>
  Children.toArray(children)
    .map((child) => (isValidElement<{ children?: ReactNode }>(child) ? textOf(child.props.children) : typeof child === 'string' || typeof child === 'number' ? String(child) : ''))
    .join('');

/** From this size of letters on, a date with its year is wider than a phone's narrow columns. */
const VERY_LARGE = 1.6;

/** Words with whatever belongs together held on one line. */
export const held = ({ layout, scale }: Pick<Look, 'layout' | 'scale'>, text: string) => keepTogether(text, layout === 'phone' && scale >= VERY_LARGE);

/** With the places where a line may end inside an address. A page would break it anywhere; what is copied from it stays whole. */
function withBreaks(text: string): ReactNode {
  const parts = onWeb ? addressParts(text) : [text];
  return parts.length === 1 ? text : parts.flatMap((part, i) => (i ? [createElement('wbr', { key: i }), part] : [part]));
}

/** A number in an Arabic sentence, with its comma, its point and its sign. */
const NUMBER = /(\d(?:[\d,.]*\d)?%?)/;

/** The words themselves, each run in its own letters. An Arabic page writes its numbers in the same letters as its figures: a browser by what each face is for (`theme/faces.web.ts`), an app here. */
function useRuns(as: StyleName, weight: StyleWeight, piece: boolean) {
  const look = useLook();
  const set = (children: ReactNode): ReactNode =>
    Children.map(children, (child) => {
      if (isValidElement<{ children?: ReactNode }>(child) && child.type === Fragment) return set(child.props.children);
      if (typeof child !== 'string' && typeof child !== 'number') return child;
      const kept = held(look, String(child));
      return scriptRuns(look.locale, piece ? inOnePiece(kept) : kept).map((run, i) =>
        run.apart ? (
          <Text key={i} {...domProps({ dir: run.script === 'ar' ? 'rtl' : 'ltr', lang: run.script })} style={{ fontFamily: look.letters(as, { weight, script: run.script }).fontFamily }}>
            {/* A browser keeps an element with its own direction apart; the apps need the marks. */}
            {onWeb ? withBreaks(run.text) : isolate(run.text)}
          </Text>
        ) : (
          onWeb || look.locale !== 'ar'
            ? withBreaks(run.text)
            : run.text.split(NUMBER).map((part, at) =>
                at % 2 ? (
                  <Text key={at} style={{ fontFamily: look.letters(as, { weight, script: 'en' }).fontFamily }}>
                    {part}
                  </Text>
                ) : (
                  part
                ),
              )
        ),
      );
    });
  return set;
}

function Within({ children, as, weight, tone, piece = false, figures, hidden, style, inside }: WordsProps & { inside: { as: StyleName; weight: StyleWeight } }) {
  const look = useLook();
  const own = { as: as ?? inside.as, weight: weight ?? (as ? typeStyles[as].weight : inside.weight) };
  const runs = useRuns(own.as, own.weight, piece);
  const letters = look.letters(own.as, { weight: own.weight });
  return (
    <InWords.Provider value={own}>
      <Text
        aria-hidden={hidden || undefined}
        style={[as ? letters : { fontFamily: letters.fontFamily }, tone ? { color: look.c[tone] } : null, figures ? { fontVariant: ['tabular-nums'] } : null, style]}
      >
        {runs(children)}
      </Text>
    </InWords.Provider>
  );
}

function Line({ children, as = 'body', weight, tone = 'ink', heading, record, onCut, tight, balance, piece = false, figures, align = 'start', grows, landing, ref, id, hidden, onTextLayout, style }: WordsProps) {
  const look = useLook();
  const own = { as, weight: weight ?? typeStyles[as].weight };
  const runs = useRuns(own.as, own.weight, piece);
  // A record is one name in one language; a line is the reader's, whatever names stand in it.
  const name = record ? textOf(children) : null;
  const parts = record === 'whole' && Children.toArray(children).some((child) => isValidElement(child));
  const script = name === null ? look.locale : scriptOf(name, look);
  const letters = look.letters(as, { weight: own.weight, script, grows });
  const line = tight ? (TIGHT[tight === 'panel' ? 'panel' : 'row'][script] * letters.fontSize) / 16 : letters.lineHeight;
  const most = typeof record === 'number' ? record : record === true ? recordLines(look.scale) : record === 'longer' ? recordLines(look.scale) + 1 : null;
  const cut = useCut(name === null ? null : held(look, name), most, line, letters.fontSize, `${letters.fontFamily} ${letters.letterSpacing}`, `${look.frame} ${look.window.width}`);

  const isCut = cut.is !== null;
  // Said once it is known: words that were just drawn, or that are shown whole, say nothing.
  useEffect(() => (cut.known ? onCut?.(isCut) : undefined), [onCut, cut.known, isCut]);

  const even = balance ?? (!!heading || !!record || as === 'title' || as === 'name');
  const startsWithKaf = script === 'ar' && (!!heading || as === 'lead' || as === 'title' || as === 'name') && typeof children === 'string' && children.startsWith('ك');
  // The page's own sides, because a name's direction can differ from the page's and it still starts at the reading side.
  const side = align === 'center' ? 'center' : (align === 'start' ? begins : ends)(look.rtl);
  const ownDir = script === 'ar' ? 'rtl' : 'ltr';

  return (
    <InWords.Provider value={own}>
      <Text
        ref={useBoth(cut.ref, ref)}
        id={id}
        role={heading ? 'heading' : undefined}
        aria-level={heading}
        aria-hidden={hidden || undefined}
        onLayout={most ? cut.onLayout : undefined}
        onTextLayout={onWeb ? undefined : most ? cut.onTextLayout : onTextLayout}
        // One line more than it may take, so that the system says when there is more. A page cuts by itself.
        numberOfLines={most && !onWeb ? (isCut ? most : most + 1) : undefined}
        accessibilityLabel={!onWeb && isCut ? (name ?? undefined) : undefined}
        maxFontSizeMultiplier={grows ?? typeStyles[as].grows}
        lineBreakStrategyIOS={even ? 'push-out' : undefined}
        textBreakStrategy={even ? 'balanced' : undefined}
        {...domProps({ dir: ownDir, lang: script, tabIndex: landing ? -1 : undefined })}
        style={[
          letters,
          { lineHeight: line, color: look.c[tone], textAlign: side, writingDirection: ownDir },
          figures ? { fontVariant: ['tabular-nums'] } : null,
          web({ outlineStyle: landing ? 'none' : undefined, textWrap: even ? 'balance' : undefined, textIndent: startsWithKaf ? `${KAF}em` : undefined }),
          cut.is ? (onWeb ? web({ width: `min(100%, ${cut.is.whole}px)` }) : roomOf(cut.is)) : null,
          style,
        ]}
      >
        {name === null || parts ? runs(children) : cut.is === null ? withBreaks(held(look, name)) : <CutName shown={cut.is.shown} whole={name} />}
      </Text>
    </InWords.Provider>
  );
}

/** A cut name to the eye, and the whole of it to a screen reader. In the apps the text's own label says it. */
function CutName({ shown, whole }: { shown: string; whole: string }) {
  if (!onWeb) return shown;
  return (
    <>
      <Text aria-hidden>{shown}</Text>
      <Text style={HEARD}>{whole}</Text>
    </>
  );
}

/** Words for a screen reader alone, on the web. */
export const HEARD = web({ position: 'absolute', width: 1, height: 1, overflow: 'hidden', clipPath: 'inset(50%)', whiteSpace: 'nowrap' });

/**
 * How wide the words may stand, told by a drawing to the names in it: it is drawn anew for more room only after they were tried.
 */
export const RoomForWords = createContext<number | null>(null);

/**
 * The name as it is shown, cut to its lines; null while it fits. A page tries the words unseen; the apps go by the lines the system says
 * it set. `among`: the window it stands in. A name that was cut, in a holder only as wide as its words, has no other way to hear of more
 * room: its box is as wide as what is left of it.
 */
function useCut(whole: string | null, most: number | null, line: number, size: number, face: string, among: string) {
  const ref = useRef<TextNode>(null);
  // What is known holds only for the name and the letters it was learnt of, and a cut on a page for its width as well.
  const came = useLettersCame();
  // The apps hear of the room from the name's own box, and a name that is as it was isn't told its lines again.
  const room = useContext(RoomForWords);
  const of = `${whole}|${most}|${line}|${size}|${face}|${came}|${onWeb ? `${among} ${room}` : null}`;
  const [told, setTold] = useState({ of, ...UNTOLD });
  const [cut, setCut] = useState<{ of: string; widths: number[]; is: Cut | null }>({ of: '', widths: [], is: null });
  const known = told.of === of ? told : { of, ...UNTOLD };
  const { width } = known;
  const holds = cut.of === of && cut.widths.includes(width);
  useLayoutEffect(() => {
    const shown = ref.current as unknown as HTMLElement | null;
    if (!onWeb || holds || whole === null || most === null || !shown) return;
    // The page says how wide the name is only once it has been drawn. Where that is the width it was tried at, it isn't tried again.
    setCut({ of, widths: [width, shown.offsetWidth], is: cutOnPage(shown, whole, most, line) });
  }, [holds, whole, most, line, of, width]);
  const take = (news: Parameters<typeof hear>[1]) => {
    if (most !== null) setTold((was) => ({ of, ...hear(was.of === of ? was : UNTOLD, news, most, size) }));
  };
  return {
    ref,
    known: most !== null && (onWeb ? holds : known.lines !== null && width > 0),
    is: onWeb ? (holds ? cut.is : null) : most === null ? null : cutAsTold(known, most, size),
    onLayout: (e: { nativeEvent: { layout: { width: number } } }) => take({ width: Math.round(e.nativeEvent.layout.width) }),
    onTextLayout: (e: TextLayoutEvent) => take({ lines: e.nativeEvent.lines }),
  };
}

function useBoth(own: RefObject<TextNode | null>, given: Ref<TextNode> | undefined) {
  return useCallback(
    (node: TextNode | null) => {
      own.current = node;
      if (typeof given === 'function') given(node);
      else if (given) given.current = node;
    },
    [own, given],
  );
}
