import { useLayoutEffect, useMemo, useRef, useState, type ComponentRef, type ReactNode, type Ref } from 'react';
import { Text, View, type TextLayoutEvent } from 'react-native';
import { paperWords } from '@almodeer/i18n';
import { isWeb } from '../../ui/web';
import { Speaks, useLook } from '../look';
import { Beside, Strip, useSheet } from '../Paper';
import { useGrowth } from '../useGrowth';
import { HEARD, Words, type TextNode } from '../Words';
import { Said } from './Dotted';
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
  /** Its words are the name of the part of the document that it opens. */
  heading?: boolean;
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
export function Clause({ no, text, heading = false, marks = [], hits = [], note = null, open = false, onOpen, opens, ref }: ClauseProps) {
  const { layout, letters, scale, locale } = useLook();
  const sheet = useSheet();
  const [top, setTop] = useState<number | null>(null);
  const [lit, setLit] = useState(false);
  const beside = sheet.gap !== null;
  const outside = layout === 'desktop';
  const over = layout === 'phone' && scale > OVER;
  const cut = useMemo(() => stretches(text, marks, hits), [text, marks, hits]);
  const { first, clause, onLayout, onTextLayout } = useFirstLine(cut, `${sheet.words} ${scale}`);
  const as = heading ? 'name' : 'body';
  const grows = useGrowth(sheet.words, heading ? [{ words: text, as }] : []);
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
      style={{ marginTop: !heading ? 14 : layout === 'phone' ? 32 : 40, zIndex: open ? 2 : 0 }}
    >
      <View ref={clause} style={{ paddingStart: start }}>
        {no ? (
          <View style={outside ? { position: 'absolute', top: 0, end: sheet.words + NUMBER.apart } : over ? null : { position: 'absolute', top: 0, start: 0 }}>
            <Words as="note" tone="mute" piece figures style={{ lineHeight: letters(as).lineHeight }}>
              <Text style={HEARD}>{`${paperWords(locale).clauseNo} `}</Text>
              {no}
            </Words>
          </View>
        ) : null}
        <Words as={as} {...(heading ? { heading: sheet.title === 1 ? 2 : 3, landing: true, grows } : null)} onTextLayout={onTextLayout}>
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
