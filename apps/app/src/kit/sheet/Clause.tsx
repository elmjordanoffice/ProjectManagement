import { useImperativeHandle, useLayoutEffect, useMemo, useRef, useState, type ComponentRef, type ReactNode, type Ref } from 'react';
import { Text, View, type TextLayoutEvent } from 'react-native';
import { keepTogether, paperWords } from '@almodeer/i18n';
import { domProps, isWeb, web } from '../../ui/web';
import { Speaks, useLook } from '../look';
import { Beside, Strip, useSheet } from '../Paper';
import { HEARD, Words, type TextNode } from '../Words';
import { stretches, type Hit, type Marked, type Stretch } from './runs';

/** Between a clause's number and its words, outside the sheet's edge and inside it. */
const NUMBER = { apart: 14, inside: 44 } as const;
/** From this size of text a phone has no room for a number before the words, so it stands over them. */
const OVER = 1.4;

/** What is said about a clause's words. */
export interface ClauseNote {
  /** Its one line in the column. */
  line: ReactNode;
  /** What opens from the line, over the column. */
  card: ReactNode;
  /** The same where there is no column: what waits for an answer stands open under the words, */
  strip?: ReactNode;
  /** and what is only worth knowing opens from them, in a panel. */
  panel?: ReactNode;
}

export interface ClauseProps {
  /** Its number, as the document gives it. */
  no: string | null;
  text: string;
  marks?: readonly Marked[];
  hits?: readonly Hit[];
  note?: ClauseNote | null;
  open?: boolean;
  onOpen?: (mark: string | null) => void;
  /** What a press on the words does, for someone who can't see their line: "15 June 2027, open what was read here". */
  opens?: (words: string) => string;
  ref?: Ref<ComponentRef<typeof View>>;
}

/** A clause of a document in its own words, its number outside them, and beside it what was taken from it. */
export function Clause({ no, text, marks = [], hits = [], note = null, open = false, onOpen, opens, ref }: ClauseProps) {
  const { layout, letters, scale, locale } = useLook();
  const sheet = useSheet();
  const [top, setTop] = useState<number | null>(null);
  const [lit, setLit] = useState(false);
  const beside = sheet.gap !== null;
  const outside = layout === 'desktop';
  const over = layout === 'phone' && scale > OVER;
  const cut = useMemo(() => stretches(text, marks, hits), [text, marks, hits]);
  const { first, clause, onLayout, onTextLayout } = useFirstLine(cut, `${sheet.words} ${scale}`);
  const start = outside || over || !no ? 0 : NUMBER.inside * Math.min(scale, OVER);
  const strip = beside ? null : note?.strip;
  // What asks stands open under the words already. A press on the others opens what was read from them.
  const press = onOpen && note ? onOpen : undefined;
  return (
    <View
      ref={ref}
      onLayout={(e) => {
        setTop(e.nativeEvent.layout.y);
        onLayout();
      }}
      // A card that is open stands over the clauses after its own.
      style={{ marginTop: 14, zIndex: open ? 2 : 0 }}
    >
      <View ref={clause} style={{ paddingStart: start }}>
        {no ? (
          <View style={outside ? { position: 'absolute', top: 0, end: sheet.words + NUMBER.apart } : over ? null : { position: 'absolute', top: 0, start: 0 }}>
            <Words as="note" tone="mute" piece figures style={{ lineHeight: letters('body').lineHeight }}>
              <Text style={HEARD}>{`${paperWords(locale).clauseNo} `}</Text>
              {no}
            </Words>
          </View>
        ) : null}
        <Words onTextLayout={onTextLayout}>
          {cut.map((s) => (
            <Said key={s.start} of={s} lit={lit || open} setLit={setLit} press={strip && s.mark?.asks ? undefined : press} opens={beside ? undefined : opens} name={text} ref={s.mark && s === cut.find((x) => x.mark) ? first.ref : undefined} />
          ))}
        </Words>
      </View>
      {strip ? <Strip>{strip}</Strip> : null}
      {!beside && open && note?.panel ? <Speaks language={sheet.reader}>{note.panel}</Speaks> : null}
      {beside && note && top !== null && first.middle !== null ? (
        <View style={{ position: 'absolute', top: 0, bottom: 0, start: 0, end: 0, pointerEvents: 'box-none' }}>
          <Beside part={top} note={{ words: <Lit onLit={setLit}>{note.line}</Lit>, at: first.middle, line: { lit }, over: open ? note.card : undefined }} />
        </View>
      ) : null}
    </View>
  );
}

/** The line that opens a clause's card lights the words it is about, as the words light it. */
function Lit({ onLit, children }: { onLit: (lit: boolean) => void; children: ReactNode }) {
  return (
    <View onPointerEnter={() => onLit(true)} onPointerLeave={() => onLit(false)} onFocus={() => onLit(true)} onBlur={() => onLit(false)}>
      {children}
    </View>
  );
}

function Said({ of, lit, setLit, press, opens, name, ref }: { of: Stretch; lit: boolean; setLit: (lit: boolean) => void; press: ((mark: string) => void) | undefined; opens: ((words: string) => string) | undefined; name: string; ref: Ref<TextNode> | undefined }) {
  const { c, rtl, keyboard, focusRing } = useLook();
  const [focused, setFocused] = useState(false);
  const { mark } = of;
  const button = mark && press && opens;
  const node = useRef<TextNode>(null);
  useImperativeHandle(ref, () => node.current as TextNode);
  // Words that are a button's own element stand in a box, and break the line they are in. So the role is written on them here.
  useLayoutEffect(() => {
    if (isWeb && button) (node.current as unknown as HTMLElement).setAttribute('role', 'button');
  });
  const words = of.runs.map((r, i) =>
    r.hit ? (
      <Text key={i} style={[{ backgroundColor: r.hit.on ? undefined : c.fill }, web({ borderRadius: 4, boxShadow: `0 0 0 ${r.hit.on ? `1.5px ${c.ink}` : `1px ${c.fill}`}`, boxDecorationBreak: 'clone', WebkitBoxDecorationBreak: 'clone' }), isWeb || !r.hit.on ? null : { backgroundColor: c.planned }]}>
        {keepTogether(r.text)}
      </Text>
    ) : (
      keepTogether(r.text)
    ),
  );
  if (!mark) return words;
  const own = name.slice(of.start, of.start + of.runs.reduce((n, r) => n + r.text.length, 0));
  return (
    <Text
      ref={node}
      onPress={press ? () => press(mark.id) : undefined}
      role={button && !isWeb ? 'button' : undefined}
      aria-label={button ? button(own) : undefined}
      {...domProps({ tabIndex: button ? 0 : undefined, 'aria-haspopup': button ? 'dialog' : undefined, 'data-mark': mark.id })}
      {...(isWeb
        ? {
            onMouseEnter: () => setLit(true),
            onMouseLeave: () => setLit(false),
            onFocus: button ? () => setFocused(true) : undefined,
            onBlur: button ? () => setFocused(false) : undefined,
            onKeyDown: button
              ? (e: { key: string; preventDefault: () => void }) => {
                  if (e.key !== 'Enter' && e.key !== ' ') return;
                  e.preventDefault();
                  press(mark.id);
                }
              : undefined,
          }
        : null)}
      style={[
        { textDecorationLine: 'underline', textDecorationStyle: mark.asks ? 'solid' : 'dotted', textDecorationColor: mark.asks || lit || focused ? c.ink : c.control },
        web({
          textDecorationThickness: mark.asks ? '2px' : '1px',
          textUnderlineOffset: rtl ? '7px' : '5px',
          textDecorationSkipInk: 'none',
          cursor: press ? 'pointer' : undefined,
          outline: focused && keyboard ? `${focusRing}px solid ${c.focus}` : 'none',
          outlineOffset: '2px',
          borderRadius: 4,
        }),
      ]}
    >
      {words}
    </Text>
  );
}

/** Where the first marked words of a clause stand: the middle of their line, from the clause's own top. */
function useFirstLine(cut: readonly Stretch[], set: string) {
  const { letters } = useLook();
  const mark = useRef<TextNode>(null);
  const clause = useRef<ComponentRef<typeof View>>(null);
  const [middle, setMiddle] = useState<number | null>(null);
  const line = letters('body').lineHeight;
  const from = cut.find((s) => s.mark)?.start ?? 0;
  const look = () => {
    if (!isWeb) return;
    const box = (clause.current as unknown as HTMLElement | null)?.getBoundingClientRect();
    const words = (mark.current as unknown as HTMLElement | null)?.getClientRects()[0];
    setMiddle(box && words ? Math.round((words.top + words.height / 2 - box.top) * 2) / 2 : line / 2);
  };
  useLayoutEffect(look, [cut, set, line]);
  return {
    first: { ref: mark, middle },
    clause,
    onLayout: look,
    onTextLayout: isWeb
      ? undefined
      : (e: TextLayoutEvent) => {
          let read = 0;
          const at = e.nativeEvent.lines.find((l) => (read += l.text.length) > from);
          setMiddle(at ? at.y + at.height / 2 : line / 2);
        },
  };
}
